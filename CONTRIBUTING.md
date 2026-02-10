# Contributing

Thanks for contributing.

## Workflow

1. Fork and create a feature branch.
2. Keep changes focused and small.
3. Run checks before opening a PR:
   - `npm run verify`
   - `npm test`
4. Open a PR with:
   - Problem statement
   - Summary of changes
   - Test evidence

## Coding Guidelines

- Do not change DB schema or business logic unless explicitly scoped.
- Preserve security defaults in Electron (`contextIsolation`, `sandbox`, blocked navigation/popups).
- Prefer minimal, testable changes.

## Commit Style

Use clear commits, for example:

- `feat: add linux deb packaging config`
- `fix: prevent zoom overlay in fullscreen`
- `chore: add CI verify workflow`

## Reporting Bugs

Include:

- OS + version
- Node/npm version
- Steps to reproduce
- Expected vs actual behavior
- Logs/screenshots when relevant
