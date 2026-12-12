# DevTrack

**DevTrack – Developer Task Management System** is a MERN application for organizing projects and their work in one place. Users can register and sign in, manage their projects, and track project tasks on a Kanban-style board with search and filters.

## Problem and objectives

Development work is often spread across project notes, task lists, and status updates. DevTrack brings that work together so a developer can:

- Keep project details and their tasks organized.
- Track task status, priority, project assignment, and due date.
- See a real-data summary of projects and task progress.
- Keep each user's projects and tasks private to that authenticated account.

## Features

- Account registration and login with normalized email addresses, bcrypt password hashing, and JWT bearer authentication.
- Protected dashboard with project and task totals, task status counts, recent projects, and recent tasks.
- Project create, list, detail, update, and delete operations.
- Task create, list, detail, update, and delete operations.
- Kanban task board with **Pending**, **In Progress**, and **Completed** columns.
- Task priorities: **Low**, **Medium**, and **High**.
- Search by task title and filters by status, priority, and project; filters can be combined.
- Owner-scoped project and task operations in the backend.
- Responsive frontend layout with loading, error, and empty states.

## Technology stack

| Area | Technologies |
| --- | --- |
| Frontend | React, Vite, React Router, Axios, CSS |
| Backend | Node.js, Express, CommonJS |
| Database | MongoDB, Mongoose |
| Authentication | JSON Web Tokens (`jsonwebtoken`), `bcryptjs` |
| Tests | Node.js built-in test runner (`node --test`) |

The client uses the dependencies already declared in `client/package.json`; the backend dependencies are declared in `server/package.json`.

## Project structure

```text
Dev-Track/
├── client/
│   ├── public/
│   └── src/
│       ├── assets/
│       ├── components/
│       ├── context/
│       ├── pages/
│       ├── services/
│       ├── App.jsx
│       ├── App.css
│       ├── index.css
│       └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   └── vite.config.js
├── server/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── test/
│   ├── app.js
│   ├── server.js
│   ├── .env.example
│   ├── package.json
│   └── package-lock.json
├── .gitignore
└── README.md
```

The client pages handle login, registration, dashboard, projects, project details, and tasks. Reusable UI is in `client/src/components`; API wrappers are in `client/src/services`; authentication state is in `client/src/context`. The backend separates route definitions, controllers, models, database configuration, and middleware.

## Architecture and data flow

1. The React app calls the backend through Axios services configured with `VITE_API_URL`.
2. Authenticated requests attach the JWT in the `Authorization: Bearer <token>` header.
3. Express mounts the `/api/v1` routes. Protected route handlers use the shared JWT middleware, which verifies the token and loads the user.
4. Controllers validate request fields and scope project/task operations to the authenticated user. Task creation and reassignment also check that the selected project belongs to that user. Project deletion removes its owner's associated tasks in the same MongoDB transaction.
5. Mongoose reads and writes MongoDB documents. JSON responses return the requested resource or a consistent `{ success, message }` error shape.
6. The dashboard calculates its counts from the projects and tasks returned by the API; it does not use seeded frontend sample data.

## Authentication

Registration sends a name, email, and password to the backend. The backend trims and normalizes the email, hashes the password with `bcryptjs`, and returns a JWT and safe user fields (never the password hash). Login verifies the supplied password and returns a JWT with a one-hour expiry. The frontend stores the bearer token in tab-scoped `sessionStorage`, uses it for protected API requests, and clears it when the API returns HTTP 401. Protected frontend routes redirect unauthenticated users to the login page.

`sessionStorage` is accessible to JavaScript running in the same origin; it is not an HttpOnly cookie. The current backend authentication API uses bearer tokens.

## API reference

All paths below are mounted by `server/app.js`. Unless otherwise noted, project and task routes require a valid bearer JWT. JSON responses are wrapped in a `success` field.

### Health

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/v1/health` | Health check; returns HTTP 200 with `{ success, status, message }`. |

### Authentication

| Method | Path | Request body | Success response |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/register` | `{ "name": "...", "email": "...", "password": "..." }` | HTTP 201: `{ success, message, user, token }` |
| `POST` | `/api/v1/auth/login` | `{ "email": "...", "password": "..." }` | HTTP 200: `{ success, message, user, token }` |
| `GET` | `/api/v1/auth/me` | — | Protected; HTTP 200: `{ success, user }` |

