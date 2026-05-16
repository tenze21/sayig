# Repository Guidelines

## Project Structure & Module Organization

This repository is split into two npm projects:

- `client/`: React + Vite frontend. Source lives in `client/src/`; static assets are in `client/public/` and `client/src/assets/`.
- `server/`: TypeScript Express API. Source lives in `server/src/`, organized by `controllers/`, `routes/`, `services/`, `middlewares/`, `config/`, and `database/`.
- `server/src/database/models/`: Sequelize models.
- `server/src/database/migrations/`: Sequelize migration files.
- `docs/`: project notes and workflow references, including PDF signature placement details.

There is currently no dedicated test directory.

## Build, Test, and Development Commands

Run commands from the relevant package directory.

Client:

- `npm run dev`: start the Vite development server.
- `npm run build`: build the production frontend.
- `npm run lint`: run ESLint.
- `npm run preview`: serve the built frontend locally.

Server:

- `npm run dev`: start the Express API with `tsx watch`.
- `npm run build`: compile TypeScript into `dist/`.
- `npm run start`: run the compiled server.
- `npm run db:migrate`: apply Sequelize migrations.
- `npm run db:migrate:status`: inspect migration state.

Use `server/docker-compose.yml` for the local Postgres service.

## Coding Style & Naming Conventions

Use TypeScript on the server and React JSX on the client. Keep server modules grouped by responsibility: route files should only wire endpoints, controllers should handle HTTP concerns, and services should hold business logic.

Use clear names such as `document.service.ts`, `auth.controller.ts`, and `signature-request.routes.ts`. Prefer camelCase for variables/functions and PascalCase for React components and Sequelize model classes. Keep code ASCII unless a file already requires otherwise.

## Testing Guidelines

No automated test framework is configured yet. For now, verify changes with:

- `npm run lint`
- `npm run build`
- targeted manual API checks with `curl` or the frontend

When tests are added, place client tests near components or in `client/src/__tests__/`, and server tests near service/controller boundaries.

## Commit & Pull Request Guidelines

Recent commits use short imperative summaries, for example `implement routes for document creation`. Keep commits focused and describe the user-visible change.

Pull requests should include a brief summary, verification steps, linked issues if any, and screenshots for frontend UI changes. Call out migrations, environment variable changes, or security-sensitive behavior.

## Security & Configuration Tips

Do not commit production secrets. Use `server/.env.example` as the template and keep local values in `.env.development`. Uploaded PDFs, encrypted private keys, and signature images are sensitive; avoid logging raw file contents, private keys, passwords, or JWTs.
