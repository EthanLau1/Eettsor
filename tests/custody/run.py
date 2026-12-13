"""Run a disposable n8n workflow and two isolated Node services. No wallet or mainnet."""

import asyncio
import json
import secrets
import subprocess as sp
import sys
import tempfile
from contextlib import ExitStack
from pathlib import Path

from bittensor import http_auth
from bittensor.sp_core import CRYPTO_SR25519

ROOT = Path(__file__).resolve().parents[2]
NODE_ONLY = "--node-only" in sys.argv
IMAGE = (
    "ghcr.io/openhands/agent-server:1.66.0-python" if NODE_ONLY else "n8nio/n8n:2.50.9"
)
PREFIX = "gx-" + secrets.token_hex(5)


def docker(*cmd, data=None):
    result = sp.run(
        ["docker", *cmd],
        check=False,
        input=data,
        capture_output=True,
        text=True,
        timeout=100,
    )
    if result.returncode:
        # Never log workflow inputs or raw execution data.
        raise RuntimeError(f"{cmd[0]} failed: {result.stderr[:300]}")
    return result.stdout.strip()


def control(proc, **cmd):
    proc.stdin.write(json.dumps(cmd) + "\n")
    proc.stdin.flush()
    return json.loads(proc.stdout.readline())


def workflow():
    tool = {
        "method": "POST",
        "url": "http://gateway:8080/api/gateway",
        "authentication": "genericCredentialType",
        "genericAuthType": "httpHeaderAuth",
        "sendBody": True,
        "specifyBody": "json",
        "jsonBody": json.dumps({"order": "from-n8n", "units": 1}),
        "options": {},
    }
    return {
        "id": "GammaExitTest001",
        "name": "Gamma Exit local verification",
        "active": False,
        "settings": {"executionOrder": "v1"},
        "nodes": [
            {
                "id": "start",
                "name": "Start",
                "type": "n8n-nodes-base.manualTrigger",
                "typeVersion": 1,
                "position": [0, 0],
                "parameters": {},
            },
            {
                "id": "pay",
                "name": "Request",
                "type": "n8n-nodes-base.httpRequest",
                "typeVersion": 4.2,
                "position": [260, 0],
                "parameters": tool,
                "credentials": {
                    "httpHeaderAuth": {"id": "GammaExitKey0001", "name": "Sandbox"}
                },
            },
        ],
        "connections": {
            "Start": {"main": [[{"node": "Request", "type": "main", "index": 0}]]}
        },
    }


