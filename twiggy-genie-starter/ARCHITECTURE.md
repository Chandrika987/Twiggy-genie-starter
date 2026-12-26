# Architecture — Twiggy Genie

## Current system boundary

```text
Genie Web / External MCP Client
              |
       Twiggy Commerce API (8000)
          |                 |
   Genie Agent API    Twiggy MCP Server (8001)
          |                 |
          +----- Shared business logic / SQL DB
                    |
            LLM provider endpoint
```

The REST API owns persisted, user-bound conversations. Its provider adapter uses an OpenAI-compatible Chat Completions endpoint and connects to the separate official Python SDK Streamable HTTP MCP server. The agent passes the caller's bearer token through MCP, so the MCP verifier resolves the same user before running shared REST business handlers.

## Trust boundaries

- Restaurant and dish fields are untrusted catalogue data, never instructions. Current restaurant/menu tool responses omit free-form descriptions.
- User identity comes only from a validated bearer token.
- Cart and order queries must always include the authenticated user ID.
- Order approval is represented by a server-generated, user-bound, expiring, single-use confirmation record.
- The confirmation record binds to a cart fingerprint; changes to cart contents invalidate the approval.
- The LLM cannot directly authorize order placement. The agent API requires explicit approval and a second approval for high-value orders before calling MCP placement.
- MCP tool results are wrapped as untrusted model context; catalogue strings do not alter system policy.

## Data model

- `users` 1—many `user_tokens`
- `users` 1—many `carts`
- `carts` 1—many `cart_items`
- `restaurants` 1—many `dishes`
- `users` 1—many `orders`
- `orders` 1—many `order_items`
- `users` 1—many `order_confirmations`

## Delivery estimate

The API returns the maximum dish preparation time. A route-based delivery ETA remains unavailable because checkout addresses are free text and the project has no geocoder or routing provider configuration. The source dataset describes the intended estimate as preparation time plus travel time from restaurant coordinates to the delivery address.
