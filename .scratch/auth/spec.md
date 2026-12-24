# User authentication with database sessions

Status: ready-for-agent

## Problem Statement

The inventory API has no notion of a User. Anyone who can reach it can call any endpoint, and there is no way to register, log in or log out. Inventory endpoints cannot be protected until the API knows who is calling.

## Solution

A User registers or logs in with an email and a password. The API creates a Session in the database and puts an access token and a refresh token into cookies. The access token proves identity on each request. The refresh token gets a new pair when the access token expires. A Session ends 24 hours after it was created, or earlier when the User logs out, which deletes it.

## User Stories

1. As a new user, I want to register with my email and a password, so that I can use the API.
2. As a new user, I want to be logged in as soon as I register, so that I do not have to send my credentials twice.
3. As a new user, I want to be told that an email is already taken, so that I can log in or use another email.
4. As a new user, I want to get a clear validation error for a bad email or password, so that I can correct my input.
5. As a user, I want to log in with my email and password, so that I get a Session.
6. As a user, I want the letter case and surrounding spaces of my email to be ignored, so that I can log in however I type it.
7. As a user, I want a wrong email and a wrong password to give the same error, so that login does not reveal which part was wrong.
8. As a user, I want my tokens to be kept in cookies that scripts cannot read, so that they are harder to steal.
9. As a user, I want to see who I am logged in as, so that I can check that my Session works.
10. As a user, I want requests without a valid access token to be rejected, so that nobody acts in my name.
11. As a user, I want to get a new token pair with my refresh token, so that I stay logged in without sending my password again.
12. As a user, I want the old token pair to stop working after a refresh, so that a leaked old token is useless.
13. As a user, I want my Session to end 24 hours after I logged in, so that a forgotten login does not stay open.
14. As a user, I want to log out, so that my Session is deleted and its tokens stop working immediately.
15. As a user, I want logout to work even when my access token has expired, so that I can always end my Session.
16. As a user, I want logout to succeed when my Session is already gone, so that my client can clear its state safely.
17. As a user, I want to have Sessions on several devices, so that logging out on one does not affect the others.
18. As a user of a shared browser, I want a new login or registration to delete the Session the browser already holds, so that no orphaned Session stays valid.
19. As a shop owner, I want passwords and tokens to be stored only as hashes, so that a database leak does not expose them.
20. As a developer, I want one middleware that requires a valid Session, so that I can protect inventory endpoints later.
21. As a developer, I want auth errors in the same format as other API errors, so that clients handle them in one way.
22. As a developer, I want the auth endpoints documented in the README, so that I know how to call them.

## Implementation Decisions

### Modules

- A new auth module next to the health module: router, input schemas, User and Session models, and the middleware that requires a valid Session.
- The app parses cookies with `cookie-parser` before the routers.
- Validation uses Joi. Unknown fields are rejected.
- The configuration gets a flag for production, taken from `NODE_ENV`.

### API contract

Errors keep the existing `{"error":{"message":"..."}}` format.

| Endpoint              | Action                                        | Success | Errors     |
| --------------------- | --------------------------------------------- | ------- | ---------- |
| `POST /auth/register` | creates a User and a Session, sets cookies    | `201`   | `400` `409` |
| `POST /auth/login`    | creates a Session, sets cookies               | `200`   | `400` `401` |
| `POST /auth/refresh`  | replaces the token pair, sets cookies         | `200`   | `401`      |
| `POST /auth/logout`   | deletes the Session, clears cookies           | `204`   |            |
| `GET /auth/me`        | returns the current User                      | `200`   | `401`      |

- Register, login, refresh and me return the User's `id` and `email`. No response body contains a token.
- Register and login take `email` and `password`. The email must be valid; it is trimmed and lowercased. The password has 8 to 128 characters and is not trimmed.

### Schema

- `users`: `email` (unique), `passwordHash`.
- `sessions`: `userId`, access token hash, refresh token hash, previous refresh token hash (set by refresh), access expiry, Session expiry. All token hashes are indexed. A TTL index on the Session expiry removes expired Sessions.

### Tokens and passwords

- Both tokens are random strings generated with `node:crypto`; the database holds only their SHA-256 hashes. See ADR 0001.
- Passwords are hashed with argon2id from `node:crypto`, with a random salt per password, and compared in constant time.

### Session lifecycle

- The Session expiry is fixed at creation: 24 hours later. Refresh never extends it.
- The access token lives 15 minutes, but never past the Session expiry.
- The application checks both expiry times itself. It does not rely on the TTL index, which deletes documents with a delay.
- Refresh updates the same Session in one atomic operation, so one refresh token can be used only once. Reusing an old refresh token gives `401` and does not delete the Session.
- Logout, register and login also find the Session by the refresh token that the last refresh replaced, so a request that runs in parallel with a refresh still deletes the Session. Refresh does not accept that token.
- A failed refresh does not clear cookies, so the loser of two parallel refreshes does not erase the winner's new cookies.
- A successful register or login deletes the Session identified by the refresh cookie sent with the request, if there is one. A failed one deletes nothing.

### Cookies

- Both cookies are `HttpOnly` and `SameSite=Lax`, and `Secure` when `NODE_ENV` is `production`.
- The refresh cookie has `Path=/auth`. The access cookie has `Path=/`.
- Each cookie expires together with its token.

### Dependencies

`joi`, `cookie-parser` and `@types/cookie-parser`.

## Testing Decisions

- One seam: the HTTP API of the app, called with supertest against an in-memory MongoDB. The health tests are the prior art.
- Tests check only what a client sees: status codes, response bodies, cookies and the result of later requests. The one exception is a check that the database holds no plain password or token.
- Expiry (15 minutes, 24 hours) is tested by faking the clock, not by waiting.
- Every user story about behavior has a test, including the failure cases in the API contract.

## Out of Scope

- Roles and permissions
- Email confirmation and password recovery
- "Log out from all devices"
- Limiting login attempts: password guessing is not slowed down
- CORS and a frontend on another origin
- CSRF tokens: `SameSite=Lax` is the protection for now
- Refresh token reuse detection
- Protecting inventory endpoints, which do not exist yet

## Further Notes

- Registration is open: anyone who can reach the API can create a User.
- Without authentication, only `GET /health`, `POST /auth/register` and `POST /auth/login` are available. Every other endpoint needs a valid Session, which the middleware that requires a valid Session enforces.
- The terms User and Session are defined in the glossary.
