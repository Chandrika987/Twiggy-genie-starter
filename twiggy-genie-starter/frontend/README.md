# Twiggy Genie frontend

Next.js App Router client for the existing Twiggy Commerce API.

## Run

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

Open http://localhost:3000. The FastAPI server must already be running on `BACKEND_ORIGIN` (default `http://127.0.0.1:8000`). Same-origin `/api` and `/health` requests are rewritten to FastAPI. Set `NEXT_PUBLIC_API_BASE_URL` only if the browser should call FastAPI directly.

Genie conversations also need the MCP server (`python -m app.mcp_server`) and `LLM_API_KEY` on the backend. Commerce pages work without those.
