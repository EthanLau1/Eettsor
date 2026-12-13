"""Python integration against the unmodified local Gamma Exit HTTP API."""

import json
from http.cookiejar import CookieJar
from urllib.error import HTTPError
from urllib.request import HTTPCookieProcessor, ProxyHandler, Request, build_opener


class Client:
    def __init__(self, base):
        self.base = base
        self.owner = build_opener(ProxyHandler({}), HTTPCookieProcessor(CookieJar()))
        self.tool = build_opener(ProxyHandler({}))
        self.keys = {}
        self.send()

    def send(self, body=None, key=None):
        headers = {"Content-Type": "application/json"}
        if key:
            headers["X-Agent-Key"] = key
        req = Request(
            self.base + ("gateway" if key else "workspace"),
            json.dumps(body).encode() if body else None,
            headers,
        )
        try:
            with (self.tool if key else self.owner).open(req, timeout=5) as res:
                return json.load(res)
        except HTTPError as e:
            with e:
                return json.load(e)

    def create(self, name, units):
        data = self.send({"action": "create", "name": name, "units": units})
        a = data["agents"][-1]["id"]
        self.keys[a] = data["secret"]
        return a

    def revoke(self, a):
        assert "error" not in self.send({"action": "revoke", "agent": a})

    def credits(self, a):
        return next(x["left"] for x in self.send()["agents"] if x["id"] == a)

    def order(self, pin, ref):
        return next(
            o
            for o in self.send()["orders"]
            if o["order"] == ref and all(o[k] == v for k, v in pin.items())
        )

    def act(self, action, a, pin, ref, units=None, charged=None, receipt=None):
        body = dict(pin, order=ref)
        if action == "reserve":
            data = self.send(dict(body, units=units), self.keys[a])
            return data.get("decision", data.get("error"))
        data = self.send(
            dict(body, action=action, agent=a, charged=charged, receipt=receipt)
        )
        if "error" in data:
            return data["error"]
        if action == "receipt":
            return self.order(pin, ref)["receipt"]["id"]
        return "OK"

    def status(self, pin, ref):
        o = self.order(pin, ref)
        return o["handler"], o["status"]
