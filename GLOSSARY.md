# Inventory

The domain of an inventory API for a small shop.

## Language

**User**:
A person who has registered with an email and a password and can log in. All users have the same rights.
_Avoid_: Account

**Session**:
One login of a User on one device. Registration also logs the User in. It ends when the User logs out of it, or 24 hours after the login.
_Avoid_: Login
