# Architecture

```mermaid
flowchart TB
    browser["Browser<br/>React app :5173"]

    subgraph gw["API Gateway :3000 (Member 6)"]
        direction TB
        g1["1. Rate limit login + signup"]
        g2["2. Strip client x-user-* headers<br/>verify JWT { sub, role }"]
        g3["3. Role rules (ROLE_RULES)"]
        g4["4. Route by prefix, add x-user-id,<br/>x-user-role, x-internal-secret"]
        g1 --> g2 --> g3 --> g4
    end

    browser -- "HTTPS + Bearer token<br/>/api/..." --> gw

    subgraph services["Services (accept only requests with x-internal-secret)"]
        auth["auth-service :3001<br/>Member 1"]
        user["user-service :3002<br/>Member 1"]
        project["project-service :3004<br/>Member 2"]
        milestone["milestone-service :3005<br/>Member 3"]
        approval["approval-service :3006<br/>Member 4"]
        payment["payment-service :3007<br/>Member 5"]
        notif["notification-service :3003<br/>Member 6"]
    end

    g4 -- "/api/auth" --> auth
    g4 -- "/api/users" --> user
    g4 -- "/api/projects" --> project
    g4 -- "/api/milestones" --> milestone
    g4 -- "/api/approvals, /api/submissions" --> approval
    g4 -- "/api/payments" --> payment
    g4 -- "/api/notifications" --> notif

    auth -. "create profile on signup" .-> user
    approval -. "milestone approved" .-> milestone
    approval -. "trigger payment" .-> payment
    project & milestone & approval & payment -. "POST /internal/events" .-> notif
    notif -. "hourly: GET /internal/milestones/due-soon" .-> milestone

    subgraph pg["PostgreSQL (one server)"]
        db1[(auth_db)]
        db2[(user_db)]
        db3[(project_db)]
        db4[(milestone_db)]
        db5[(approval_db)]
        db6[(payment_db)]
        db7[(notification_db)]
    end

    auth --- db1
    user --- db2
    project --- db3
    milestone --- db4
    approval --- db5
    payment --- db6
    notif --- db7
```

Solid arrows: requests from users through the gateway. Dotted arrows: service-to-service REST calls (internal secret,
never through the gateway).

## Request life cycle

1. The browser calls `GET /api/projects` with `Authorization: Bearer <access token>`.
2. The gateway removes any `x-user-*` / `x-internal-secret` headers the client sent (anti-spoofing).
3. It verifies the token (HS256, `JWT_ACCESS_SECRET`) and reads `{ sub, role }`. Bad or expired = 401.
4. It checks `ROLE_RULES` in `services/api-gateway/src/routes.ts`. Wrong role = 403.
5. It forwards to `project-service` at `/projects`, adding `x-user-id`, `x-user-role`, `x-internal-secret`,
   and removing `Authorization`.
6. project-service checks the internal secret (global guard), reads the user with `@CurrentUser()`, and answers in
   the standard `{ success, data }` format, which the gateway streams back unchanged.

## Key design decisions

| Decision | Why |
|---|---|
| Single API gateway | One entry point: security, CORS, rate limiting and routing live in one place; the frontend knows one URL. |
| Gateway verifies JWT, services trust headers | Token logic is written once. Services stay simple and testable with plain headers. |
| Shared internal secret | Stops anyone bypassing the gateway by calling a service port directly. |
| `/internal/*` routes | Service-to-service endpoints. The gateway only forwards `/<prefix>/...`, so they are unreachable from outside. |
| Database per service, no cross-service foreign keys | Services are independent; they reference each other only by id and talk over REST. |
| Access token 15 min + refresh token 7 days | A stolen access token expires fast; role changes/suspensions apply on the next refresh. |
| Notifications are fire-and-forget | A notification failure never breaks the business action that caused it. |
| Deadline alerts: hourly job + dedupe key | Polling is simple; a unique key guarantees one alert per milestone per user per day. |
| Shared `@app/common` package | Same roles, statuses, error format and guards in every service; status values cannot drift between members. |
| Bell polls every 30 s | Much simpler than WebSockets; good enough at this scale. |
| No Docker | The team runs one native PostgreSQL; `npm run dev` starts everything. |
