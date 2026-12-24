# 02: login

**What to build:** A registered user logs in with email and password and gets a new Session with cookies. A browser that already holds a Session does not leave it behind when it logs in or registers again. See the spec (`../spec.md`).

**Blocked by:** 01: register

**Status:** done

- [x] `POST /auth/login` returns `200` with the User's `id` and `email` and sets both cookies
- [x] The letter case and surrounding spaces of the email are ignored
- [x] A wrong email and a wrong password give the same `401`
- [x] Invalid input or an unknown field gives `400`
- [x] A successful login or register deletes the Session of the refresh cookie sent with the request
- [x] A failed login or register deletes nothing
- [x] Sessions of the same User on other devices keep working
- [x] Tests go through the HTTP API, and the README documents the endpoint
