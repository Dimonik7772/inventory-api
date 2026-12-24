# Warehouse stock: Products, Receipts, Write-offs and history

Status: ready-for-agent

## Problem Statement

The shop has no record of what is in its warehouse. A User can register and log in, but cannot describe a Product, say that goods arrived or left, see how much is there now, or find out who changed it.

## Solution

A User creates Products with a name, an SKU and a Unit of Measure. Goods enter the warehouse through a Receipt and leave it through a Write-off. The API keeps the Stock of every Product, never lets it go below zero, and shows the history of Stock Movements of a Product with the User who recorded each one.

## User Stories

1. As a user, I want to create a Product with a name, an SKU and a Unit of Measure, so that I can track its Stock.
2. As a user, I want a new Product to start with zero Stock, so that every quantity in the warehouse comes from a recorded Stock Movement.
3. As a user, I want to be told that an SKU is already taken, so that I do not create the same Product twice.
4. As a user, I want the letter case and surrounding spaces of an SKU to be ignored, so that `ab-1` and `AB-1` are one Product.
5. As a user, I want the Unit of Measure to come from a fixed list, so that one unit is not written in several ways.
6. As a user, I want a clear validation error for bad input, so that I can correct it.
7. As a user, I want to see all Products with their current Stock, including those with zero, so that I know what is in the warehouse.
8. As a user, I want to see one Product with its current Stock, so that I can check it before a Write-off.
9. As a user, I want to rename a Product, so that I can fix or improve its name.
10. As a user, I want the SKU and the Unit of Measure to stay unchanged, so that old history keeps its meaning.
11. As a user, I want to record a Receipt, so that the Stock grows when goods arrive.
12. As a user, I want to record a Write-off, so that the Stock shrinks when goods are sold, damaged or lost.
13. As a user, I want to add a comment to a Stock Movement, so that others know why it happened.
14. As a user, I want a Write-off larger than the Stock to be rejected with the current Stock in the message, so that I can correct the quantity.
15. As a user, I want parallel Write-offs to never take more than there is, so that the Stock stays true.
16. As a user, I want to write off exactly the whole Stock, so that I can empty a Product.
17. As a user, I want to see the Stock after I record a Stock Movement, so that I do not need a second request.
18. As a user, I want to see the history of a Product with the newest Stock Movement first, so that I can understand how the Stock came to be.
19. As a user, I want every Stock Movement to show who recorded it and when, so that I know whom to ask.
20. As a user, I want the history split into pages, so that a long history stays fast to read.
21. As a shop owner, I want Stock Movements to be impossible to change or delete, so that the history can be trusted.
22. As a user, I want to correct a wrong Stock Movement with an opposite one, so that the Stock is right and the mistake stays visible.
23. As a shop owner, I want every warehouse request to need a Session, so that strangers cannot read or change the Stock.
24. As a user, I want to be told that a Product does not exist, so that I can tell a wrong address from an empty history.
25. As a developer, I want warehouse errors in the same format as other API errors, so that clients handle them in one way.
26. As a developer, I want the endpoints and the database requirement documented in the README, so that I know how to run and call them.

## Implementation Decisions

### Modules

- A new inventory module next to the auth and health modules: router, input schemas, Product and Stock Movement models.
- The whole router sits behind the existing middleware that requires a valid Session. The author of a Stock Movement is the User that the middleware found; a client cannot set it.
- Body validation reuses the existing Joi approach: unknown fields are rejected. The validation helper and the User response shape, now inside the auth module, are reused.

### API contract

Errors keep the existing `{"error":{"message":"..."}}` format. Every endpoint returns `401` without a valid access token.

| Endpoint                        | Action                           | Success | Errors            |
| ------------------------------- | -------------------------------- | ------- | ----------------- |
| `POST /products`                | creates a Product                | `201`   | `400` `409`       |
| `GET /products`                 | returns all Products with Stock  | `200`   |                   |
| `GET /products/:id`             | returns one Product              | `200`   | `404`             |
| `PATCH /products/:id`           | renames a Product                | `200`   | `400` `404`       |
| `POST /products/:id/receipts`   | records a Receipt                | `201`   | `400` `404`       |
| `POST /products/:id/write-offs` | records a Write-off              | `201`   | `400` `404` `409` |
| `GET /products/:id/movements`   | returns the history of a Product | `200`   | `400` `404`       |

- A Product is `{"id","name","sku","unit","stock"}`.
- A Stock Movement is `{"id","type","quantity","comment","createdAt","recordedBy":{"id","email"}}`. `type` is `receipt` or `write-off`. `comment` is absent when none was given.
- `GET /products` returns `{"items":[Product]}`, sorted by name, without pages.
- `POST` of a Receipt or Write-off takes `quantity` and an optional `comment`, and returns `{"movement":Movement,"stock":number}`.
- The history returns `{"items":[Movement],"page","limit","total"}`, newest first. `page` starts at 1. `limit` defaults to 50 and is at most 100.
- An `:id` that is not a valid identifier gives `404`, the same as an unknown one.

### Input rules

- `name`: required, trimmed, 1 to 200 characters. Names may repeat.
- `sku`: required, trimmed, 1 to 64 characters, stored and returned in upper case, unique.
- `unit`: required, one of `pcs`, `kg`, `l`, `m`.
- `quantity`: a JSON number, a whole number from 1 to 1,000,000. A string is rejected. This holds for every Unit of Measure.
- `comment`: optional, trimmed, at most 500 characters. An empty comment counts as none.
- `PATCH` takes only `name`.

### Schema

- `products`: `name`, `sku` (unique), `unit`, `stock`.
- `stockmovements`: `productId`, `type`, `quantity`, `comment`, `userId`, creation time set by the server. Indexed for reading the history of one Product in order. Movements created at the same instant keep a stable order.

### Stock changes

- See ADR 0002. A Receipt or Write-off changes the Stock and inserts the Stock Movement in one transaction: both happen or neither does.
- A Write-off lowers the Stock only if it is at least the quantity, checked in the same operation that lowers it.
- The MongoDB session used for a transaction is unrelated to the Session of the glossary.
- The database must be a replica set.

## Testing Decisions

- One seam, the same as for auth: the HTTP API of the app, called with supertest against an in-memory MongoDB. The auth tests and their shared helpers are the prior art.
- The in-memory database becomes a one-node replica set, so that transactions work. The existing tests must still pass on it.
- Tests check only what a client sees: status codes, response bodies and the result of later requests.
- Every user story about behavior has a test, including the failure cases in the API contract.
- A test sends parallel Write-offs that together exceed the Stock and checks that the Stock is not negative and matches the history.
- A test checks that a rejected Write-off changes neither the Stock nor the history.

## Out of Scope

- Deleting or archiving Products, and changing an SKU or a Unit of Measure
- Editing or deleting Stock Movements
- Documents with several Products in one Receipt or Write-off
- Fractional quantities, and grams or millilitres as units
- More than one warehouse
- Roles and permissions
- Recording who created or renamed a Product
- Backdating a Stock Movement
- Protection against a repeated request: it records a second Stock Movement
- Search, filters, and pages for the Product list
- Prices, suppliers and customers

## Further Notes

- Domain terms are defined in the glossary.
- Because quantities are whole, a `kg`, `l` or `m` Product cannot hold a part of a unit, such as 1.5 kg. This was accepted.
