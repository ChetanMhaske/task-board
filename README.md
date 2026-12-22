# Team Project & Task Board (Kanban)

A full-stack team collaboration tool where users create projects, invite registered teammates, and manage tasks on an interactive Kanban board. Every API request enforces authentication, project membership, and role-based permissions on the backend, and every change is recorded in a project activity log.

---

## Features

### Authentication & Authorization
- JWT-based authentication with `bcryptjs` password hashing.
- Server-side validation on every endpoint using `zod`.
- Resource-level authorization enforced on **every** project, member, task, comment, and activity endpoint.
- Role-based rules:
  - **Project Owner**: updates/deletes project, invites and removes members (cannot remove self).
  - **Project Member**: views project & members, creates/edits/moves/deletes tasks, manages own comments, views activity log.
  - **Non-member**: blocked with `403 Forbidden` on every project route.

### Projects & Members
- **My Projects** dashboard listing every project the user owns or belongs to, with role badge, member count, and task count.
- Create projects with name and description.
- Invite existing registered users by email (`404` if not found, `409` if already a member).
- Remove members (owner-only; automatically unassigns that member's tasks inside the project).
- Project settings modal with owner-only edit and permanent delete with confirmation.

### Kanban Board
- Four columns: **To Do**, **In Progress**, **In Review**, **Done**.
- Tasks support title, description, assignee (validated to belong to the project), priority (`Low` / `Medium` / `High`), due date, labels, and column position.
- Smooth drag-and-drop between columns and within-column reordering powered by **`@dnd-kit/core`** and **`@dnd-kit/sortable`**.
- **Optimistic UI updates** with immediate rollback and error toast notification if the API call fails.
- Real-time client-side filters by **search text**, **assignee**, **priority**, and **label**.
- Visual **overdue task highlighting** for incomplete tasks past their due date.

### Comments & Activity Log
- Threaded comments on each task: add, edit own, delete own (ownership enforced on backend with `403`).
- Slide-over **Activity Log** drawer recording every create, update, move, reorder, invite, removal, and comment event (e.g., `Chetan moved "Setup API" to Done`).

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, Vite, React Router v6, Tailwind CSS, `@dnd-kit`, Axios, Lucide Icons |
| Backend | Node.js, Express.js (`routes -> controllers -> services`), Zod, JWT, bcryptjs, Helmet, CORS |
| Database | PostgreSQL (local or Supabase) with SQL schema & migration scripts |
| Testing | Jest, Supertest, `pg-mem` (in-memory PostgreSQL adapter for isolated API integration tests) |

---

## Project Structure

```text
task-board/
├── package.json                      # Root convenience scripts
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── database/
│   │   ├── schema.sql                # Full PostgreSQL schema
│   │   ├── seed.sql                  # Sample data notes
│   │   └── migrations/
│   │       └── 001_initial_schema.sql
│   ├── src/
│   │   ├── app.js                    # Express app factory
│   │   ├── server.js                 # HTTP server bootstrap & graceful shutdown
│   │   ├── config/                   # env.js, db.js
│   │   ├── middleware/               # auth.js, projectAuth.js, validate.js, errorHandler.js
│   │   ├── routes/                   # auth, project, task, comment, activity
│   │   ├── controllers/              # HTTP request/response handling
│   │   ├── services/                 # Business logic, SQL queries, transactions, audit logs
│   │   ├── validators/               # Zod request schemas
│   │   └── utils/                    # AppError, response helpers, migrate & seed runners
│   └── tests/
│       ├── testDb.js                 # pg-mem loader executing schema.sql
│       └── api.test.js               # End-to-end API & RBAC integration tests
└── frontend/
    ├── .env.example
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── api/client.js             # Axios instance & typed API helpers
        ├── context/                  # AuthContext, ToastContext
        ├── components/
        │   ├── ui/                   # Modal, Avatar, Spinner
        │   ├── layout/               # Navbar, ProtectedLayout, GuestRoute
        │   ├── projects/             # ProjectCard, CreateProjectModal
        │   └── board/                # KanbanColumn, TaskCard, FilterBar, Modals, ActivityDrawer
        ├── pages/                    # Login, Register, Projects, Board, NotFound
        └── utils/                    # constants.js, date.js
```

---

## Database Design & ER Diagram

```mermaid
erDiagram
  users ||--o{ projects : owns
  users ||--o{ project_members : joins
  projects ||--o{ project_members : has
  projects ||--o{ tasks : contains
  users ||--o{ tasks : assigned_to
  users ||--o{ tasks : created_by
  tasks ||--o{ comments : has
  users ||--o{ comments : writes
  projects ||--o{ activity_logs : logs
  users ||--o{ activity_logs : performs

  users {
    serial id PK
    varchar name
    varchar email UK
    text password_hash
    timestamptz created_at
  }

  projects {
    serial id PK
    int owner_id FK
    varchar name
    text description
    timestamptz created_at
    timestamptz updated_at
  }

  project_members {
    int project_id PK,FK
    int user_id PK,FK
    varchar role "owner | member"
    timestamptz joined_at
  }

  tasks {
    serial id PK
    int project_id FK
    varchar title
    text description
    varchar status "todo | in_progress | in_review | done"
    varchar priority "low | medium | high"
    int assignee_id FK "nullable"
    int created_by FK "nullable"
    date due_date "nullable"
    text_array labels
    int position
    timestamptz created_at
    timestamptz updated_at
  }

  comments {
    serial id PK
    int task_id FK
    int user_id FK
    text body
    timestamptz created_at
    timestamptz updated_at
  }

  activity_logs {
    serial id PK
    int project_id FK
    int user_id FK "nullable"
    varchar action
    text details
    timestamptz created_at
  }
```

**Design notes:**
- `project_members` uses a composite primary key `(project_id, user_id)` to prevent duplicate memberships and enforce a clean many-to-many relationship between `users` and `projects`.
- `ON DELETE CASCADE` on `projects -> project_members / tasks / activity_logs` and `tasks -> comments` guarantees clean removal when a project or task is deleted.
- `tasks.labels` uses PostgreSQL `TEXT[]` with lowercase normalization in validators so label filtering stays simple and fast (`$1 = ANY(t.labels)`).
- `tasks.position` tracks 0-based order inside each status column, re-compacted atomically inside a transaction when tasks move or are deleted.
- Composite index `idx_tasks_project_status_pos` and descending index `idx_activity_logs_project_created` optimize the two primary board queries.
- See [`backend/database/schema.sql`](backend/database/schema.sql) and [`backend/database/migrations/001_initial_schema.sql`](backend/database/migrations/001_initial_schema.sql) for the full DDL.

---

## Setup Instructions

### Prerequisites
- Node.js 18+
- PostgreSQL 13+ (local instance or [Supabase](https://supabase.com))

### 1. Clone & Install Dependencies

```bash
git clone https://github.com/ChetanMhaske/task-board.git
cd task-board

npm --prefix backend install
npm --prefix frontend install
```

### 2. Configure Environment Variables

Copy the example env files and fill in your credentials (never commit `.env`):

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

#### Backend (`backend/.env`)

| Variable | Description | Example |
| --- | --- | --- |
| `NODE_ENV` | Runtime mode | `development` |
| `PORT` | Express API port | `5000` |
| `DATABASE_URL` | PostgreSQL connection URI | `postgresql://postgres:postgres@localhost:5432/task_board` |
| `DB_SSL` | Enable SSL for cloud Postgres (e.g. Supabase) | `false` |
| `JWT_SECRET` | Strong random secret used to sign JWTs | *(generate via crypto)* |
| `JWT_EXPIRES_IN` | Token lifetime | `7d` |
| `CLIENT_URL` | Allowed frontend origin(s) for CORS | `http://localhost:5173` |

#### Frontend (`frontend/.env`)

| Variable | Description | Example |
| --- | --- | --- |
| `VITE_API_URL` | Base URL for backend API | `http://localhost:5000/api` |

### 3. Run Database Migrations & Optional Seed

```bash
npm run db:migrate
npm run db:seed
```

Seeded demo accounts (password: `Password123!`):
- `chetan@example.com` (Project Owner)
- `priya@example.com` (Project Member)
- `arjun@example.com` (Project Member)

### 4. Start Development Servers

In separate terminals:

```bash
# Terminal 1 — Backend API (http://localhost:5000)
npm run dev:backend

# Terminal 2 — Frontend App (http://localhost:5173)
npm run dev:frontend
```

---

## Running Tests & Production Build

The backend test suite uses Jest + Supertest against an in-memory PostgreSQL database (`pg-mem`) initialized from `backend/database/schema.sql`, so you can run tests without needing a local PostgreSQL service running:

```bash
npm run test:backend
npm run build:frontend
```

---

## API Reference

All endpoints return a consistent JSON envelope:

```json
// Success
{ "success": true, "data": { ... }, "message": "Optional message" }

// Error
{ "success": false, "error": { "message": "Human readable reason", "code": "ERROR_CODE", "details": [...] } }
```

### Health & Auth

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | API health check |
| `POST` | `/api/auth/register` | Public | Register a new user (`name`, `email`, `password`) |
| `POST` | `/api/auth/login` | Public | Sign in and receive JWT token |
| `GET` | `/api/auth/me` | Bearer | Get currently authenticated user |

### Projects & Members

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/projects` | Authenticated | List all projects the user owns or belongs to |
| `POST` | `/api/projects` | Authenticated | Create a new project (creator becomes `owner`) |
| `GET` | `/api/projects/:projectId` | Member | Get project details and member list |
| `PATCH` | `/api/projects/:projectId` | Owner | Update project name or description |
| `DELETE` | `/api/projects/:projectId` | Owner | Permanently delete project |
| `GET` | `/api/projects/:projectId/members` | Member | List all members of a project |
| `POST` | `/api/projects/:projectId/members` | Owner | Invite a registered user by `email` |
| `DELETE` | `/api/projects/:projectId/members/:userId` | Owner | Remove member & unassign their tasks (owner protected) |

### Tasks

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/projects/:projectId/tasks` | Member | List tasks (supports `?assigneeId=&priority=&status=&label=&search=`) |
| `POST` | `/api/projects/:projectId/tasks` | Member | Create a task (assignee must be a project member) |
| `GET` | `/api/projects/:projectId/tasks/:taskId` | Member | Get single task |
| `PATCH` | `/api/projects/:projectId/tasks/:taskId` | Member | Update task fields |
| `PATCH` | `/api/projects/:projectId/tasks/:taskId/move` | Member | Move/reorder task (`status`, `position`) |
| `DELETE` | `/api/projects/:projectId/tasks/:taskId` | Member | Delete task and re-compact column positions |

### Comments & Activity Log

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/projects/:projectId/tasks/:taskId/comments` | Member | List comments on a task |
| `POST` | `/api/projects/:projectId/tasks/:taskId/comments` | Member | Add comment |
| `PATCH` | `/api/projects/:projectId/tasks/:taskId/comments/:commentId` | Author | Edit own comment |
| `DELETE` | `/api/projects/:projectId/tasks/:taskId/comments/:commentId` | Author | Delete own comment |
| `GET` | `/api/projects/:projectId/activity` | Member | Paginated project activity log (`?limit=&offset=`) |

---

## Business Rules Enforced on the Server

1. Every project/task/comment/activity endpoint verifies JWT authentication (`401`) and project membership (`403`).
2. Only the project owner can update/delete the project, invite members, or remove members (`403`).
3. The project owner cannot be removed (`400`).
4. Inviting an unregistered email returns `404`; inviting an existing member returns `409`.
5. Assigning a task to someone outside the project returns `400`; removing a member unassigns their tasks atomically.
6. Only a comment's author can edit or delete that comment (`403`).
7. Every create, update, move, reorder, invite, remove, and delete operation logs an entry in `activity_logs` inside the same database transaction.
