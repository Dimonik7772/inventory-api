# Opaque access and refresh tokens, checked against the database

Sessions are stored in the database, and we use an access and refresh token pair. Both tokens are random strings, not JWTs: every authenticated request looks up the Session, so logout takes effect immediately and no signing secret is needed. The cost is a database read per request, and the pair adds little security over a single token; we accept that for the simplicity of this design.
