# Contracts between members

These are the agreements services rely on. Changing one needs the affected members to agree.

## 1. JWT (Member 1 signs, gateway verifies)

- Algorithm **HS256**, secret **`JWT_ACCESS_SECRET`** from `.env`.
- Payload: **`{ sub: <user uuid>, role: 'admin' | 'client' | 'freelancer' }`** (+ `iat`, `exp`). Type `JwtPayload` in `@app/common`.
- Access token lifetime `JWT_ACCESS_TTL` (15m). Refresh token: opaque or JWT, lifetime `JWT_REFRESH_TTL_DAYS`.

## 2. Auth endpoints (Member 1; the frontend and Postman depend on them)

All public (no token). Bodies are JSON; responses use the standard `{ success, data }` envelope.

| Method + path (via gateway) | Body | `data` returned |
|---|---|---|
| `POST /api/auth/signup` | `{ email, password, name, role: 'client' \| 'freelancer' }` | `{ accessToken, refreshToken, user }` |
| `POST /api/auth/login` | `{ email, password }` | `{ accessToken, refreshToken, user }` |
| `POST /api/auth/refresh` | `{ refreshToken }` | `{ accessToken, refreshToken }` (rotated) |
| `POST /api/auth/logout` | `{ refreshToken }` | `null` |

User endpoints (token required). Admin endpoints must live under `/api/users/admin/...`, because the gateway restricts that prefix to `admin`:

| Method + path (via gateway) | Body | Who |
|---|---|---|
| `GET /api/users/me` | | any |
| `PATCH /api/users/me` | `{ name?, ... }` | any |
| `GET /api/users/:id` | | any (public profile fields) |
| `GET /api/users/admin/users?page&limit` | | admin |
| `PATCH /api/users/admin/users/:id/role` | `{ role }` | admin |
| `PATCH /api/users/admin/users/:id/status` | `{ status: 'active' \| 'suspended' }` | admin |

Internal (service-to-service): `POST /internal/users` on user-service, called by auth-service on signup with the same id.
On refresh, auth-service must re-read role and status from user-service and refuse suspended users.

## 3. Status values (`@app/common/statuses.ts`)

| Entity | Values (allowed transitions are in the file) | Owner |
|---|---|---|
| Project | `draft → active → completed`, `→ cancelled` | Member 2 |
| Milestone | `pending → in_progress → submitted → approved → paid`; `submitted → revision_requested → submitted` | Member 3 |
| Submission | `submitted → approved / rejected / revision_requested` | Member 4 |
| Payment | `pending → completed / failed` (`failed → pending` = retry) | Member 5 |

Handoffs: Member 4 approves a submission → sets milestone `approved` (calls Member 3) → triggers payment (calls
Member 5) → payment `completed` → Member 5 sets milestone `paid` (calls Member 3).

## 4. Notification events (Member 6 receives)

`POST http://localhost:3003/internal/events` with header `x-internal-secret`, or simply:

```ts
import { sendNotificationEvent, NotificationEventType } from '@app/common';
await sendNotificationEvent({ type: NotificationEventType.SUBMISSION_APPROVED, userIds: [freelancerId], data: { milestoneId, milestoneTitle } });
```

`userIds` must be UUIDs. `data` is optional; these keys improve the message text: `projectTitle`, `milestoneTitle`,
`deadline`, `amount`. Event types: see `NotificationEventType` in `@app/common/events.ts`.

| Who sends | When | Type |
|---|---|---|
| Member 1 | after signup | `user.registered` |
| Member 2 | project created / freelancer assigned | `project.created`, `project.freelancer_assigned` |
| Member 3 | milestone created | `milestone.created` |
| Member 4 | submit / approve / reject / request revision | `submission.sent`, `submission.approved`, `submission.rejected`, `submission.revision_requested` |
| Member 5 | payment done / failed | `payment.completed`, `payment.failed` |
| Member 6 | hourly job | `milestone.deadline_near` |

## 5. Deadline alerts (Member 3 provides, Member 6 calls)

`GET /internal/milestones/due-soon?hours=24` on milestone-service (internal secret), returning milestones that are
not `approved`/`paid` with a deadline within the next `hours`:

```json
{ "success": true, "data": [ { "id": "uuid", "title": "Design", "deadline": "2026-12-01T12:00:00Z",
  "projectId": "uuid", "clientId": "uuid", "freelancerId": "uuid" } ] }
```

Until it exists, notification-service uses fake data (`MILESTONE_STUB=true`). Set it to `false` once it is ready.
