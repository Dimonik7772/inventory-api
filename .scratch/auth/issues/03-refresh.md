# 03: refresh

**What to build:** A user whose access token has expired gets a new token pair with the refresh token and stays logged in, without sending the password again. The Session still ends 24 hours after it was created. See the spec (`../spec.md`).

**Blocked by:** 01: register

**Status:** ready-for-agent

- [ ] `POST /auth/refresh` returns `200` with the User's `id` and `email` and sets a new pair of cookies
- [ ] The old access and refresh tokens stop working at once
- [ ] One refresh token works only once, also for parallel requests
- [ ] A missing, unknown, reused or expired refresh token gives `401`, deletes no Session and clears no cookies
- [ ] Refresh does not extend the Session: it fails 24 hours after creation
- [ ] The new access token never outlives the Session
- [ ] Tests go through the HTTP API with a faked clock, and the README documents the endpoint
