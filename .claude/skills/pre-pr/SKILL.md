---
name: pre-pr
description: Check that a change still follows this project's structure and requirements. Use before opening a pull request, before pushing a finished feature, or when asked whether the code still follows the architecture.
---

# Before a pull request

Report only. Do not change code unless the user asks.

## 1. Run the check

```bash
pnpm check
```

If it fails, stop. Report what failed and where. Never bypass it with `--no-verify`, a disabled rule or a looser configuration.

## 2. Read the change

```bash
git diff "$(git merge-base HEAD $(git for-each-ref --format='%(refname)' refs/heads/main refs/remotes/origin/main))"
git status --short
```

Read `Docs/Architecture.md` and the parts of `Docs/PRD.md` that the change touches.

## 3. Review what the check cannot see

Answer each question from the code, with `file:line`.

1. **Place.** Is each piece of logic in the module that owns it? Does a module write only to its own tables? Does the web app calculate a price or stock that should come from the API?
2. **Permission.** Does every new admin operation check the right role in the API, not only hide a button? Is anything under `/api/public/` that should not be public? Do sales users receive the wholesale price or profit in any response?
3. **Stock.** Is every stock change a new entry, in the same transaction as the order, with rows locked in a fixed order?
4. **Money.** Are amounts whole numbers in the smallest unit? Is the sale price saved in the order? Does each sale entry point to its stock batch (FIFO) instead of copying the cost?
5. **Deleting.** Is it a soft delete, and do the queries leave deleted rows out? Can the main user restore it?
6. **Rules loosened.** Was a rule disabled, a check removed or a test weakened? Is the reason written and convincing?
7. **Simplicity.** Is there a field, screen, option, layer or dependency that nothing in the PRD needs?
8. **Tests.** Would a test fail if the new behavior broke?

## 4. Report

- Problems first, worst first: `file:line`, what goes wrong, and the rule it breaks.
- Then anything where the change and the documents disagree. Say which one looks out of date.
- If there are none, say so in one line. Do not invent remarks.
