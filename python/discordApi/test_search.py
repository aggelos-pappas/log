import json

import pytest

import discordApi.engine as engine


class SearchClient:
    header = {}
    my_id = "1"

    def __init__(self, body, status=200):
        self.answer = (json.dumps(body).encode(), status)
        self.urls = []

    def request(self, _method, url, _body, _header):
        self.urls.append(url)
        return self.answer


HIT = {"id": "31", "channel_id": "21", "timestamp": "2026-10-26T01:00:00Z", "content": "invoice is paid", "author": {"id": "7", "username": "linus_k"}}


@pytest.mark.parametrize("where, path, named", [({"chat": "21"}, "/api/v9/channels/21/messages/search?content=paid%20invoice", {"chatId": "21"}), ({"server": "9"}, "/api/v9/guilds/9/messages/search?content=paid%20invoice", {"serverId": "9"})])
def test_search_asks_the_chat_or_the_server(monkeypatch, where, path, named):
    client = SearchClient({"total_results": 1, "messages": [[HIT]]})
    monkeypatch.setattr(engine, "open_client", lambda _token: (client, None))
    answer = engine.search_of("t", {**where, "query": "paid invoice"})
    assert client.urls == [path]
    assert answer["ok"] and named.items() <= answer.items()
    assert [m["text"] for m in answer["messages"]] == ["invoice is paid"]


def test_a_chat_the_account_left_is_only_that_chat(monkeypatch):
    client = SearchClient({"message": "Missing Access", "code": 50001}, 403)
    monkeypatch.setattr(engine, "open_client", lambda _token: (client, None))
    assert engine.search_of("t", {"chat": "21", "query": "x"})["code"] == "chatClosed"
    assert engine.search_of("t", {"server": "9", "query": "x"})["code"] == "platformError"
