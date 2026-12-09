# Contributing

## Workflow

1. Branch from `main`: `feat/<short-name>`, `fix/<short-name>`, `docs/…`, `refactor/…`,
   `test/…`, `chore/…`, `ci/…`.
2. Make small, focused commits. Run `npm run check` before pushing.
3. Open a pull request into `main`. CI must pass (`check` and `pr-title`).
4. Pull requests are **squash-merged**, so the **PR title becomes the commit message on `main`**
   and must follow Conventional Commits.

`main` is protected: no direct pushes, no force pushes, and merging requires green CI.

## Commit messages and PR titles

[Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<optional scope>): <summary in imperative mood, lower case>
```

| Type       | Use for                                 | Appears in changelog |
| ---------- | --------------------------------------- | -------------------- |
| `feat`     | a new user-visible capability           | yes, Features        |
| `fix`      | a bug fix                               | yes, Bug Fixes       |
| `perf`     | a performance improvement               | yes, Performance     |
| `docs`     | documentation only                      | yes, Documentation   |
| `refactor` | code change with no behaviour change    | no                   |
| `test`     | adding or fixing tests                  | no                   |
| `build`    | build system, dependencies              | no                   |
| `ci`       | CI configuration                        | no                   |
| `chore`    | maintenance that fits none of the above | no                   |
| `style`    | formatting only                         | no                   |

Breaking changes: add `!` after the type (`feat!: …`) or a `BREAKING CHANGE:` footer.

Suggested scopes: `core`, `worker`, `editor`, `viz`, `algorithms`, `qasm`, `i18n`, `ui`, `deps`.

Local hooks (husky) run oxlint and Prettier on staged files and validate the commit message.

## Versioning and releases

The project follows [Semantic Versioning](https://semver.org/). Releases are automated with
[release-please](https://github.com/googleapis/release-please): it keeps a release pull request
open that bumps the version and updates `CHANGELOG.md` from the commit history on `main`. Merging
that pull request tags `vX.Y.Z` and publishes a GitHub Release. Until 1.0.0, a new feature bumps
the minor version and a fix bumps the patch version. A release is cut when a roadmap milestone is
complete.

## Code style

- TypeScript in strict mode; avoid `any` and non-null assertions in library code.
- The simulation engine (`src/core`) is framework-free: no React, DOM or browser APIs.
- Every gate and simulator behaviour is covered by unit tests with known expected results.
- Formatting is owned by Prettier, linting by oxlint; do not hand-format against them.
- User-facing text goes through i18n, never hard-coded in components.
