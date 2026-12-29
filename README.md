# Mahalli (محلي)

A simple system for running one shop, with a product page for customers. It is not an e-commerce platform.

Status: under construction. `Docs/Features.md` shows which features are ready.

## Running a shop

[`Docs/Setup.md`](./Docs/Setup.md) goes from an empty Ubuntu machine to the first sale. It uses the two files in `deploy/`.

The version tag `v1.2.0` on GitHub builds and publishes the image `1.2.0`, which is also `latest`. Shops get it with their next update. Tag only a number higher than every earlier one, because the last tag becomes `latest`. If `deploy/compose.yaml` changed, say so in the notes of its release on GitHub, because an update does not bring it to a shop. After the first one, make the package public once in its settings on GitHub, because a new package is private and no shop can download it. `docker build -t shop .` builds the image on your own machine.

## Running it for development

You need Node.js 26 or later, pnpm and Docker.

```sh
pnpm install
pnpm worktree:prepare
pnpm dev
```

`pnpm worktree:prepare` writes `.env` with free ports and starts a PostgreSQL container for this folder alone, so several git worktrees can run together. Running it again changes nothing. It keeps the other lines of `.env`, so a copied `.env` is safe once this command has run.

`.env.example` explains the settings. A line that is new there is not added to an old `.env`: copy it by hand, or delete `.env` and run the command again.

If another program takes one of the ports, delete the `COMPOSE_PROJECT_NAME` line from `.env` and run the command again. It chooses new ports and keeps the data.

`pnpm dev` prints the address of the store and of a test sign-in, where you choose a user without Google. Run `pnpm seed` first to have the users. The admin is at `/admin/` under the same address, and `/dev/` shows every piece of the interface.

`pnpm seed` also adds a shop, four products in their categories and an order in every state. To see the first setup, delete it, then sign in as the owner:

```sh
docker compose -f compose.dev.yaml exec postgres sh -c 'psql -U shop $POSTGRES_DB -c "delete from shop_settings"'
```

Before deleting a worktree, run this inside it to delete its database. The first command makes sure that `.env` belongs to this folder:

```sh
pnpm worktree:prepare
docker compose -f compose.dev.yaml down --volumes
```

## Commands

- `pnpm check`: every check. It runs before each push and on each PR, and Docker must be running.
- `pnpm seed`: adds sample data. Running it again changes nothing.
- `pnpm fix`: fixes formatting and whatever can be fixed automatically.

## Adding a language

Copy `packages/locales/en.json` to a file named after the language code, such as `fr.json`, translate the texts, and change `name` and `dir`. Keep the names in braces, such as `{n}`, as they are. Nothing else is needed.

## Files

- [`Docs/Setup.md`](./Docs/Setup.md): how a shop owner installs and updates it.
- [`Docs/PRD.md`](./Docs/PRD.md): what the system does.
- [`Docs/Architecture.md`](./Docs/Architecture.md): the code rules and their sources.
- [`Docs/Features.md`](./Docs/Features.md): the features and their order.
- [`Docs/Workflow.md`](./Docs/Workflow.md): how a feature is built, reviewed and merged.
- [`Design/`](./Design/): the designs.

## Licence

The code is under the [MIT licence](./LICENSE). The font, Readex Pro, has its own licence, OFL, whose text is beside the font files.
