# Authentication routes

The sign-in route uses server-controlled discovery and login endpoints:

- `POST /api/auth/discover`
- `POST /api/auth/login`
- `POST /api/auth/two-factor`
- `POST /api/auth/refresh`
- `POST /api/auth/branch`
- `POST /api/auth/password`
- `POST /api/auth/logout`
- `GET /api/auth/me`

The UI does not receive or trust role names. Session cookies are HttpOnly and
protected by server-side revocable session records.
