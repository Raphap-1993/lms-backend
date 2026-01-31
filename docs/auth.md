# Auth v1 (JWT)

This LMS uses **JWT (HS256)** with access + refresh tokens.
Auth is optional in dev and can be enforced in production without breaking the student UX.

## Environment

- `AUTH_MODE=optional|required|disabled` (default: `optional`)
- `JWT_SECRET=<strong secret>`
- `JWT_ACCESS_EXPIRE_MINUTES` (settings)
- `JWT_REFRESH_EXPIRE_DAYS` (settings)
- `JWT_ALGORITHM` (settings, default `HS256`)

## Token Flow

1. **Login** (`POST /auth/login`)
   - Validates email/password.
   - Issues short-lived access token and long-lived refresh token.
2. **Refresh** (`POST /auth/refresh`)
   - Rotates refresh token.
   - Revokes previous refresh token.
   - Issues a new access token.
3. **Logout** (`POST /auth/logout`)
   - Revokes the provided refresh token (idempotent).

## Production Activation

- Set `AUTH_MODE=required` and `JWT_SECRET`.
- Auth endpoints remain accessible without a token.
- Existing student read models stay unchanged.

## Notes

- Roles are internal (`student`, `instructor`, `admin`) and used only by backend guards.
- Public v1 contracts are untouched.
