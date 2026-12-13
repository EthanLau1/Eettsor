"""Cross-check the JS request bytes and sr25519 signatures with the real SDK."""
from hashlib import sha256
from importlib.metadata import version
import json
from pathlib import Path
import subprocess
import unittest

from bittensor import http_auth
from bittensor.sp_core import CRYPTO_SR25519, Keypair

ROOT = Path(__file__).resolve().parents[1]
# Signatures exist only in the private pipe to this test. Append the driver to
# the same module in memory so production needs no signature-exporting API.
DRIVER = """
const output = [];
for (const action of ["create", "lookup", "receipt", "balance"]) {
  const ref = action === "receipt" ? "sim-1" : "job-1";
  const wire = signedRequest(action, ref);
  output.push({headers: wire.headers, body: Array.from(wire.body),
               method: wire.method, path: wire.path, digest: wire.digest,
               summary: await attest(action, ref)});
}
console.log(JSON.stringify({output, limits: await probe()}));
"""


def public_fixture_address(role):
    seed = sha256(f"Gamma Exit offline fixture/{role}".encode()).digest()
    return Keypair.create_from_seed(seed, CRYPTO_SR25519).ss58_address


class Interop(unittest.TestCase):
    def test_js_to_python(self):
        self.assertEqual(version("bittensor"), "11.3.11")
        source = (ROOT / "app" / "edge-proof.js").read_text(encoding="utf-8")
        process = subprocess.run(
            ["node", "--input-type=module", "-"], input=source + "\n" + DRIVER,
            cwd=ROOT, text=True, stdout=subprocess.PIPE, check=True, timeout=30,
        )
        result = json.loads(process.stdout)
        self.assertEqual(result["limits"], {
            "late_valid": True, "copy_valid": True, "header_not_signed": True,
        })
        sender = public_fixture_address("account")
        receiver = public_fixture_address("receiver")
        store = http_auth.InMemoryNonceStore()
        chat = b'{"model":"yugos","messages":[{"role":"user","content":"offline"}]}'
        routes = [
            ("POST", "/v1/chat/completions", chat, True),
            ("GET", "/v1/receipts/lookup?protocol=chat_completions", b"", True),
            ("GET", "/v1/requests/sim-1/receipt", b"", False),
            ("GET", "/v1/gamma/balance", b"", False),
        ]
        for wire, (method, path, body, keyed) in zip(result["output"], routes, strict=True):
            with self.subTest(path=path):
                headers = wire["headers"]
                self.assertEqual(set(headers), {
                    http_auth.HEADER_HOTKEY, http_auth.HEADER_RECEIVER,
                    http_auth.HEADER_SIGNATURE, http_auth.HEADER_VERSION,
                    http_auth.HEADER_NONCE,
                } | ({"idempotency-key"} if keyed else set()))
                self.assertEqual(headers.get("idempotency-key"), "job-1" if keyed else None)
                self.assertEqual(headers[http_auth.HEADER_VERSION], "1")
                self.assertEqual((wire["method"], wire["path"], bytes(wire["body"])),
                                 (method, path, body))
                caller = http_auth.verify(
                    headers, body, method=method, path=path, self_hotkey_ss58=receiver,
                    expected_crypto_type=CRYPTO_SR25519, nonce_store=store,
                )
                self.assertEqual(caller.hotkey_ss58, sender)
                payload = http_auth.build_payload(
                    scheme="sr25519", method=method, path=path, body=body,
                    nonce_ns=caller.nonce_ns, sender_ss58=sender, receiver_ss58=receiver,
                )
                self.assertEqual(wire["digest"], sha256(payload).hexdigest())
                summary = wire["summary"]
                self.assertEqual(set(summary), {
                    "engine", "verified", "method", "path", "bound_key", "digest", "body_digest",
                })
                self.assertIs(summary["verified"], True)
                self.assertEqual((summary["method"], summary["path"]), (method, path))
                self.assertEqual(summary["body_digest"], sha256(body).hexdigest())
                self.assertEqual(summary["bound_key"], "local" if keyed else "none")


if __name__ == "__main__":
    unittest.main()
