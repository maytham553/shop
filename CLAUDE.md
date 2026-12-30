# Shop

A simple system for running one small shop, with a public product page. Simplicity comes first.

- `Docs/PRD.md`: what the system does. `Docs/Architecture.md`: the code rules. Read them before changing code, and update them when a decision changes.
- `Docs/Features.md`: the features and their order. `Docs/Workflow.md`: how one is built, reviewed and merged, and the quality bar.
- `Docs/Development.md`: how to run the code, the commands, and publishing a version.
- Write every Markdown file in simple English.
- `pnpm check` must pass. It also runs before every push. Fix the cause: do not disable a rule or use `--no-verify`.
- Run the `pre-pr` skill before opening a pull request.
- `Design/` holds the approved screens.
- All interface text goes in `packages/locales`.
- After changing a `schema.ts`, run `pnpm --filter @shop/api db:generate --name <what-changed>`.
- Write no comments unless the code cannot be understood without them.
