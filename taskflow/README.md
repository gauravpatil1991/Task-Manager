# TaskFlow – Kanban Task Manager

Full-stack web app: **Node.js + Express** (REST API) · **SQLite** (database) · **HTML/CSS/vanilla JS** (frontend).
No external AI/LLM calls – everything runs on your own server.

## Features
- Create, edit, delete tasks (full CRUD)
- Kanban board with **drag & drop** (To do → In progress → Done)
- Priority levels, due dates, overdue highlighting
- Live search + priority filter, statistics cards
- Light/dark theme, responsive layout
- Server-side validation, prepared SQL statements, XSS-safe rendering

## Run locally
```bash
npm install
npm start        # http://localhost:3000
```

## Folder structure
```
taskflow/
├── server.js          # Express app, REST API, SQLite
├── package.json
├── render.yaml        # optional Render blueprint
└── public/            # frontend served statically
    ├── index.html
    ├── style.css
    └── app.js
```

## REST API
| Method | Route | Purpose |
|---|---|---|
| GET | `/api/tasks?q=&priority=&status=` | list / search / filter |
| GET | `/api/stats` | counts for dashboard |
| POST | `/api/tasks` | create |
| PUT | `/api/tasks/:id` | update (partial allowed) |
| DELETE | `/api/tasks/:id` | delete |
| GET | `/health` | health check for Render |

## Deploy on Render (free)
1. Push this folder to a GitHub repo (`git init`, `git add .`, `git commit`, `git push`).
2. Render dashboard → **New → Web Service** → connect the repo.
3. Runtime **Node**, Build command `npm install`, Start command `npm start`.
4. Click **Create Web Service** and open the URL Render gives you.

> **Note:** Render's free tier has an ephemeral disk, so the SQLite file resets when the service redeploys or restarts.
> For permanent data, add a Render Disk (paid) and set env var `DB_PATH=/var/data/tasks.db`, or switch to Render's free PostgreSQL.

## Ideas to extend (good for viva / extra marks)
Login with JWT + bcrypt, per-user tasks, PostgreSQL, categories/labels, unit tests with Jest, pagination.
