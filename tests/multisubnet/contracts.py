"""Read-only public documents, then SDK processing exclusively on loopback."""

import asyncio
import hashlib
import json
import subprocess
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import urlopen

import bittensor as bt
from bittensor.sp_core import CRYPTO_SR25519, Keypair

ROOT = Path(__file__).resolve().parents[2]
PINS = json.loads(
    subprocess.check_output(
        [
            "node",
            "--input-type=module",
            "-e",
            "import {services} from './app/services.js';console.log(JSON.stringify(services))",
        ],
        cwd=ROOT,
    )
)
URLS = {
    34: (
        "https://api.yugos.ai/services.json",
        "https://api.yugos.ai/v1/gamma/openapi.json",
    ),
    64: (
        "https://api.chutes.ai/gamma/services.json",
        "https://api.chutes.ai/gamma/openapi.json",
    ),
    51: ("https://lium.io/api/gamma/service.json", "https://lium.io/api/openapi.json"),
}


def read(url, cache, name):
    if cache:
        raw = (Path(cache) / name).read_bytes()
    else:
        with urlopen(url, timeout=15) as response:
            raw = response.read(4000000)
    print(name, hashlib.sha256(raw).hexdigest()[:16])
    return json.loads(raw)


async def replay(pin, cache):
    n = pin["netuid"]
    service_url, spec_url = URLS[n]
    doc = read(service_url, cache, f"service{n}.json")
    spec = read(spec_url, cache, f"spec{n}.json")
    assert {"netuid": n, "hotkey": pin["serviceHotkey"]} in doc["publishers"]
    assert any(s.get("spec", s["endpoint"]) == spec_url for s in doc["services"])
    assert any(
        p["type"] == "gamma" and p["signature"] == "btauth/1" for p in doc["payments"]
    )

    class Local(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_GET(self):
            data = json.dumps(
                {"/services": local_doc, "/spec": spec}[self.path]
            ).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

    with ThreadingHTTPServer(("127.0.0.1", 0), Local) as server:
        origin = f"http://127.0.0.1:{server.server_port}"
        local_doc = {
            "version": 1,
            "name": doc["name"],
            "publishers": doc["publishers"],
            "services": [{"type": "openapi", "endpoint": origin + "/spec"}],
            "payments": [
                {
                    "type": "gamma",
                    "signature": "btauth/1",
                    "balance": origin + "/balance",
                }
            ],
        }
        for item in [spec, *spec["paths"].values()]:
            for entry in item.get("servers", []):
                entry["url"] = origin + urlsplit(entry["url"]).path
        thread = threading.Thread(
            target=server.serve_forever, args=(0.05,), daemon=True
        )
        thread.start()
        try:
            s = await bt.services.load_url(
                origin + "/services", netuid=n, hotkey_ss58=pin["serviceHotkey"]
            )
            op = s.operation("rentBySpec" if n == 51 else "createChatCompletion")
            body = (
                {
                    "pod_name": "offline",
                    "user_public_key": "offline",
                    "gpu_type": "H100",
                }
                if n == 51
                else {
                    "model": "yugos" if n == 34 else "google/gemma-4-31B-turbo-TEE",
                    "messages": [{"role": "user", "content": "offline"}],
                }
            )
            method, url, target, _, data = op.prepare(body=body)
            print(n, op.id, op.auth, method, target)
            assert (
                method == "POST"
                and url.startswith(origin + "/")
                and op.auth in ("hotkey", "optional")
            )
            assert target == (
                "/api/executors/rent-by-spec" if n == 51 else "/v1/chat/completions"
            )

            def sign_offline():
                # Never send the prepared request, even to localhost. No provider credential.
                signer = Keypair.create_from_uri("//Dave", CRYPTO_SR25519)
                headers = bt.http_auth.sign(
                    signer,
                    method=method,
                    path=target,
                    body=data,
                    receiver_ss58=s.hotkey,
                )
                caller = bt.http_auth.verify(
                    headers,
                    data,
                    method=method,
                    path=target,
                    self_hotkey_ss58=s.hotkey,
                    expected_crypto_type=CRYPTO_SR25519,
                    nonce_store=bt.http_auth.InMemoryNonceStore(),
                )
                assert caller.hotkey_ss58 == signer.ss58_address

            return {
                "netuid": n,
                "serviceHotkey": s.hotkey,
                "provider": pin["provider"],
            }, sign_offline
        finally:
            server.shutdown()
            thread.join()


def contracts(cache=None):
    return [asyncio.run(replay(p, cache)) for p in PINS]