def lab(stack):
    folder = Path(stack.enter_context(tempfile.TemporaryDirectory())).resolve()
    bundle = folder / "server.mjs"
    sp.run(
        [
            ROOT / "node_modules/.bin/esbuild",
            ROOT / "tests/custody/gateway.mjs",
            "--bundle",
            "--platform=node",
            "--format=esm",
            f"--outfile={bundle}",
        ],
        check=True,
    )
    folder.chmod(0o755)
    front, back = PREFIX + "-tools", PREFIX + "-billing"
    for net in [front, back]:
        docker("network", "create", "--internal", net)
        stack.callback(docker, "network", "rm", net)

    def service(role, net, alias):
        name = PREFIX + "-" + role
        proc = sp.Popen(
            [
                "docker",
                "run",
                "--rm",
                "-i",
                "--name",
                name,
                "--network",
                net,
                "--network-alias",
                alias,
                "--cap-drop=ALL",
                "--read-only",
                "-v",
                f"{folder}:/lab:ro",
                "--entrypoint",
                "node",
                IMAGE,
                "/lab/server.mjs",
                role,
            ],
            stdin=sp.PIPE,
            stdout=sp.PIPE,
            text=True,
        )
        stack.callback(proc.wait, 15)
        stack.callback(docker, "rm", "-f", name)
        address = json.loads(proc.stdout.readline())["address"]
        return proc, address

    provider, receiver = service("provider", back, "vendor")
    gateway, signer = service("gateway", front, "gateway")
    docker("network", "connect", back, PREFIX + "-gateway")
    if "--local-chain" in sys.argv:
        from chain import migrate

        def sign(raw):
            return bytes.fromhex(control(gateway, localFunding=raw.hex())["signature"])

        receiver = asyncio.run(migrate(signer, sign))
    control(gateway, receiver=receiver)
    control(provider, signer=signer, receiver=receiver)
    a = control(gateway, action="create", name="A", units=2)
    actor = a["agents"][0]["id"]
    worker = PREFIX + "-n8n"
    docker(
        "run",
        "-d",
        "--rm",
        "--name",
        worker,
        "--network",
        front,
        "--cap-drop=ALL",
        "--tmpfs",
        "/home/node/.n8n:uid=1000,gid=1000,mode=0700",
        "--tmpfs",
        "/tmp:mode=1777",
        "-e",
        "N8N_DIAGNOSTICS_ENABLED=false",
        "-e",
        "N8N_VERSION_NOTIFICATIONS_ENABLED=false",
        "-e",
        "N8N_TEMPLATES_ENABLED=false",
        "--entrypoint",
        "node",
        IMAGE,
        "-e",
        "setInterval(()=>{},60000)",
    )
    stack.callback(docker, "rm", "-f", worker)

    def js(script, data=None):
        return docker("exec", "-i", worker, "node", "-e", script, data=data)

    def n8n(*args):
        return docker("exec", worker, "n8n", *args)

    if not NODE_ONLY:
        print("n8n", n8n("--version"), flush=True)
        creds = {
            "id": "GammaExitKey0001",
            "name": "Sandbox",
            "type": "httpHeaderAuth",
            "data": {"name": "X-Agent-Key", "value": a["secret"]},
        }
        for kind, item in [("credentials", creds), ("workflow", workflow())]:
            file = "/tmp/" + kind + ".json"
            js(
                "require('fs').writeFileSync('"
                + file
                + "',require('fs').readFileSync(0),{mode:384})",
                json.dumps([item]),
            )
            n8n("import:" + kind, "--input=" + file)
            js("require('fs').unlinkSync('" + file + "')")

        def execute(expect):
            result = n8n("execute", "--id=GammaExitTest001", "--rawOutput")
            if '"' + expect + '"' not in result:
                raise RuntimeError("unexpected n8n result for " + expect)
            print("n8n", expect, flush=True)

    else:

        def execute(expect):
            assert attempt("from-n8n") == expect
            print("Node HTTP", expect, flush=True)

    def attempt(order):
        script = """const data=JSON.parse(require('fs').readFileSync(0,'utf8'))
        fetch('http://gateway:8080/api/gateway',{method:'POST',headers:{'content-type':'application/json','X-Agent-Key':data.secret},
          body:JSON.stringify({order:data.order,units:1})}).then(r=>r.json()).then(r=>console.log(r.decision))"""
        return js(script, json.dumps({"secret": a["secret"], "order": order}))

    # Verify the agent cannot directly reach the service even by private IP.
    ip = docker(
        "inspect",
        "--format",
        "{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}",
        PREFIX + "-provider",
    )
    probe = """fetch('http://%s:8080%s',{signal:AbortSignal.timeout(1800)})
      .then(r=>console.log(r.status)).catch(e=>console.log(e.cause?.code || e.name))"""
    assert js(probe % ("gateway", "/api/workspace")) == "404"
    denied = js(probe % (ip, "/v1/chat/completions"))
    assert denied in ["TimeoutError", "ENETUNREACH", "EHOSTUNREACH", "ECONNREFUSED"], (
        denied
    )
    print("direct network", denied, "admin 404", flush=True)
    execute("ALLOW")
    receipt = control(provider)
    assert receipt["charged"] == 1
    packet = receipt["last"]
    caller = http_auth.verify(
        packet["headers"],
        packet["body"].encode(),
        method="POST",
        path="/v1/chat/completions",
        self_hotkey_ss58=receiver,
        expected_crypto_type=CRYPTO_SR25519,
        max_age=45,
        nonce_store=http_auth.InMemoryNonceStore(),
    )
    assert caller.hotkey_ss58 == signer
    print("independent Bittensor SDK signature OK", flush=True)
    execute("REPLAY")
    assert control(provider)["charged"] == 1
    assert control(gateway, action="revoke", agent=actor)["agents"][0]["revoked"]
    execute("DENY_REVOKED")
    assert attempt("new-after-revoke") == "DENY_REVOKED"
    print("fresh order also denied", flush=True)
    assert control(provider)["charged"] == 1
    second = control(gateway, action="create", name="B", units=1)["agents"][1]
    handoff = control(gateway, action="transfer", agent=second["id"], order="from-n8n")
    assert (
        handoff["orders"][0]["origin"] == actor
        and handoff["orders"][0]["handler"] == second["id"]
    )
    evidence = control(gateway, action="receipt", agent=second["id"], order="from-n8n", charged=control(provider)["charged"])
    final = control(gateway, action="settled", agent=second["id"], order="from-n8n", receipt=evidence["orders"][0]["receipt"]["id"])
    assert final["orders"][0]["status"] == "settled" and final["agents"][1]["left"] == 1
    print("old order reconciled once, new agent budget unchanged", flush=True)


if __name__ == "__main__":
    if not __debug__:
        raise RuntimeError("Assertions required")
    with ExitStack() as cleanup:
        lab(cleanup)
