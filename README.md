# Mahalli (محلي)

A simple system for running one shop, with a product page for customers. It is not an e-commerce platform.

Status: the foundation is ready. No feature is built yet.

## Running it for development

You need Node.js 22.18 or later, pnpm and Docker.

```sh
pnpm install
cp .env.example .env
docker compose -f compose.dev.yaml up -d
pnpm dev
```

The store is at `http://localhost:5173` and the admin at `http://localhost:5173/admin/`.

## Commands

- `pnpm check`: every check. It runs before each push and on each PR, and Docker must be running.
- `pnpm fix`: fixes formatting and whatever can be fixed automatically.

## Adding a language

Copy `packages/locales/en.json` to a file named after the language code, such as `fr.json`, translate the texts, and change `name` and `dir`. Nothing else is needed.

## Files

- [`Docs/PRD.md`](./Docs/PRD.md): what the system does.
- [`Docs/Architecture.md`](./Docs/Architecture.md): the code rules and their sources.
- [`Docs/Features.md`](./Docs/Features.md): the features and their order.
- [`Docs/Workflow.md`](./Docs/Workflow.md): how a feature is built, reviewed and merged.
- [`Design/`](./Design/): the designs.
