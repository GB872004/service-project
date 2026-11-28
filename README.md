# Freelance Project Management Platform

University microservices project: clients create projects, split them into milestones, freelancers submit deliverables,
clients review them, approved milestones trigger a simulated payment, and everyone gets notifications.

Architecture: [docs/architecture.md](docs/architecture.md) · Team conventions: [CONTRIBUTING.md](CONTRIBUTING.md) ·
API contracts between members: [docs/contracts.md](docs/contracts.md)

## Requirements

- Node.js 22+
- PostgreSQL 16, installed natively (no Docker). Default user `postgres` / password `postgres`, or change `.env`.

## First-time setup

```powershell
npm run setup                      # npm install + build every package
# .env is in the repo: set POSTGRES_PASSWORD to your local PostgreSQL password
psql -U postgres -f infra/postgres/init.sql   # creates the 7 databases (once)
```

## Run

```powershell
npm run dev                                   # everything: gateway, 7 services, website
npm run dev -- gateway notification web       # only some (names below)
```

`npm run dev` loads `.env`, gives each service its port and database, applies Prisma migrations, and starts every
part in watch mode with coloured log prefixes. Open http://localhost:5173.

## Ports

| Name (for `npm run dev --`) | Part | Port | Database | Owner |
|---|---|---|---|---|
| `web` | React website | 5173 | none | all (shell: Member 6) |
| `gateway` | API gateway, the only backend entry point | 3000 | none | Member 6 |
| `auth` | auth-service | 3001 | `auth_db` | Member 1 |
| `user` | user-service | 3002 | `user_db` | Member 1 |
| `notification` | notification-service | 3003 | `notification_db` | Member 6 |
| `project` | project-service | 3004 | `project_db` | Member 2 |
| `milestone` | milestone-service | 3005 | `milestone_db` | Member 3 |
| `approval` | approval-service | 3006 | `approval_db` | Member 4 |
| `payment` | payment-service | 3007 | `payment_db` | Member 5 |

## Useful URLs

- http://localhost:3000/api/health: status of every service
- http://localhost:3000/docs: Swagger for every service (dropdown, top right), "Try it out" goes through the gateway
- http://localhost:300X/docs: one service's own Swagger

## Logging in before auth-service exists

```powershell
npm run dev-token -- freelancer     # or client / admin; prints a token valid 12h
```

Use it as `Authorization: Bearer <token>` (Postman: paste into the `accessToken` variable), or on the website's
login page under "Developer login".

## Tests

```powershell
npm test            # unit tests in every package
npm run smoke       # end-to-end through the gateway (platform must be running)
```

Postman: import [docs/postman/freelance-platform.postman_collection.json](docs/postman/freelance-platform.postman_collection.json).
