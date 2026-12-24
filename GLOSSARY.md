# Inventory

The domain of an inventory API for a small shop.

## Language

**User**:
A person who has registered with an email and a password and can log in. All users have the same rights.
_Avoid_: Account

**Session**:
One login of a User on one device. Registration also logs the User in. It ends when the User logs out of it, or 24 hours after the login.
_Avoid_: Login

**Product**:
An item the shop keeps in its warehouse, described by a name, an SKU and a Unit of Measure. There is one warehouse, shared by all Users.
_Avoid_: Item, Goods

**SKU**:
The article number a User gives a Product. No two Products share it, and letter case does not distinguish SKUs.
_Avoid_: Article, Code

**Unit of Measure**:
The unit in which a Product is counted, taken from a fixed list. It never changes for a Product.

**Stock**:
The quantity of a Product currently in the warehouse, a whole number of its Unit of Measure. It is never negative.
_Avoid_: Balance, Remainder

**Stock Movement**:
A record of one quantity of one Product entering or leaving the warehouse, with the User who recorded it. It is either a Receipt or a Write-off, and it is never changed or deleted.
_Avoid_: Transaction, Operation

**Receipt**:
A Stock Movement that adds to the Stock.
_Avoid_: Income, Supply

**Write-off**:
A Stock Movement that takes from the Stock for any reason, including a sale, damage or loss. It cannot exceed the Stock.
_Avoid_: Expense, Shipment
