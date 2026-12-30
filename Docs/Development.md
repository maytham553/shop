# Development

How to run and change the code. The commands of the first run are in [`README.md`](../README.md), under "Try it on your computer".

## Running it

`pnpm worktree:prepare` writes `.env` with free ports and starts a PostgreSQL container for this folder alone, so several git worktrees can run together. Running it again changes nothing. It keeps the other lines of `.env`, so a copied `.env` is safe once this command has run.

`.env.example` explains the settings. A line that is new there is not added to an old `.env`: copy it by hand, or delete `.env` and run the command again.

If another program takes one of the ports, delete the `COMPOSE_PROJECT_NAME` line from `.env` and run the command again. It chooses new ports and keeps the data.

`pnpm dev` prints the address of the store and of a test sign-in, where you choose a user without Google. Run `pnpm seed` first to have the users. The admin is at `/admin/` under the same address, and `/dev/` shows every piece of the interface.

`pnpm seed` also adds a shop, four products in their categories, a hidden product, two services, an order in every state and a few expenses. To see the first setup, delete the shop, then sign in as the owner, `owner@example.com`:

```sh
docker compose -f compose.dev.yaml exec postgres sh -c 'psql -U shop $POSTGRES_DB -c "delete from shop_settings"'
```

Before deleting the folder or a worktree, run this inside it to delete its database. The first command makes sure that `.env` belongs to this folder:

```sh
pnpm worktree:prepare
docker compose -f compose.dev.yaml down --volumes
```

## Commands

- `pnpm check`: every check. It runs before each push and on each PR, and Docker must be running.
- `pnpm seed`: adds sample data. Running it again changes nothing.
- `pnpm fix`: fixes formatting and whatever can be fixed automatically.
- `docker build -t shop .`: builds the image on your own machine.

## Easy mistakes

- Copying `.env` from another folder without running `pnpm worktree:prepare` after it. The two folders then share one database.
- Signing in on two folders in one browser. All addresses on `localhost` share cookies, so signing in on one signs you out of the other.
- Changing a `schema.ts` without a new migration, or changing a migration that is already merged. The command is `pnpm --filter @shop/api db:generate --name <what-changed>`.
- Writing text in the code. It goes in `packages/locales`, in every language.
- Importing a file that holds a zod schema into the store's browser code. It adds about 25 kB for every customer, and no check notices it.

## Adding a language

Copy `packages/locales/en.json` to a file named after the language code, such as `fr.json`, translate the texts, and change `name` and `dir`. Keep the names in braces, such as `{n}`, as they are. Nothing else is needed.

## Publishing a version

The version tag `v1.2.0` on GitHub builds and publishes the image `1.2.0`, which is also `latest`. Shops get it with their next update. Tag only a number higher than every earlier one, because the last tag becomes `latest`.

If `deploy/compose.yaml` changed, say so in the notes of its release on GitHub, because an update does not bring it to a shop.

In a fork, make the package public once after the first version, in its settings on GitHub, because a new package is private and no shop can download it. `deploy/compose.yaml` names the image of this repository, and `Docs/Setup.md` downloads its files from here, so change both in the fork too.