Registration reports missing required fields with HTTP 400 and duplicate emails with HTTP 409. Invalid login credentials and missing/invalid/expired bearer tokens return HTTP 401.

### Projects

All project paths are under `/api/v1/projects` and require authentication. The owner is taken from the verified token, not from request input.

| Method | Path | Request body | Success response |
| --- | --- | --- | --- |
| `POST` | `/api/v1/projects` | `{ "name": "...", "description": "...", "status": "Active", "startDate": "...", "dueDate": "..." }` (optional fields may be omitted) | HTTP 201: `{ success, message, project }` |
| `GET` | `/api/v1/projects` | — | HTTP 200: `{ success, projects }` for the current user |
| `GET` | `/api/v1/projects/:id` | — | HTTP 200: `{ success, project }` |
| `PUT` | `/api/v1/projects/:id` | Any supported project fields to update | HTTP 200: `{ success, message, project }` |
| `DELETE` | `/api/v1/projects/:id` | — | HTTP 200: `{ success, message }` |

Project statuses are `Active`, `Completed`, and `On Hold`. Invalid IDs/fields return HTTP 400; missing or non-owned projects return HTTP 404.

### Tasks

All task paths are under `/api/v1/tasks` and require authentication. The owner is assigned from the verified token.

| Method | Path | Request body / query | Success response |
| --- | --- | --- | --- |
| `POST` | `/api/v1/tasks` | `{ "title": "...", "project": "<project-id>", "description": "...", "status": "Pending", "priority": "Medium", "dueDate": "..." }` (optional fields may be omitted) | HTTP 201: `{ success, message, task }` |
| `GET` | `/api/v1/tasks` | Optional query parameters: `search`, `status`, `priority`, `project` | HTTP 200: `{ success, tasks }` |
| `GET` | `/api/v1/tasks/:id` | — | HTTP 200: `{ success, task }` |
| `PUT` | `/api/v1/tasks/:id` | Any supported task fields to update | HTTP 200: `{ success, message, task }` |
| `DELETE` | `/api/v1/tasks/:id` | — | HTTP 200: `{ success, message }` |

Task statuses are `Pending`, `In Progress`, and `Completed`; priorities are `Low`, `Medium`, and `High`. Search matches titles case-insensitively. Filters can be combined, for example:

```text
GET /api/v1/tasks?search=release&status=In%20Progress&priority=High&project=<project-id>
```

Task creation and project reassignment require a project owned by the authenticated user. Invalid IDs and fields return HTTP 400. Missing resources, including resources belonging to another user, return HTTP 404.

## Prerequisites

- Node.js and npm versions compatible with the installed Vite and backend dependencies.
- A MongoDB database (MongoDB Atlas or another MongoDB deployment) reachable by the backend.
- A modern browser.

## Environment setup

Create local environment files from the committed examples. Do not commit `.env` files.

### Backend: `server/.env`

```dotenv
PORT=5000
MONGO_URI=<your-mongodb-connection-string>
CORS_ORIGIN=http://localhost:5173
NODE_ENV=development
JWT_SECRET=<your-long-random-secret>
```

Generate and store your own strong JWT secret. Replace the MongoDB placeholder with your own connection string; never paste credentials into source control or public logs. The backend loads `.env` when started from the `server` directory.

### Frontend: `client/.env`

```dotenv
VITE_API_URL=http://localhost:5000/api/v1
```

`VITE_API_URL` is a public frontend configuration value, not a place for secrets. Update the backend `CORS_ORIGIN` if the frontend is served from a different origin.

## Install and run

Install dependencies separately in each package directory:

```sh
cd server
npm ci
```

Create `server/.env` as described above, then start the backend from `server/`:

```sh
npm run dev
```

The backend also provides `npm start` for the `node server.js` start script.

In a second terminal:

```sh
cd client
npm ci
```

Create `client/.env` if you need to override the default API URL, then start the Vite development server:

```sh
npm run dev
```

Use the local URL printed by Vite. The API server must be running and connected to MongoDB for authenticated application workflows.

## Testing and verification

From `server/`, run the backend suite:

```sh
npm test
```

This runs the Node built-in test runner (`node --test`). The latest verified run contains **44 passing tests and 0 failures**, covering authentication (including the backend eight-character password minimum), project CRUD/ownership and task cleanup on project deletion, and task CRUD/validation/ownership/search/filter behavior.

The API integration tests use fake/in-memory persistence. They verify controller and ownership behavior but do **not** prove writes to MongoDB Atlas or exercise real MongoDB transactions.

