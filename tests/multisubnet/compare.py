"""Run both implementations on the same SDK-derived identities and scenarios."""

import os
import socket
import subprocess
import sys
from pathlib import Path

from contracts import ROOT, contracts
from gamma_client import Client
from self_built import Built


def scenario(api, pins, signers):
    checks = 0

    def check(actual, expected):
        nonlocal checks
        if actual != expected:
            raise AssertionError((actual, expected))
        checks += 1

    signed = []

    def reserve(agent, pin, ref, units):
        decision = api.act("reserve", agent, pin, ref, units)
        if decision == "ALLOW":
            signers[pin["netuid"]]()
            signed.append((pin["netuid"], ref))
        return decision

    a = api.create("first", len(pins) * 2)
    b = api.create("second", 1)
    for p in pins:
        check(reserve(a, p, "same", 2), "ALLOW")
        check(reserve(a, p, "same", 2), "REPLAY")
        check(reserve(a, p, "same", 1), "DENY_DUPLICATE")
        check(reserve(b, p, "same", 1), "DENY_DUPLICATE")
        check(api.act("transfer", b, p, "same"), "REVOKE_FIRST")
        check(
            reserve(a, dict(p, serviceHotkey="unknown"), "same", 2),
            "INVALID_SERVICE",
        )
    check(api.credits(a), 0)
    check(reserve(a, pins[0], "extra", 1), "DENY_LIMIT")
    api.revoke(a)
    receipts = {}
    for p in pins:
        n = p["netuid"]
        check(api.status(p, "same"), ("owner", "pending"))
        check(reserve(a, p, "fresh", 1), "DENY_REVOKED")
        check(api.act("transfer", b, p, "same"), "OK")
        check(api.status(p, "same"), (b, "pending"))
        check(api.act("settled", b, p, "same"), "RECEIPT_REQUIRED")
        check(api.act("receipt", b, p, "same", charged=3), "INVALID_RECEIPT")
        receipts[n] = api.act("receipt", b, p, "same", charged=0 if n == 51 else 2)
        check(api.act("receipt", b, p, "same", charged=2), "INVALID_RECEIPT")
    check(len(set(receipts.values())), len(pins))
    for p in pins:
        n = p["netuid"]
        action = "released" if n == 51 else "settled"
        for other, r in receipts.items():
            if n != other:
                check(api.act(action, b, p, "same", receipt=r), "RECEIPT_REQUIRED")
        check(api.act(action, b, p, "same", receipt=receipts[n]), "OK")
        check(api.status(p, "same"), (b, action))
        check(api.act(action, b, p, "same", receipt=receipts[n]), "NOT_PENDING")
    check(api.credits(a), 2 if 51 in receipts else 0)
    check(api.credits(b), 1)
    check(signed, [(p["netuid"], "same") for p in pins])
    print(
        type(api).__name__,
        len(pins),
        "services",
        checks,
        "checks passed, signed",
        signed,
    )


def lines(name):
    return sum(
        bool(line.strip()) and not line.lstrip().startswith("#")
        for line in Path(__file__).with_name(name + ".py").read_text().splitlines()
    )


if __name__ == "__main__":
    if not __debug__:
        raise RuntimeError("Run without -O")
    prepared = contracts(sys.argv[1] if len(sys.argv) > 1 else None)
    pins = [pin for pin, _ in prepared]
    signers = {pin["netuid"]: sign for pin, sign in prepared}
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    node = subprocess.Popen(
        ["node", "server.js"],
        cwd=ROOT,
        env={**os.environ, "GE_DB": ":memory:", "GE_ENGINE": "edge", "PORT": str(port)},
        stdout=subprocess.PIPE,
        text=True,
    )
    try:
        base = f"http://127.0.0.1:{port}"
        if base not in node.stdout.readline():
            raise RuntimeError("local server failed")
        for size in range(1, len(pins) + 1):
            sample = pins[:size]
            scenario(Built(sample), sample, signers)
            scenario(Client(base + "/api/"), sample, signers)
        for name in ["contracts", "self_built", "gamma_client"]:
            print(name, lines(name), "nonblank source lines")
    finally:
        node.terminate()
        node.wait(timeout=5)
