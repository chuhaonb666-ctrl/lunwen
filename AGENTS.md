# Repository Instructions

These instructions apply to the whole repository.

## Before changing code

Read these files in order:

1. `docs/STATUS.md`
2. `docs/PRD.md`
3. `docs/ARCHITECTURE.md`
4. `docs/DECISIONS.md`

Do not rely on memory or an earlier chat alone. The files in this repository are the source of truth for scope, state, and architecture decisions.

## Project facts

- This is an undergraduate graduation project about contract-driven interface testing and visual scenario orchestration.
- The only implemented application is under `frontend/`.
- The frontend currently uses local mock data. Do not describe mock AI, mock execution, or mock reports as real backend capabilities.
- The intended backend stack is FastAPI, Pydantic, SQLAlchemy, httpx, and SQLite.
- A real AI integration is optional until the deterministic rule-based path and full test-execution loop work end to end.

## Engineering rules

- Keep the end-to-end MVP loop working: OpenAPI import -> interfaces and cases -> generated suggestions -> human review -> visual orchestration -> execution -> report.
- Preserve contract traceability. Interfaces, cases, nodes, executions, and reports should retain their schema or contract references where applicable.
- Prefer deterministic, testable behavior. AI output must be schema-validated and require human review before it becomes executable.
- Do not add multi-user permissions, distributed workers, packet capture proxies, billing, or other deferred features unless the scope is explicitly changed in `docs/DECISIONS.md`.
- Do not commit secrets, private keys, `.env` files, generated databases, dependencies, build output, or browser-test artifacts.
- Do not overwrite or delete unrelated user changes.
- Keep changes scoped. Update documentation when behavior, architecture, or project status changes.

## Verification

Frontend verification:

```powershell
cd frontend
npm install
npm run build
npm run dev -- --host 127.0.0.1
node scripts\smoke.mjs
```

Run the smoke script only while the development server is running on `127.0.0.1:5173`. After verification, update `docs/STATUS.md` with the date, commands, and observed result.