From `client/`, the package scripts provide:

```sh
npm run lint
npm run build
```

Latest verification: `npm run lint` completed successfully, and `npm run build` completed successfully with Vite transforming 106 modules. Browser-based end-to-end testing and manual responsive-layout testing were **not** performed.

## Application Screenshots

### Projects

![DevTrack projects page showing the user's projects](docs/screenshots/projects.webp)

### My Tasks board

![DevTrack Kanban board with task search and status columns](docs/screenshots/my-tasks-board.webp)

### Edit task modal

![DevTrack edit task modal with task fields](docs/screenshots/edit-task-modal.webp)

### Project details

![DevTrack project details page with its associated tasks](docs/screenshots/project-details.webp)

## Code0 AI Development Activities

Code0 supported implementation across the five project phases. The verification and outcomes below reflect the checks actually run; they do not imply unperformed browser testing.

### Phase 1: Backend setup and MongoDB Atlas integration

- **Code0 helped implement:** Express backend foundation, health route, JSON not-found handling, CommonJS module wiring, and MongoDB connection setup.
- **Independently verified:** The backend startup connected to MongoDB Atlas; `GET /api/v1/health` returned HTTP 200 JSON; an unknown route returned a JSON 404. Backend `require()` paths and exports were checked.
- **Outcome:** Backend foundation and Atlas connection were verified.

![Code0 Phase 1: Backend setup and MongoDB Atlas integration](docs/code0-activities/phase-1-backend-atlas.png)

### Phase 2: User authentication API

- **Code0 helped implement:** Mongoose User model, registration/login/current-user endpoints, bcrypt password hashing, JWT bearer middleware, and isolated authentication tests.
- **Independently verified:** `npm test` passed 10 tests at the authentication phase, covering registration/login, password hashing and response safety, and missing, invalid, expired, and valid-token requests.
- **Outcome:** Authentication endpoints and token checks passed using fake persistence; tests did not write users to Atlas.

![Code0 Phase 2: User authentication API](docs/code0-activities/phase-2-authentication.png)

### Phase 3: Project management API

- **Code0 helped implement:** Project model, protected owner-scoped CRUD endpoints, and in-memory project tests.
- **Independently verified:** The full backend `npm test` suite passed 20 tests at the project phase, including project CRUD and cross-user access checks.
- **Outcome:** Project API behavior passed the isolated HTTP tests.

![Code0 Phase 3: Project management API](docs/code0-activities/phase-3-projects.png)

### Phase 4: Task management API

- **Code0 helped implement:** Task model and CRUD endpoints, owner and project ownership checks, task title search, filters, and isolated tests.
- **Independently verified at that phase:** The then-current backend suite passed 42 tests with 0 failures, including task ownership, search, individual filters, and combined filters. See Testing and verification for the latest results.
- **Outcome:** Authentication, project, and task tests passed with fake persistence and no Atlas connection from the test suite.

![Code0 Phase 4: Task management API](docs/code0-activities/phase-4-tasks.png)

### Phase 5: React frontend implementation

- **Code0 helped implement:** React login and registration screens, protected navigation, dashboard, project pages, Kanban task board, Axios API services, and responsive styling.
- **Independently verified at that phase:** Frontend lint and production build passed. The then-current backend suite passed 42 tests with 0 failures; see Testing and verification for the latest results.
- **Outcome:** Frontend lint/build and backend regression checks passed. Manual browser workflow testing was not completed.

![Code0 Phase 5: React frontend implementation](docs/code0-activities/phase-5-frontend.png)

Code0-assisted changes were reviewed and checked with the listed commands; AI assistance does not replace independent review or runtime testing.

## Limitations and future improvements

- Frontend browser workflows and responsive layouts have not had manual end-to-end verification.
- JWTs are kept in `sessionStorage`; an HttpOnly cookie-based session would reduce token exposure to same-origin JavaScript but would require backend changes.
- There is no configured frontend automated test runner; current frontend verification consists of linting and production builds.
- Project deletion removes tasks belonging to the authenticated owner using a MongoDB transaction. Transactions require a replica set, so a standalone local MongoDB server cannot support this deletion operation; use MongoDB Atlas or a local replica-set configuration. The fake-persistence tests do not verify transaction behavior against a real MongoDB deployment.
- The frontend depends on the backend being available and correctly configured for CORS and MongoDB access.
- Future improvements could add frontend component/end-to-end tests and pagination for larger collections.
