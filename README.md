# Scout

Scout is a benchmark of Rango's token coverage and routing as a B2C Customer experiences it.

## Setup

Use Node 24, then run `corepack enable` and `yarn install`.

| Command          | What it does                                          |
| ---------------- | ----------------------------------------------------- |
| `yarn dev`       | Starts the dev server at <http://localhost:3000>.     |
| `yarn build`     | Builds the production app.                            |
| `yarn lint`      | Runs ESLint.                                          |
| `yarn typecheck` | Generates Next's route types and runs `tsc --noEmit`. |
| `yarn test`      | Runs the vitest suite once.                           |
| `yarn format`    | Formats every file with Prettier.                     |

## Deploys

GitHub Actions runs the Vercel CLI: pull requests get preview deploys and `main` deploys to production.
It needs the GitHub secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` and `DATABASE_URL`.
