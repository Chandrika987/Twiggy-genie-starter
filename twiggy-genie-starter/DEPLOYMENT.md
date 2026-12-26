# Production deployment preparation

This repository is prepared for a Vercel Next.js project, a Render FastAPI web service, a Render private MCP service, and a shared Render PostgreSQL database. No service was created and no database was changed as part of this preparation.

## Launch blocker: user authentication

The current `POST /api/eval/token` endpoint is an anonymous profile/token issuer. It has no identity verification, rate limit, or abuse protection. The returned opaque bearer token is persisted in browser `localStorage` and has no expiration. That is suitable for the evaluation/development contract, but it is not production user authentication.

Before opening the production site to users, choose an identity provider and implement verified login, account-bound token issuance, expiry/revocation, and a safe browser session flow. Do not expose the public eval-token issuer as signup. Until that is done, production deployment is **not launch-ready** even if the infrastructure deploys successfully.

## Render PostgreSQL

Create a Render PostgreSQL database in the same region as both backend services. Use the database's **Internal Database URL** for `DATABASE_URL` on the API and MCP services. Never paste the URL into source or Vercel. The app normalizes Render's `postgresql://` URL to the installed `postgresql+psycopg://` dialect, using psycopg 3 (`psycopg[binary]`). It also accepts explicit `postgresql+psycopg://` URLs.

The app uses `DATABASE_URL` from the environment; the SQLite default remains for local development. The existing `backend/twiggy.db` and its backup are not part of this deployment setup and must not be uploaded to Render.

## Render API web service

Create a **Web Service** from this repository with these settings:

| Setting | Value |
| --- | --- |
| Runtime | Python 3 |
| Root Directory | `backend` |
| Python Version | Pinned by `backend/.python-version` (`3.12`) |
| Build Command | `pip install -r requirements.txt` |
| Pre-Deploy Command | `python -m scripts.migrate && python -m scripts.seed && python -m scripts.verify_dataset` |
| Start Command | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
| Health Check Path | `/health` |
| Region | Same region as the PostgreSQL database and MCP service |

Render's pre-deploy command runs once per deployment, before the new instance starts. It requires a paid web-service instance. If the selected plan does not support pre-deploy commands, run the same command once from the service Shell after setting `DATABASE_URL` and before exposing the service. Do not put seeding in the recurring start command.

Set these service environment variables:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Render PostgreSQL **Internal Database URL** |
| `DB_POOL_SIZE` | `5` per process (adjust for the database connection limit and worker count) |
| `DB_MAX_OVERFLOW` | `5` per process |
| `DB_POOL_TIMEOUT` | `30` seconds |
| `CORS_ORIGINS` | Exact Vercel production origin, e.g. `https://twiggy-genie.vercel.app` (and a separate exact custom-domain origin if used) |
| `LLM_PROVIDER` | `openai_compatible` |
| `LLM_BASE_URL` | Provider Chat Completions base URL, default `https://api.openai.com/v1` |
| `LLM_MODEL` | Provider model name, default `gpt-4o-mini` |
| `LLM_API_KEY` | Provider secret, entered as a Render secret |
| `TWIGGY_MCP_URL` | MCP private URL, e.g. `http://twiggy-genie-mcp:10000/mcp` |

`PORT` is supplied by Render. The start command binds to `0.0.0.0` and uses that port. Keep the API service's `CORS_ORIGINS` to explicit origins; do not use `*` with credentialed CORS. If Vercel uses the same-origin rewrite described below, browser requests go through Vercel and the API CORS allowlist is not needed for those requests, but keep the exact production origin configured for any direct API callers.

## Render MCP private service

Genie requires the MCP server. Run it as a **separate Render Private Service** in the same region and workspace network as the API. This keeps the bearer-token commerce tools off the public internet. It must use the same PostgreSQL database as the API because it validates the same token hashes and reads/writes the same carts and orders.

| Setting | Value |
| --- | --- |
| Runtime | Python 3 |
| Root Directory | `backend` |
| Python Version | Pinned by `backend/.python-version` (`3.12`) |
| Build Command | `pip install -r requirements.txt` |
| Start Command | `python -m app.mcp_server` |
| Private service port | `10000` |

Set these MCP service environment variables:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Same Render PostgreSQL Internal Database URL as the API |
| `DB_POOL_SIZE` | `5` per process |
| `DB_MAX_OVERFLOW` | `5` per process |
| `DB_POOL_TIMEOUT` | `30` seconds |
| `MCP_HOST` | `0.0.0.0` |
| `MCP_PORT` | `10000` |
| `MCP_RESOURCE_SERVER_URL` | MCP service's Render internal address plus `/mcp` |
| `API_PUBLIC_URL` | Public API origin |

