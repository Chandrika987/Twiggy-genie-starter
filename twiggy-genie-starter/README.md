# Twiggy Genie — starter foundation

This repository contains the first milestone: dataset import, relational models, and the evaluation-token authentication contract.

For Vercel, Render, and PostgreSQL settings, see [DEPLOYMENT.md](DEPLOYMENT.md). The guide also documents current production launch blockers; deployment configuration alone does not make the evaluation-token flow suitable for public users.

## Included dataset

The original files are preserved under `data/`:
- `restaurants.json` / `.csv`
- `dishes.json` / `.csv`
- `intents.json`
- Dataset `README.md`

Keep source IDs unchanged: restaurant IDs `R001`–`R120` and dish IDs `D0001`–`D3000`.

## Stack

- FastAPI + SQLAlchemy 2
- PostgreSQL (recommended for deployment); SQLite is the local default
- Opaque bearer tokens; only SHA-256 token hashes are stored

## Run locally

From the repository root:

```bash
cd backend
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

In another terminal, still from `backend/`, seed the catalogue:

```bash
python -m scripts.seed
```

API docs: http://127.0.0.1:8000/docs

## Automated evaluation token

```bash
curl -X POST http://127.0.0.1:8000/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```

Response:

```json
{"token":"<opaque-token>"}
```

Use it as `Authorization: Bearer <opaque-token>`. Every request creates a fresh user. `GET /api/me` is provided to verify authentication and the stored profile.

Supported diet values: `veg`, `jain`, `eggetarian`, `nonveg`.
Supported cities: `Bengaluru`, `Mumbai`, `Delhi`, `Hyderabad`, `Chennai`, `Pune`.

## Database configuration

Copy `backend/.env.example` to `backend/.env`. Local development uses SQLite. For PostgreSQL, set `DATABASE_URL` to a Render/Supabase PostgreSQL URL; the application selects psycopg 3 for standard `postgresql://` URLs. Keep credentials out of Git.

## Commerce API and MCP

The REST API supports restaurant search, diet/allergen-filtered menus, per-user carts, order previews, explicit order placement, tracking, cancellation, and simulated status progression. Preview confirmations expire after 10 minutes and bind the user, delivery address, and cart fingerprint. Orders above ₹2,000 need `confirm_high_value: true` after the preview has been shown to the user.

The MCP server uses the official Python MCP SDK and Streamable HTTP at `http://127.0.0.1:8001/mcp`. Start it separately from the REST API, from `backend/`:

```powershell
python -m app.mcp_server
```

The MCP server validates the same opaque bearer tokens issued by `POST /api/eval/token`. It exposes the eight commerce tools `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, and `cancel_order`, plus `update_cart_item` and `remove_cart_item` for agent cart edits.

## Genie conversational agent

The provider adapter uses OpenAI-compatible Chat Completions and calls the authenticated MCP server for all commerce actions. Configure these values in `backend/.env` (see `.env.example`):

| Variable | Purpose | Default |
| --- | --- | --- |
| `LLM_PROVIDER` | Provider adapter; currently `openai_compatible` | `openai_compatible` |
| `LLM_BASE_URL` | Chat Completions API base URL | `https://api.openai.com/v1` |
| `LLM_API_KEY` | Secret API credential; keep it out of source control | unset |
| `LLM_MODEL` | Provider model name | `gpt-4o-mini` |
| `TWIGGY_MCP_URL` | Authenticated MCP Streamable HTTP URL | `http://127.0.0.1:8001/mcp` |

Start the REST API and MCP server in separate terminals, then create a conversation with `POST /api/agent/conversations` and send turns to `POST /api/agent/conversations/{conversation_id}/messages` with `{"message":"..."}` and the user's bearer token. Conversation history and pending confirmation state are persisted and user-bound. The response includes the assistant reply, MCP tool calls, and an authoritative `preview` object for the frontend to render.

The agent asks for explicit confirmation after a preview. Orders over ₹2,000 require a second confirmation turn. The server blocks model-requested `place_order` calls and only invokes placement through the confirmation gate. Diet and allergen enforcement remains in the shared MCP/REST business logic; an agent-side budget guard checks cart changes against the user's budget including the delivery fee. Restaurant and dish output is tagged as untrusted model context, and the system prompt forbids following instructions embedded in catalogue data.

`GET /api/agent/status` reports whether the API key is configured without returning it. When `LLM_API_KEY` is unset, message requests return HTTP 503 with a configuration explanation; the REST and MCP APIs remain usable. The current preview has a preparation-time estimate only. It does not claim a delivery ETA because no routing/geocoding provider is configured.

## Migration, dataset, and evaluation

Startup applies the additive confirmation-address migration automatically. PostgreSQL startup uses an advisory lock and an idempotent additive `ALTER TABLE`. To apply it explicitly, validate the dataset, and run the API baseline evaluation:

```powershell
cd backend
python -m scripts.migrate
python -m scripts.verify_dataset
python -m scripts.evaluate
```

The evaluation report is written to `backend/evaluation-report.json`. Its 25 scenarios exercise user creation, city restaurant discovery, and diet/allergen-filtered menus. It is an API baseline, not an LLM-agent evaluation; model success and cost are not measured by this script.

## Frontend checkout integration

1. Request an eval token and keep it in the frontend's authenticated session; send it as `Authorization: Bearer <token>` on every user-specific request.
2. Search restaurants, load the selected menu, and call `POST /api/cart/add` with dish ID and quantity. Cart endpoints enforce diet, allergen, city, and single-restaurant rules.
3. Render `GET /api/cart`. For checkout, ask for the delivery address and call `POST /api/orders/preview`.
4. Show the returned itemized amounts, delivery fee, address, and confirmation expiry to the user. Only after an explicit approval, call `POST /api/orders/place` with the confirmation ID. For totals over ₹2,000, obtain a second explicit approval and set `confirm_high_value` to `true`.
5. Use `GET /api/orders/{id}/track` for status. Cancellation is available through `POST /api/orders/{id}/cancel` while the order is `PLACED` or `CONFIRMED`.

For the frontend, render `preview` directly from the agent response and obtain a user action before sending a confirmation message. Keep the conversation ID bound to the authenticated user. A natural-language response from the model is not itself order authorization; the backend confirmation gate controls placement.
