# Member 1 — Authentication, Profiles & System Administration

This document describes the database schemas, endpoints, security protections, and integration contracts owned by **Member 1** (`auth-service`, `user-service`, and their React frontend pages).

---

## 1. Database Design (Database-per-Service)

In accordance with microservices isolation, `auth-service` (`auth_db`) and `user-service` (`user_db`) own strictly separate PostgreSQL databases with no cross-database foreign keys. Both share the same user UUID (`id`).

```mermaid
erDiagram
    AUTH_USERS ||--o{ REFRESH_TOKENS : "has"
    AUTH_USERS {
        uuid id PK "Shared UUID with user_db.users"
        text email UK
        text password_hash "scrypt (salt:hash)"
        timestamp created_at
        timestamp updated_at
    }
    REFRESH_TOKENS {
        uuid id PK
        uuid user_id FK
        text token_hash UK "SHA-256 of opaque token"
        timestamp expires_at
        timestamp revoked_at "Nullable (set on rotation/logout)"
        timestamp created_at
    }
    USERS {
        uuid id PK "Shared UUID with auth_db.auth_users"
        text email UK
        text name
        UserRole role "admin | client | freelancer"
        UserStatus status "active | suspended"
        text bio "Nullable"
        text_array skills "Default []"
        int hourly_rate "Nullable"
        text avatar_url "Nullable"
        timestamp created_at
        timestamp updated_at
    }
```

### Seeded First Admin
Both services seed the initial administrator on startup (`OnModuleInit`) from `.env` (`ADMIN_EMAIL` / `ADMIN_PASSWORD`) with deterministic UUID `00000000-0000-4000-8000-000000000001`, ensuring zero startup ordering dependencies between services.

---

## 2. JWT & Security Architecture

- **Access Token**: Signed with `HS256` using `JWT_ACCESS_SECRET` (default TTL `15m`).
  - Payload: `{ sub: "<user-uuid>", role: "admin" | "client" | "freelancer", iat, exp }`.
  - Verified once at the **API Gateway**, which strips client-supplied `x-user-*` headers and injects verified `x-user-id` and `x-user-role` headers.
- **Refresh Token**: 48-byte cryptographically random opaque token (`base64url`), stored only as a `SHA-256` digest in `refresh_tokens`.
  - **Rotation & Reuse Detection**: Every `POST /api/auth/refresh` atomically revokes the old token and issues a new pair. Presenting an already-revoked refresh token immediately revokes **all** active sessions for that user.
  - **Live Role & Suspension Enforcement**: Both `login` and `refresh` re-read `role` and `status` from `user-service`. Suspended users receive `403 ACCOUNT_SUSPENDED`, and suspending a user from Admin Dashboard also triggers immediate refresh-token revocation via `/internal/auth/revoke-user/:userId`.
- **Password Security**: Hashed via Node `crypto.scrypt` with a 16-byte random salt and verified with `crypto.timingSafeEqual`.
- **Privilege Escalation Prevention**:
  - `POST /api/auth/signup` strictly accepts `role: 'client' | 'freelancer'` (`admin` is rejected by DTO validation).
  - `PATCH /api/users/me` whitelists profile fields only (`forbidNonWhitelisted: true`), preventing mass-assignment of `role` or `status`.
  - Admins cannot remove their own `admin` role or suspend their own account.

---

## 3. API Endpoints Reference

### Auth Service (`:3001`, via Gateway `/api/auth/...`)

| Method & Gateway Path | Auth | Body | Response `data` |
|---|---|---|---|
| `POST /api/auth/signup` | Public | `{ email, password, name, role: 'client' \| 'freelancer' }` | `{ accessToken, refreshToken, user }` |
| `POST /api/auth/login` | Public | `{ email, password }` | `{ accessToken, refreshToken, user }` |
| `POST /api/auth/refresh` | Public | `{ refreshToken }` | `{ accessToken, refreshToken }` |
| `POST /api/auth/logout` | Public | `{ refreshToken }` | `null` |
| `POST /api/auth/change-password` | Bearer JWT | `{ currentPassword, newPassword }` | `{ accessToken, refreshToken }` |

### User Service (`:3002`, via Gateway `/api/users/...`)

| Method & Gateway Path | Auth | Body / Query | Response `data` |
|---|---|---|---|
| `GET /api/users/me` | Bearer JWT | — | Full `UserProfile` (includes `email`) |
| `PATCH /api/users/me` | Bearer JWT | `{ name?, bio?, skills?, hourlyRate?, avatarUrl? }` | Updated `UserProfile` |
| `GET /api/users/freelancers` | Bearer JWT | `?page=1&limit=20&search=&skill=` | Paginated active freelancers (public fields) |
| `GET /api/users/:id` | Bearer JWT | — | `PublicUserProfile` (excludes `email`) |
| `GET /api/users/admin/stats` | Admin JWT | — | `{ total, active, suspended, byRole, joinedLast7Days }` |
| `GET /api/users/admin/users` | Admin JWT | `?page=1&limit=20&role=&status=&search=` | Paginated full user records |
| `PATCH /api/users/admin/users/:id/role` | Admin JWT | `{ role: 'admin' \| 'client' \| 'freelancer' }` | Updated `UserProfile` |
| `PATCH /api/users/admin/users/:id/status` | Admin JWT | `{ status: 'active' \| 'suspended' }` | Updated `UserProfile` |

### Internal Service-to-Service Endpoints (`x-internal-secret` only)

| Service | Method & Path | Purpose |
|---|---|---|
| `user-service` | `POST /internal/users` | Called by `auth-service` during signup (with rollback on failure) |
| `user-service` | `GET /internal/users/:id` | Called by `auth-service` (login/refresh) or other services to check user existence, role & status |
| `auth-service` | `POST /internal/auth/revoke-user/:userId` | Called by `user-service` when an admin suspends an account |

---

## 4. Integration Notes for Teammates (Members 2–6)

- **Member 2 (Projects — Assign Freelancer)**:
  - Frontend: Call `GET /api/users/freelancers?search=...&skill=...` to populate the Freelancer picker on Project Details.
  - Backend: Call `GET http://localhost:3002/internal/users/:freelancerId` via `internalRequest` to verify `role === 'freelancer'` and `status === 'active'` before assigning.
- **Members 2–5 (Displaying Client / Freelancer Names)**:
  - Call `GET /api/users/:id` from the frontend (or link to `/users/:id`) to display public profile info.
- **Member 6 (Notifications)**:
  - `auth-service` automatically emits `NotificationEventType.USER_REGISTERED` (`user.registered`) on `POST /api/auth/signup`.
