# Hey Team! — Member 2 (Projects) Quick Guide

This is the quick, plain-English version of what I built for **Member 2 (Project Management)** and how to pick up from here. *(For the full technical reference, see [member2-readme.md](member2-readme.md).)*

---

## What's Ready

Everything for **Projects** is built, connected to PostgreSQL (`project_db`), and tested:

- **Backend (`project-service` on port `3004`)**:
  - Clients can **create, edit, and delete** projects.
  - Anyone logged in can **browse, search, and filter** projects (including "My projects").
  - Clients can **assign a freelancer** to a project (which automatically moves the project from `draft` to `active`).
  - Status transitions (`draft → active → completed` / `cancelled`) and ownership checks are enforced.
  - Notifications are automatically sent when a project is created or a freelancer is assigned.
- **Frontend**:
  - **Projects Dashboard** (`/projects`) — search, filter, create new projects, and view project cards.
  - **Project Details** (`/projects/:id`) — view full details, assign a freelancer, edit, change status, or delete.
- **Postman & Tests**:
  - All Project endpoints are in the shared Postman collection (`Projects (Member 2)` folder).
  - Unit tests (`13/13`) and live gateway checks (`10/10`) are passing.

---

## How to Run It on Your Machine

If you just pulled my branch:

1. **Install & build** (only needed once after pulling):
   ```powershell
   npm install
   npm run build
   ```
2. **Make sure PostgreSQL is running** and the databases exist (only needed once):
   ```powershell
   psql -U postgres -f infra/postgres/init.sql
   ```
   *(Password in `.env` is `admin1234`.)*
3. **Start the app**:
   ```powershell
   npm run dev -- gateway notification project web
   ```
   Open **http://localhost:5173**.

> **Tip (before `auth-service` is ready):**
> Run `npm run dev-token -- client` (or `freelancer` / `admin`), copy the token it prints, click **Developer login** on the login page, and paste it in!

---

## What You Need From Me (by Role)

- **Member 3 (Milestones — up next!)**:
  - Store `projectId` in your `milestones` table as a plain UUID (**no** database foreign key to `project_db`).
  - Whenever you need to check that a project exists or see who its `clientId` / `freelancerId` is, call my internal endpoint using `internalRequest` from `@app/common`:
    ```ts
    const project = await internalRequest(
      'GET',
      `${process.env.PROJECT_SERVICE_URL ?? 'http://localhost:3004'}/internal/projects/${projectId}`,
    );
    ```
- **Member 4 (Submissions & Approvals)**:
  - Same thing if you ever need the project's `clientId`, `freelancerId`, or `title` — `GET /internal/projects/:id` is ready for you.
- **Member 5 (Payments)**:
  - Just store `projectId` / `milestoneId` as plain UUIDs and use the shared statuses from `@app/common`.
- **Member 6 (Notifications & Integration)**:
  - `project-service` already sends `project.created` and `project.freelancer_assigned` events to `notification-service`.

If anything is unclear or you need an extra field on `/internal/projects/:id`, ping me!
