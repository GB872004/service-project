# Member 2 Handoff — Project Management (`project-service`)

This document explains what **Member 2 (Project Management)** built and verified, and how **Members 3, 4, 5, and 6** should integrate with it.

---

## 1. What Is Done

### Backend (`services/project-service`, port `3004`, database `project_db`)
- **Database & Migration**:
  - `Project` model (`projects` table) in `services/project-service/prisma/schema.prisma`:
    `id`, `title`, `description`, `budget`, `deadline`, `status` (`draft | active | completed | cancelled`), `clientId`, `freelancerId`, `createdAt`, `updatedAt`.
  - Initial migration created and applied: `services/project-service/prisma/migrations/20261129195208_init_projects/`.
- **Gateway Endpoints** (prefix `/api/projects`, requires JWT):
  - `POST /api/projects` — `client` / `admin` creates a project (`draft`) and emits `project.created`.
  - `GET /api/projects` — paginated list & search (`?page&limit&search&status&clientId&freelancerId&mine=true`).
  - `GET /api/projects/:id` — get single project details.
  - `PATCH /api/projects/:id` — project `client` or `admin` updates fields or transitions status (`draft -> active -> completed`, `-> cancelled` via `PROJECT_TRANSITIONS`).
  - `PATCH /api/projects/:id/assign-freelancer` — project `client` or `admin` assigns `freelancerId` (automatically transitions `draft -> active`) and emits `project.freelancer_assigned`.
  - `DELETE /api/projects/:id` — project `client` or `admin` deletes the project.
- **Internal Service-to-Service Endpoint** (not exposed through the gateway; requires `x-internal-secret`):
  - `GET http://localhost:3004/internal/projects/:id` — returns `{ id, title, description, budget, deadline, status, clientId, freelancerId, createdAt, updatedAt }`.
- **Unit Tests**:
  - `services/project-service/src/projects/projects.service.spec.ts` + `health.controller.spec.ts` (**13/13 tests passing**).
- **Live E2E Verification**:
  - Verified all endpoints live through the API Gateway (`http://localhost:3000`) against PostgreSQL `project_db` (**10/10 checks passing**).

### Frontend (`apps/web/src/features/projects/`)
- `api.ts` — typed API client using `api()` and `request()` from `src/api/client.ts`.
- `ProjectsPage.tsx` (`/projects`) — Projects Dashboard with search, status filter, `My projects` filter, pagination, and project creation form for clients/admins.
- `ProjectDetailsPage.tsx` (`/projects/:id`) — Project Details page with freelancer assignment, edit form, status transitions, and delete action for project owners/admins.
- Wired into `apps/web/src/routes.tsx` (replacing Member 2's `<Placeholder>` components).

### Postman & Docs
- Updated `docs/postman/freelance-platform.postman_collection.json` with the **`Projects (Member 2)`** folder, **`Get project (internal)`**, and `projectUrl` / `projectId` / `freelancerId` variables.
- Added `services/project-service/README.md`.

---

## 2. How to Run Locally (for Teammates)

1. **Install dependencies & build** (once after pulling):
   ```powershell
   npm install
   npm run build
   ```
2. **Initialize PostgreSQL databases** (once, if not already done):
   ```powershell
   psql -U postgres -f infra/postgres/init.sql
   ```
   *(Make sure your local PostgreSQL password matches `POSTGRES_PASSWORD` in `.env`.)*
3. **Start the services you need**:
   ```powershell
   npm run dev -- gateway notification project web
   ```
   `npm run dev` automatically applies Prisma migrations before starting each service.
4. **Test login before `auth-service` is ready**:
   ```powershell
   npm run dev-token -- client       # or freelancer / admin
   ```
   Paste the token into the **Developer login** box on `http://localhost:5173`, or into the `accessToken` variable in Postman.

---

## 3. How Members 3–6 Follow After Member 2

### Member 3 (Milestone Management — `milestone-service`, port `3005`)
- **Database**: Store `projectId String @map("project_id") @db.Uuid` as a plain UUID column (no cross-database foreign key).
- **Validate project & permissions**: Call `project-service`'s internal endpoint using `@app/common`:
  ```ts
  import { internalRequest } from '@app/common';

  interface ProjectInfo {
    id: string;
    title: string;
    budget: number;
    status: string;
    clientId: string;
    freelancerId: string | null;
  }

  const project = await internalRequest<ProjectInfo>(
    'GET',
    `${process.env.PROJECT_SERVICE_URL ?? 'http://localhost:3004'}/internal/projects/${projectId}`,
  );
  ```
  - Use `project.clientId` to verify only the project's client (or `admin`) can create/edit/delete milestones.
  - Use `project.freelancerId` and `project.title` when sending `milestone.created` notifications (`sendNotificationEvent`).
  - Use `project.clientId` and `project.freelancerId` in `GET /internal/milestones/due-soon` (required by Member 6's deadline alerts in `docs/contracts.md`).
- **Frontend**: You can keep `/milestones` as your main dashboard and optionally link to/from `/projects/:id`.

### Member 4 (Submission & Approval — `approval-service`, port `3006`)
- Fetch the milestone from Member 3 (`milestone-service`), and if you need project ownership/participants, either read `clientId`/`freelancerId` from the milestone or call `GET /internal/projects/:id`.
- Follow the agreed status flow in `@app/common/statuses.ts`:
  - Milestone: `pending → in_progress → submitted → approved → paid` (and `submitted → revision_requested → submitted`).

### Member 5 (Payment Management — `payment-service`, port `3007`)
- Reference `milestoneId` and `projectId` as plain UUIDs.
- Use `PaymentStatus` and `PAYMENT_TRANSITIONS` from `@app/common`.

### Member 6 (Notifications & Integration)
- `project-service` already emits `NotificationEventType.PROJECT_CREATED` and `NotificationEventType.FREELANCER_ASSIGNED` to `notification-service` (`POST /internal/events`).
- Once Member 3 implements `GET /internal/milestones/due-soon`, set `MILESTONE_STUB=false` in `.env`.
