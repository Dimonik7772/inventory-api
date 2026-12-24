# 01: register

**What to build:** A new user registers with an email and a password and is logged in at once: the API creates a User and a Session and sets the access and refresh cookies. The user can then ask who they are logged in as. This ticket lays the base for the other auth tickets. Read the spec (`../spec.md`) and ADR 0001 first.

**Blocked by:** None (can start immediately).

**Status:** done

- [x] `POST /auth/register` returns `201` with the User's `id` and `email`, and no token in the body
- [x] It sets both cookies with the attributes from the spec; `Secure` only when `NODE_ENV` is `production`
- [x] The email is trimmed and lowercased; a taken email gives `409`, also for parallel requests
- [x] A bad email, a password outside 8 to 128 characters, a missing field or an unknown field gives `400` (Joi)
- [x] The database holds no plain password or token
- [x] `GET /auth/me` returns the current User with a valid access token
- [x] `GET /auth/me` returns `401` with no token, an unknown token, or after 15 minutes
- [x] The middleware that requires a valid Session can be reused by other routers
- [x] The Session expires 24 hours after creation and has a TTL index
- [x] Errors use the existing error format
- [x] Tests go through the HTTP API, and the README documents the new endpoints
