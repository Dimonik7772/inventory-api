# 04: logout

**What to build:** A user logs out: the Session is deleted, its tokens stop working immediately and the cookies are cleared. See the spec (`../spec.md`).

**Blocked by:** 01: register

**Status:** done

- [x] `POST /auth/logout` returns `204`, deletes the Session of the refresh cookie and clears both cookies
- [x] The access and refresh tokens of that Session no longer work
- [x] It works when the access token has expired
- [x] It returns `204` and clears cookies when the Session is already gone or no cookie is sent
- [x] Other Sessions keep working
- [x] Tests go through the HTTP API, and the README documents the endpoint
