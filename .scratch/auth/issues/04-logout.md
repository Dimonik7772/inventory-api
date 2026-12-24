# 04: logout

**What to build:** A user logs out: the Session is deleted, its tokens stop working immediately and the cookies are cleared. See the spec (`../spec.md`).

**Blocked by:** 01: register

**Status:** ready-for-agent

- [ ] `POST /auth/logout` returns `204`, deletes the Session of the refresh cookie and clears both cookies
- [ ] The access and refresh tokens of that Session no longer work
- [ ] It works when the access token has expired
- [ ] It returns `204` and clears cookies when the Session is already gone or no cookie is sent
- [ ] Other Sessions keep working
- [ ] Tests go through the HTTP API, and the README documents the endpoint
