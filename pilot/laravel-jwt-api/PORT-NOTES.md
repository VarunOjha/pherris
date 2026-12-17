# Port notes: Laravel 5.4 JWT API → Laravel for Rust 0.3.0

## What was ported

| PHP | Rust |
| --- | --- |
| `routes/api.php` | `rust/src/routes/api.rs` |
| `routes/web.php` (`GET /`) | `rust/src/routes/web.rs`, `rust/src/http/handlers/home.rs` |
| `app/Http/Kernel.php` (`api` group `throttle:60,1`) | `rust/src/app.rs` (`Throttle::per_minute(60)` on the `api` group, plain-text 429) |
| `ApiAuthController@login` / `@logout` | `rust/src/http/handlers/tokens.rs` (`store` / `destroy`) |
| `ApiAuthController@me` | `rust/src/http/handlers/profile.rs` |
| `testSecurity` closure | `rust/src/http/handlers/roles.rs` |
| `NewUserController@createUser` | `rust/src/http/handlers/registrations.rs` |
| `SuperAdmin\UserController` (4 actions) | `rust/src/http/handlers/superadmin/{users,roles,user_roles,user_bans}.rs` |
| `JsonReturn` | `rust/src/http/json_return.rs` |
| `JwtAuthExtended` (tymon `GetUserFromToken`) | `rust/src/http/middleware/jwt.rs` (`jwt_auth` + `JwtGuard` request guard) |
| `CheckRole` + `User::hasRole` / `roleErrorResponse` | `rust/src/http/middleware/roles.rs`, `User::has_role` |
| tymon/jwt-auth 0.5 (issue, validate, blacklist) | `rust/src/support/jwt.rs` (`jsonwebtoken` 9 crate, HS256) |
| `config/jwt.php` (`secret`, `ttl`) | `rust/src/config/services.rs` (`Jwt` section: `JWT_SECRET`, `JWT_TTL`) |
| `App\User`, `User::roles()` | `rust/src/models/user.rs` (`User`, `ROLES`, `UserFactory`) |
| 3 migrations (`users`, `password_resets`, `banned`) | `rust/database/migrations/` (same file names; strings 191 chars as in `defaultStringLength(191)`) |
| — | `rust/tests/api/*.rs` (42 feature tests) |

## Behaviour kept deliberately (PHP quirks preserved)

- Validation failures and most errors return **500**, as `JsonReturn::error` defaults. `/api/login` sends its errors as a JSON-encoded **string**. Validation messages use the Laravel 5.4 wording.
- Auth errors: `token_not_provided` 400, `token_invalid` 400 (also for bad signatures and blacklisted tokens), `token_expired` 401, `user_not_found` 404. The token is read from `Authorization: Bearer` or `?token=`.
- A wrong role returns 401 with a nested `{"error": {"error": "..."}}`.
- `register` returns only the fields PHP's `User::create` sets (`name, username, phone, bio, id`). It does not return `role` or `banned`.
- `banned` serializes as `0`/`1`, the way PHP reads it back from MySQL. The `set-user-ban` response is the exception: there it is `true`/`false`, because PHP still holds the bool it just assigned.
- Banned users with an existing token keep access. Like PHP, only login checks `banned`.
- `get-user-list` returns the Laravel 5.4 paginator shape (`current_page, data, from, last_page, next_page_url, path, per_page, prev_page_url, to, total`), 25 per page.
- Tokens carry tymon 0.5 claims (`sub, iss, iat, exp, nbf, jti`), last 1440 minutes, and use HS256. With the same `JWT_SECRET`, tokens should be interchangeable between the two apps (not tested against a live PHP instance).

## Known differences

- **Type strictness:** text fields (`name`, `username`, `phone`, `password`, `bio`) must be JSON strings. PHP also accepted numbers, such as `"phone": 5550100`; Rust rejects them with the framework's type message.
- **`numeric` user_id:** this is parsed as a float, and non-integer or negative values give "User not found". PHP's loose `in_array` and `filter_var` edge cases (for example `new_role: true` or `0`) are not reproduced: only exact role strings are accepted.
- **Login lookup:** login checks the password with `hash::check` after a direct `username` query instead of `Auth::attempt`. On SQLite and Postgres the match is case-sensitive; on MySQL it follows the column collation, as in PHP.
- **Long passwords:** bcrypt passwords over 72 bytes are rejected at registration (framework rule). PHP silently truncated them.
- **Logout blacklist:** it is stored in the framework cache under `jwt:blacklist:{jti}`, not in PHP's cache, so a token blacklisted by one app is still accepted by the other.
- **Throttle:** Rust uses a token bucket rather than PHP's fixed 1-minute window. The limit is 60/min per IP and the 429 body is `Too Many Attempts.`
- **`JWT_SECRET`:** it is required at boot. PHP started without it and failed at signing time with `could_not_create_token`.
- **Schema:**
  - `id` is `increments` (unsigned int on MySQL) as in PHP.
  - Timestamps are `datetime` on MySQL rather than PHP's `timestamp`. Set `DB_TIME_PRECISION=0` (in `.env.example`) for whole seconds.
  - The framework's own `sessions`, `cache`, and `jobs` tables are added alongside.
- **Extra routes and drivers:**
  - The framework adds `/up`, `/broadcasting/auth`, `/_workflow/resume`, and JSON 404s under `/api`. PHP rendered HTML 404s.
  - The default DB driver switched from the starter's Postgres to MySQL (the PHP app's driver), with SQLite for tests.

## Verification

- `./cargo.sh build --release`: passes.
- `./cargo.sh test`: **42 passed, 0 failed**, on SQLite. Every route is covered for success, missing token, wrong role (where a role check applies), and validation failure (where the route validates). There are also tests for expired, forged and revoked tokens, a deleted user, and the throttle.
- `clippy` and `rustfmt` are not installed in the Docker toolchain, so lint and formatting were not run.
