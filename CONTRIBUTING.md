# Contributing: team conventions

Read [docs/contracts.md](docs/contracts.md) first: it lists what other members rely on from you.

## Your service

Every backend service is a copy of `services/_template` (NestJS + Prisma + Swagger + validation + standard errors).
The placeholders for Members 1-5 are already created and routed. To add a **new** service:

```sh
sh scripts/new-service.sh reports          # creates services/reports-service
```

Then add it to `SERVICES` in `scripts/dev.js`, its database to `infra/postgres/init.sql`, and its URL prefix to
`SERVICES` in `services/api-gateway/src/routes.ts`.

### Inside a service

```
src/
  main.ts                 // createApp(...) from @app/common: don't change
  app.module.ts           // add your feature module to imports
  prisma/                 // PrismaService (inject it)
  <feature>/              // your code: controller, service, dto
prisma/schema.prisma      // your models
```

Database changes: edit `prisma/schema.prisma`, then from your service folder
`npx prisma migrate dev --name what_changed` (needs `DATABASE_URL`; easiest: `$env:DATABASE_URL="postgresql://postgres:postgres@localhost:5432/project_db"`).
Commit the generated `prisma/migrations` folder. `npm run dev` applies migrations automatically.

## Database naming

- One database per service. Never read or write another service's database: call its API.
- Primary keys: `id String @id @default(uuid()) @db.Uuid`.
- Tables plural snake_case (`@@map("milestones")`), columns snake_case (`@map("created_at")`).
- Every table: `createdAt @map("created_at")`, `updatedAt @updatedAt @map("updated_at")`.
- References to other services' data: plain `@db.Uuid` column named `<thing>Id` (`freelancerId`), **no foreign key**.

## Endpoints

- Paths: plural, kebab-case, under your prefix: `GET /projects`, `GET /projects/:id`, `PATCH /projects/:id/assign-freelancer`.
  The browser calls them as `/api/projects/...` through the gateway.
- Service-to-service endpoints go under `/internal/...` (e.g. `GET /internal/milestones/due-soon`). The gateway can't reach them.
- Validate every body/query with a DTO class (`class-validator`). Unknown fields are rejected.
- Lists: take `@Query() q: PaginationQueryDto` (`?page=1&limit=20`) and `return Paginated.of(items, total, q)`.
- Decorate controllers with `@ApiTags(...)` so they show in Swagger.

## Response and error format

Just `return` your data; the global interceptor wraps it:

```json
{ "success": true, "data": { ... }, "meta": { "page": 1, "limit": 20, "total": 42, "totalPages": 3 } }
```

Throw Nest exceptions for errors (`NotFoundException`, `ForbiddenException`, `BadRequestException`, ...); the global
filter turns them into:

```json
{ "success": false, "error": { "code": "NOT_FOUND", "message": "Project not found" }, "path": "/projects/1", "timestamp": "..." }
```

Custom code: `throw new ConflictException({ code: 'ALREADY_ASSIGNED', message: 'Freelancer already assigned' })`.
Validation errors come back as `code: "VALIDATION_ERROR"` with `details: [...]`.

## Who is calling? (current user)

The gateway has already verified the token. Read the user with:

```ts
@Get('mine')
mine(@CurrentUser() user: CurrentUserData) { ... }        // { userId, role }
// or @CurrentUser('userId') userId: string
```

Coarse role rules (whole URL prefixes) go in `ROLE_RULES` in `services/api-gateway/src/routes.ts`. Fine rules
("only the project's client may edit it") belong in your service: compare `user.userId` with your data and throw
`ForbiddenException`.

## Calling another service

```ts
import { internalRequest } from '@app/common';
const milestone = await internalRequest<Milestone>('GET', `${process.env.MILESTONE_SERVICE_URL ?? 'http://localhost:3005'}/milestones/${id}`, { user });
```

It adds the internal secret (and the user headers if you pass `user`), unwraps `data`, and rethrows remote errors.

## Sending notifications

```ts
import { sendNotificationEvent, NotificationEventType } from '@app/common';
await sendNotificationEvent({ type: NotificationEventType.PAYMENT_COMPLETED, userIds: [freelancerId], data: { amount, milestoneTitle } });
```

It never throws: a notification problem must not fail your request. Need a new event type? Ask Member 6 (add it to
`events.ts` and a message template in notification-service).

## Shared status values

Use the enums from `@app/common` (`MilestoneStatus.APPROVED`, ...), never raw strings. Check transitions with
`canTransition(MILESTONE_TRANSITIONS, from, to)`.

## Frontend

- Your pages go in `apps/web/src/features/<yours>/`. Replace your `<Placeholder>` in `apps/web/src/routes.tsx`.
- Call the backend only through `api()` / `request()` from `src/api/client.ts` (tokens and refresh are handled).
- Current user: `const { user } = useAuth()`.
- Tell others something changed? Notifications are created by the backend; the bell updates by itself.

## Git

- Branch per feature: `member2/project-crud`. Small commits, clear messages.
- `.env` is committed and shared. New env var? Add it to both `.env` and `.env.example` with a comment.
- Changing `@app/common`? It affects everyone: tell the team first.
