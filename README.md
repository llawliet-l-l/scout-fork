# Scout

Scout is a benchmark of Rango's token coverage and routing as a B2C Customer experiences it.

## Setup

Use Node 24. Run `corepack enable` and `yarn install`, copy `.env.example` to `.env.local` and fill it in, then run `yarn dev`.
Other commands are in `package.json`.

## Deploys

GitHub Actions deploys pull requests to preview and `main` to production.

## Storage

Parsed rows stay in Postgres; raw responses are not kept.
Private Vercel Blob holds only error logs: a failed Delivery saves its error under `errors/`.

## Pages and routes

| Page                        | What it shows                                                       |
| --------------------------- | ------------------------------------------------------------------- |
| `/`                         | Runs by Benchmark Category; coverage Runs expand into their Report. |
| `/details/coverage/[runId]` | A coverage Run's Stock Tokens, with filters and downloads.          |

| Route                                | What it does                                           |
| ------------------------------------ | ------------------------------------------------------ |
| `GET /api/runs`                      | Lists a Benchmark Category's Runs, one page at a time. |
| `GET /api/runs/[runId]/stock-tokens` | Returns a coverage Run's Stock Tokens.                 |
| `POST /api/queues/coverage-daily`    | Daily at 02:00 UTC: records a coverage Run.            |