Use the exact internal service address shown by Render in `TWIGGY_MCP_URL` on the API service and `MCP_RESOURCE_SERVER_URL` on the MCP service. Both processes need the same database. Only the API service should run migrations and seed data. The MCP service does not need a public web URL or a separate database.

If the MCP service is made public instead, use its public HTTPS `/mcp` URL in `MCP_RESOURCE_SERVER_URL`, and configure `MCP_HOST=0.0.0.0` plus `MCP_PORT` from Render's `PORT`. Do not use the local `127.0.0.1:8001` values in production.

## Dataset seed and migration behavior

`python -m scripts.seed` validates the source row counts and upserts by the stable primary keys (`R001`–`R120`, `D0001`–`D3000`) with SQLAlchemy `merge`. Re-running it updates the same rows and does not create duplicate IDs or delete unrelated rows. `scripts.verify_dataset` checks 120 restaurants, 3,000 dishes, 25 dishes per restaurant, IDs, relationships, six cities, and food-safety metadata.

The startup migration is additive. On PostgreSQL it uses a transaction-scoped advisory lock and `ADD COLUMN IF NOT EXISTS` for the confirmation address change, so simultaneous Render workers do not race that migration. SQLite keeps its existing additive check/alter path. Fresh databases are created with SQLAlchemy metadata when the API starts; the pre-deploy seed creates the schema before traffic is switched.

The seed deliberately does not delete other rows. If `verify_dataset` reports extra or missing restaurant/dish rows, stop and inspect that production database before proceeding; do not “fix” the count by truncating production tables.

## Vercel frontend

Import the same repository as a Vercel project and set:

| Setting | Value |
| --- | --- |
| Framework Preset | Next.js |
| Root Directory | `frontend` |
| Install Command | `npm ci` |
| Build Command | `npm run build` |
| Output Directory | Leave the Next.js default; do not override |

For the recommended same-origin API proxy, set `BACKEND_ORIGIN` to the public Render API origin, such as `https://twiggy-genie-api.onrender.com`, for the Production environment. Leave `NEXT_PUBLIC_API_BASE_URL` unset (or empty). The existing Next config rewrites `/api/*` and `/health` to `BACKEND_ORIGIN`. This keeps API bearer tokens in browser requests to the Vercel origin and avoids direct-browser CORS dependency.

If the browser should call Render directly instead, set `NEXT_PUBLIC_API_BASE_URL` to the API origin with no trailing slash, for example `https://twiggy-genie-api.onrender.com`, and include the exact Vercel origin in Render's `CORS_ORIGINS`. `NEXT_PUBLIC_API_BASE_URL` is compiled into the browser bundle at build time, so changing it requires a new Vercel deployment. Never put `DATABASE_URL`, `LLM_API_KEY`, or any backend secret in a `NEXT_PUBLIC_*` variable.

Set the production domain in Vercel before copying its exact HTTPS origin to Render. For preview deployments, use a separate non-production API/database or explicitly allow only the preview origins you intend to use; do not allow a broad wildcard origin.

## Secrets and local files

Set `DATABASE_URL` and `LLM_API_KEY` only in Render's environment settings. `BACKEND_ORIGIN` and `NEXT_PUBLIC_API_BASE_URL` are URLs, not secrets; set them in the Vercel project environment. The root ignore file now ignores `.env`, `.env.*`, and nested environment files while retaining `.env.example`. Do not commit `.env.local`, `backend/.env`, database files, Render credentials, or provider keys.

## Current production risks and manual actions

1. **Required before launch:** replace the anonymous eval-token flow with real authentication as described above. This project currently has no production identity provider or account lifecycle.
2. Create the Render PostgreSQL database, API web service, and MCP private service; set the environment variables above, keep the services in one region, and run the pre-deploy migration/seed/verification command.
3. Set the Vercel Production `BACKEND_ORIGIN`, assign the Vercel/custom domain, then set Render `CORS_ORIGINS` to the exact origin if direct callers need it.
4. Enter the LLM provider key in Render and verify `/api/agent/status` reports `configured: true` without returning the key.
5. Set retention, backups, monitoring, and rate limits for the chosen production plans. The application does not currently implement request rate limits or expiring bearer tokens.

This guide does not claim production launch readiness until item 1 is addressed and the provider/database/service configuration is verified in the target accounts.

## Platform references

- [Render web services and port binding](https://render.com/docs/web-services)
- [Render deploy commands and pre-deploy behavior](https://render.com/docs/deploys)
- [Render private services](https://render.com/docs/private-services)
- [Render Postgres connections](https://render.com/docs/postgresql-creating-connecting)
- [Vercel build configuration and monorepo root directories](https://vercel.com/docs/builds/configure-a-build)
- [Vercel environment variables and `NEXT_PUBLIC_` build-time behavior](https://vercel.com/docs/environment-variables)
