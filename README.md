# Team Project & Task Board (Kanban)

A full-stack Kanban task board built with React, Node.js, Express, and PostgreSQL. Users can create projects, invite registered teammates by email, manage tasks across columns with drag-and-drop, leave comments, and track changes in an activity log.

## Features

- User signup and login with JWT authentication and bcrypt password hashing
- Create projects, edit/delete projects (owner only), and view all your projects on one page
- Invite registered users by email and remove members (owner cannot be removed)
- Kanban board with 4 columns: **To Do**, **In Progress**, **In Review**, **Done**
- Drag and drop tasks between columns (updates immediately and rolls back if the API fails)
- Create, edit, and delete tasks with title, description, assignee, priority, due date, and labels
- Filter tasks by search text, assignee, priority, and label
- Overdue tasks are highlighted on the board and in the task modal
- Comment thread on each task (users can edit or delete only their own comments)
- Project activity log that records project, member, task, move, and comment changes
- Backend checks login, project membership, and owner permissions on every protected route

## Tech Stack

- **Frontend:** React (Vite), React Router, Tailwind CSS, `@dnd-kit`, Axios, Lucide Icons
- **Backend:** Node.js, Express.js (`routes -> controllers -> services`), Zod, JWT, bcryptjs
- **Database:** PostgreSQL (local or Supabase)
- **Testing:** Jest, Supertest, `pg-mem`

## Database Design

The SQL schema is in [`backend/database/schema.sql`](backend/database/schema.sql) (and migration file in [`backend/database/migrations/001_initial_schema.sql`](backend/database/migrations/001_initial_schema.sql)).

Main tables:
- `users` – stores user accounts (`id`, `name`, `email`, `password_hash`, `created_at`)
- `projects` – stores projects and their `owner_id`
- `project_members` – links users and projects with a `role` (`owner` or `member`) using composite PK `(project_id, user_id)`
- `tasks` – stores Kanban tasks, status, priority, `assignee_id`, `due_date`, `labels` (`TEXT[]`), and column `position`
- `comments` – stores task comments linked to `task_id` and `user_id`
- `activity_logs` – stores a history of every action inside each project

## Setup Steps

### 1. Install dependencies

```bash
git clone https://github.com/ChetanMhaske/task-board.git
cd task-board

npm --prefix backend install
npm --prefix frontend install
```

### 2. Configure environment variables

Copy the example files and fill in your values (do not commit `.env`):

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

**Backend (`backend/.env`):**
- `PORT` – server port (default `5000`)
- `DATABASE_URL` – PostgreSQL connection URL
- `DB_SSL` – set to `true` if using Supabase or cloud Postgres
- `JWT_SECRET` – secret key for signing JWT tokens
- `JWT_EXPIRES_IN` – token expiry (default `7d`)
- `CLIENT_URL` – frontend URL for CORS (default `http://localhost:5173`)

**Frontend (`frontend/.env`):**
- `VITE_API_URL` – backend API URL (default `http://localhost:5000/api`)

### 3. Run migrations & optional seed data

```bash
npm run db:migrate
npm run db:seed
```

Seeded demo accounts (password: `Password123!`):
- `chetan@example.com` (owner)
- `priya@example.com` (member)
- `arjun@example.com` (member)

### 4. Start the app

Run these in two separate terminals:

```bash
# Backend (http://localhost:5000)
npm run dev:backend

# Frontend (http://localhost:5173)
npm run dev:frontend
```

## API Endpoints

All responses use a consistent JSON format (`{ success: true, data: ... }` or `{ success: false, error: { message, code } }`).

### Auth
- `GET /api/health` – health check
- `POST /api/auth/register` – register a new account
- `POST /api/auth/login` – log in and get JWT token
- `GET /api/auth/me` – get current logged-in user

### Projects & Members
- `GET /api/projects` – list projects the user belongs to
- `POST /api/projects` – create a project
- `GET /api/projects/:projectId` – get project details and members (member only)
- `PATCH /api/projects/:projectId` – update project (owner only)
- `DELETE /api/projects/:projectId` – delete project (owner only)
- `GET /api/projects/:projectId/members` – list members (member only)
- `POST /api/projects/:projectId/members` – invite a registered user by email (owner only)
- `DELETE /api/projects/:projectId/members/:userId` – remove a member (owner only)

### Tasks
- `GET /api/projects/:projectId/tasks` – list tasks with optional filters (`assigneeId`, `priority`, `status`, `label`, `search`)
- `POST /api/projects/:projectId/tasks` – create a task
- `GET /api/projects/:projectId/tasks/:taskId` – get a task
- `PATCH /api/projects/:projectId/tasks/:taskId` – update a task
- `PATCH /api/projects/:projectId/tasks/:taskId/move` – move/reorder a task between columns
- `DELETE /api/projects/:projectId/tasks/:taskId` – delete a task

### Comments & Activity Log
- `GET /api/projects/:projectId/tasks/:taskId/comments` – list task comments
- `POST /api/projects/:projectId/tasks/:taskId/comments` – add a comment
- `PATCH /api/projects/:projectId/tasks/:taskId/comments/:commentId` – edit own comment
- `DELETE /api/projects/:projectId/tasks/:taskId/comments/:commentId` – delete own comment
- `GET /api/projects/:projectId/activity` – get project activity log

## Running Tests & Build

Backend API tests run with an in-memory PostgreSQL database (`pg-mem`), so no local Postgres server is needed:

```bash
npm run test:backend
npm run build:frontend
```
