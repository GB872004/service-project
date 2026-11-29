# Project Service (`project-service` — Member 2)

Manages freelance projects, search/filtering, status lifecycle, and freelancer assignment.

- **Port:** `3004`
- **Database:** `project_db` (`projects` table)
- **Gateway prefix:** `/api/projects`

## Database Schema (`prisma/schema.prisma`)

Table `projects`:
- `id` (`UUID`, primary key)
- `title` (`String`)
- `description` (`String`, default `""`)
- `budget` (`Float`)
- `deadline` (`DateTime?`)
- `status` (`String`, default `"draft"` — `draft | active | completed | cancelled`)
- `client_id` (`UUID`, indexed)
- `freelancer_id` (`UUID?`, indexed)
- `created_at`, `updated_at`

## Endpoints (via API Gateway `/api/projects`)

| Method | Path | Who | Description |
|---|---|---|---|
| `POST` | `/api/projects` | `client`, `admin` | Create a new project (`draft`) and emit `project.created` |
| `GET` | `/api/projects` | any logged-in user | Paginated list & search (`?page&limit&search&status&clientId&freelancerId&mine=true`) |
| `GET` | `/api/projects/:id` | any logged-in user | Get project details |
| `PATCH` | `/api/projects/:id` | project `client` or `admin` | Update project fields or transition status (`draft -> active -> completed`, `-> cancelled`) |
| `PATCH` | `/api/projects/:id/assign-freelancer` | project `client` or `admin` | Assign `freelancerId` (transitions `draft -> active`) and emit `project.freelancer_assigned` |
| `DELETE` | `/api/projects/:id` | project `client` or `admin` | Delete a project |

## Internal Endpoint (service-to-service)

Requires `x-internal-secret` header (not reachable via API Gateway):
- `GET http://localhost:3004/internal/projects/:id` — returns project details (`clientId`, `freelancerId`, `title`, `status`, `budget`) for Milestone, Approval, and Payment services.

## Local Migration & Testing

```powershell
# Generate Prisma client & run unit tests
npm run build -w services/project-service
npm test -w services/project-service

# Apply database migration (requires PostgreSQL running and project_db created)
$env:DATABASE_URL="postgresql://postgres:postgres@localhost:5432/project_db"
npx prisma migrate dev --name init_projects
```
