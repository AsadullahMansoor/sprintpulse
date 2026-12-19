# SprintPulse

A full-stack collaborative sprint planning, Kanban board, time tracking, and analytics workspace built entirely with **Node.js (ES Modules)** and **modern vanilla JavaScript** — zero external dependencies.

## Features

- **Authentication & Sessions**: `scrypt` password hashing with per-user salts, timing-safe checks, and HMAC-SHA256 signed `HttpOnly` cookies (plus `Bearer` token API support).
- **Project Workspaces & RBAC**: Multi-project workspaces with `admin` / `member` roles, member invitations, and immutable project activity audit logs.
- **Interactive Kanban Board**: Drag-and-drop workflow transitions (`backlog`, `todo`, `in_progress`, `review`, `done`), optimistic UI updates, live search (`/`), priority/assignee/sprint filters, and keyboard shortcuts (`n` for new task, `Esc` to close modals).
- **Sprint Planning & Backlog**: Create sprints, assign tasks across iterations, enforce single active sprint per project, and carry incomplete items back to backlog upon sprint completion.
- **Task Collaboration & Time Tracking**: Task detail modal with subtask checklists, threaded comments, live stopwatch timer, and manual work log entries.
- **Analytics Dashboard**: SVG Sprint Burndown (ideal vs. actual), Sprint Velocity bars, Status Breakdown, and Team Workload metrics.
- **Real-Time Multi-Tab Sync**: Server-Sent Events (`EventSource`) streaming live project updates across connected clients.
- **Security & Persistence**: Atomic temp-file JSON store with serialized transaction queue, security headers (CSP, `X-Frame-Options`, `nosniff`), path-traversal protection, and sliding-window API rate limiting.

## Architecture

```text
sprintpulse/
├── public/                 # Modular ES6 SPA frontend
│   ├── css/                # Design tokens, dark/light themes, layout & components
│   └── js/
│       ├── app.js          # App shell, EventSource sync, keyboard shortcuts
│       ├── api.js          # Fetch REST client
│       ├── state.js        # Reactive client store
│       ├── components/     # Sidebar, Task Modal (timer/subtasks/comments), Toasts
│       └── views/          # Auth, Kanban Board, Sprints, Analytics, Settings
├── scripts/
│   └── seed.js             # Seed demo workspace (users, sprints, tasks, logs)
├── src/server/
│   ├── auth/               # scrypt crypto & HMAC session tokens
│   ├── db/                 # Atomic JsonStore & demo seed generator
│   ├── events/             # SSE EventBroker with keepalive
│   ├── routes/             # REST endpoints (auth, projects, sprints, tasks, comments, timelogs, analytics)
│   ├── services/           # Access control, activity audit, task hydration, analytics
│   ├── utils/              # Config, logger, HTTP helpers, validation, AppError
│   ├── app.js              # HTTP server & middleware pipeline
│   ├── index.js            # Server entrypoint
│   ├── router.js           # Zero-dependency parameterized HTTP router
│   └── static.js           # Static asset server with ETag & SPA fallback
└── tests/                  # Unit & HTTP integration tests (node:test)
```

## Quick Start

Requires **Node.js >= 18.18.0**.

```bash
# 1. Seed a sample multi-sprint workspace (optional)
node scripts/seed.js

# 2. Start the server (defaults to http://127.0.0.1:3000)
node src/server/index.js
```

Demo account seeded by `scripts/seed.js`:
- **Email**: `asad@sprintpulse.dev`
- **Password**: `demo1234`

## Running Tests

```bash
node --test tests/*.test.js
```

## REST API Overview

| Group | Endpoints |
| :--- | :--- |
| Health | `GET /api/health` |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `PATCH /api/auth/me` |
| Projects | `GET /api/projects`, `POST /api/projects`, `GET /api/projects/:id`, `PATCH /api/projects/:id`, `POST /api/projects/:id/members`, `DELETE /api/projects/:id/members/:userId`, `GET /api/projects/:id/activity` |
| Sprints | `GET /api/projects/:projectId/sprints`, `POST /api/projects/:projectId/sprints`, `POST /api/sprints/:id/start`, `POST /api/sprints/:id/complete` |
| Tasks | `GET /api/projects/:projectId/tasks`, `POST /api/projects/:projectId/tasks`, `GET /api/tasks/:id`, `PATCH /api/tasks/:id`, `DELETE /api/tasks/:id` |
| Subtasks | `POST /api/tasks/:id/subtasks`, `PATCH /api/tasks/:id/subtasks/:subId`, `DELETE /api/tasks/:id/subtasks/:subId` |
| Collaboration | `POST /api/tasks/:taskId/comments`, `DELETE /api/comments/:id`, `POST /api/tasks/:taskId/timelogs` |
| Analytics & Live | `GET /api/projects/:projectId/analytics`, `GET /api/projects/:projectId/events` (SSE) |

![sprintpulse preview](preview.svg)
