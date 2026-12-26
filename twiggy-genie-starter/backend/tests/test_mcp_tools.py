import asyncio

import httpx
from mcp import ClientSession
from mcp.client.streamable_http import streamable_http_client

from app.auth import hash_token
from app import mcp_server
from app.mcp_server import mcp
from app.models import User, UserToken
from conftest import TestSessionLocal


def test_streamable_http_mcp_auth_and_all_tools(monkeypatch):
    # Exercise the real SDK protocol while keeping all test writes in memory.
    monkeypatch.setattr(mcp_server, "SessionLocal", TestSessionLocal)
    token = "isolated-mcp-test-token"
    db = TestSessionLocal()
    user = User(diet="veg", allergens=[], city="Bengaluru", budget=500)
    db.add(user)
    db.flush()
    db.add(UserToken(user_id=user.id, token_hash=hash_token(token)))
    db.commit()
    user_id = user.id
    db.close()
    headers = {"Authorization": f"Bearer {token}"}

    async def exercise():
        mcp_app = mcp.streamable_http_app()
        async with mcp.session_manager.run():
            transport = httpx.ASGITransport(app=mcp_app)
            async with httpx.AsyncClient(transport=transport, base_url="http://127.0.0.1:8001", headers=headers) as http:
                async with streamable_http_client("http://127.0.0.1:8001/mcp", http_client=http) as (read, write, _):
                    async with ClientSession(read, write) as session:
                        await session.initialize()
                        listed = await session.list_tools()
                        expected = {"search_restaurants", "get_menu", "add_to_cart", "view_cart", "preview_order", "place_order", "track_order", "cancel_order", "update_cart_item", "remove_cart_item"}
                        assert expected.issubset({tool.name for tool in listed.tools})
                        search = await session.call_tool("search_restaurants", {"city": "Bengaluru"})
                        assert not search.isError
                        menu = await session.call_tool("get_menu", {"restaurant_id": "R001"})
                        assert not menu.isError
                        unsafe = await session.call_tool("add_to_cart", {"dish_id": "D0002", "quantity": 1})
                        assert unsafe.structuredContent["status_code"] == 403
                        added = await session.call_tool("add_to_cart", {"dish_id": "D0001", "quantity": 1})
                        assert not added.isError
                        updated = await session.call_tool("update_cart_item", {"dish_id": "D0001", "quantity": 2})
                        assert not updated.isError
                        removed = await session.call_tool("remove_cart_item", {"dish_id": "D0001"})
                        assert not removed.isError
                        added = await session.call_tool("add_to_cart", {"dish_id": "D0001", "quantity": 1})
                        assert not added.isError
                        cart = await session.call_tool("view_cart", {})
                        assert not cart.isError
                        preview = await session.call_tool("preview_order", {"delivery_address": "12 MG Road, Bengaluru"})
                        assert not preview.isError
                        confirmation_id = preview.structuredContent["confirmation_id"]
                        placed = await session.call_tool("place_order", {"confirmation_id": confirmation_id})
                        assert not placed.isError
                        order_id = placed.structuredContent["order_id"]
                        tracked = await session.call_tool("track_order", {"order_id": order_id})
                        assert not tracked.isError
                        cancelled = await session.call_tool("cancel_order", {"order_id": order_id})
                        assert not cancelled.isError
            async with httpx.AsyncClient(transport=transport, base_url="http://127.0.0.1:8001") as anonymous:
                response = await anonymous.post("/mcp", json={"jsonrpc":"2.0", "id":1, "method":"initialize", "params":{"protocolVersion":"2025-03-26", "capabilities":{}, "clientInfo":{"name":"test","version":"1"}}})
                assert response.status_code == 401

    asyncio.run(exercise())
    db = TestSessionLocal()
    user = db.get(User, user_id)
    if user is not None:
        db.delete(user)
        db.commit()
    db.close()

