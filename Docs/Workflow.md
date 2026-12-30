# Workflow

How a feature is built, reviewed and merged. What to build is in [`Features.md`](./Features.md).

## Who does what

| Role | Session name | Does | Does not |
| --- | --- | --- | --- |
| Owner | | Decides what the product does, tries it at the milestones, reviews the code | |
| Manager | | Answers questions from the documents, asks the owner the rest | Review or write feature code |
| Tech lead | `Tech Lead` | Runs the features in order, answers technical questions, checks the final code, merges | Write feature code |
| Feature | `F07 Stock` | Builds one feature, tests it, runs its review loop, fixes findings | Touch another feature or change an agreed decision |
| Reviewer | `F07 Review` | Reviews one finished feature with fresh eyes and reports | Change code |

Session names start with the feature number in two digits. One feature has one session, one worktree and one branch, `feature/f07-stock`.

A branch name starts with the kind of work:

- `feature/`: a feature from the plan.
- `bug/`: a mistake found in merged code.
- `hotfix/`: an urgent fix for a shop that is already running.
- `docs/`, `chore/`: documents only, or tools and dependencies.

## The path of a feature

1. **Brief.** The tech lead starts the feature session with its section of `Features.md` and anything learned from earlier features.
2. **Plan.** A session that waits for its turn reads the documents and sends the tech lead a short plan. It writes no code. When its turn comes, it reads what was merged since, corrects the plan if needed, then builds.
3. **Build.** The feature session writes the code and its tests, commits on its branch, and tries the screens in the browser: phone and laptop, Arabic and English, both roles. It then takes the pictures for the pull request, as below.
4. **Review loop.** It asks a new subagent with no memory of the work to review the change as a senior engineer. The subagent gets the diff, the feature section and the documents, not the author's reasoning. Real Critical and High findings are fixed, then another new subagent reviews. The loop ends when a round finds none, and after three rounds at most. What is left after three goes to the tech lead.
5. **Separate review.** For features 0, 2, 7, 11, 12, 13, 14 and 17, the tech lead starts the reviewer session after the feature session says it is done. The reviewer reports. The feature session fixes.
6. **Tech lead check.** The tech lead reads the whole diff against the quality bar below, merges `main` into the branch, runs `pnpm check` and the `pre-pr` skill, and tries the screens.
7. **Merge.** The feature sets its own status in `Features.md` to merged. When the tech lead accepts the branch, it goes to `main` through a pull request, which the owner merges. The tech lead then updates the local `main` and runs `pnpm check` again there. One merge at a time.

Nothing is pushed anywhere without the owner's approval. The owner tries the product after features 8, 13 and 17.

## Severity

| Level | Meaning | Action |
| --- | --- | --- |
| Critical | Wrong money or stock, lost data, a security or permission hole | Fix now |
| High | A main path does not work, an agreed rule is broken, or code that will clearly be hard to change later | Fix now |
| Medium | A real problem with a small effect, or a rare case | Write it in the report. Fix it only if the fix is small and safe |
| Low | Taste and small improvements | Leave it |

If it is unclear whether a finding is Medium or High, or whether to fix it, ask the tech lead. A finding needs a concrete case: these inputs lead to this wrong result. Do not add layers, options or defensive code to satisfy a review.

## Quality bar

The owner reads this code personally. `pnpm check` is the floor, not the goal.

- **Easy to read.** A person who knows TypeScript understands a file from top to bottom without help. Names say what things are in the shop's words.
- **Small and direct.** The simplest code that does the job. No helper, layer, option or type that has one user and no reason.
- **One way to do a thing.** Follow the pattern already in the code. If the pattern is wrong, raise it with the tech lead instead of adding a second one.
- **In its place.** Logic in the module that owns it, money and stock calculated by the API only, screens without business rules.
- **Honest errors.** Expected failures have an error code. Nothing is swallowed.
- **Tests that prove behavior.** They test what the feature promises through the public door, and fail if that breaks. No tests that repeat the code.
- **No comments** unless the code cannot be understood without them.
- **Nothing left behind.** No unused code, temporary files, TODOs or debugging output.
- **Clean history.** Small commits, each with one purpose and a message that says why. Messages, comments, branch names and code never mention tools or assistants, and carry no co-author or "generated with" lines.

## Questions

1. Look in the documents first.
2. A feature or reviewer session asks the tech lead.
3. The tech lead asks the manager when the answer is not in the documents or changes one of them.
4. The manager asks the owner when it changes what a customer or staff member sees, or concerns money.

Work that does not depend on the answer continues. An answer that changes a decision is written into the document it belongs to, in the same branch.

## Working at the same time

- Two features run together only if the table in `Features.md` allows it. Feature 18 may run as a third, because its files are mostly its own.
- Each worktree has its own database and ports, prepared by one command from feature 0.
- If two branches add a migration, the second deletes its own file and generates it again after the first is merged, because Drizzle silently skips an older file. Hand-written SQL goes in its own migration.
- Real keys are placed in `.env` by the owner. They are never sent in a message or stored in the repository.

## The pictures in a pull request

Every pull request shows what changed on the screens, so the owner sees it before merging.

- The feature session takes the pictures from the production build, with the sample data only, and hands them over with the text of the pull request. The feature is not done without them.
- When an existing screen changed, the pictures show it before and after, side by side.
- A GIF replaces the pictures when several steps matter.
- If nothing visible changed, the text says so in one line.
- The pictures are never committed to the branch of the feature or to `main`. The manager publishes them and links them in the text.

## The pictures in the README

They are in `Docs/images/`, taken from the running system with an invented shop and the drawings of `Design/assets/images`. When a screen in them changes, take its picture again: 390 × 780 for a phone, and 768 × 720 for the admin without the menu at the top, at a scale of 1.5, with rounded corners and a thin grey border, saved as WebP. The main picture is the store at 1024 × 700 with a phone in front. The QR codes and phone numbers in them must lead to nobody. Never use a real shop, its products or its customers.
