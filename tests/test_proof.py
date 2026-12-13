"""Offline checks for the fixed request proof and its limits."""
from hashlib import sha256
import unittest
from unittest.mock import patch

from bittensor import http_auth
from bittensor.sp_core import CRYPTO_SR25519, Keypair

from app import proof


class ProofTests(unittest.TestCase):
    def test_fixed_routes_and_output_allowlist(self):
        rows = [
            ("create", "POST", "/v1/chat/completions", "local"),
            ("lookup", "GET", "/v1/receipts/lookup?protocol=chat_completions", "local"),
            ("receipt", "GET", "/v1/requests/sim-1/receipt", "none"),
            ("balance", "GET", "/v1/gamma/balance", "none"),
        ]
        with patch("socket.socket.connect", side_effect=AssertionError("offline only")):
            for action, method, path, binding in rows:
                with self.subTest(action=action):
                    result = proof.attest(action, "sim-1")
                    self.assertEqual(set(result), {
                        "engine", "verified", "digest", "body_digest", "method", "path", "bound_key",
                    })
                    self.assertIs(result["verified"], True)
                    self.assertEqual((result["method"], result["path"], result["bound_key"]),
                                     (method, path, binding))
                    self.assertRegex(result["digest"], r"^[0-9a-f]{64}$")
                    if method == "GET":
                        self.assertEqual(result["body_digest"], sha256(b"").hexdigest())

    def test_digest_matches_wire_format(self):
        nonce = 1_800_000_000_000_000_000
        sender = Keypair.create_from_uri("//Dave", CRYPTO_SR25519).ss58_address
        receiver = Keypair.create_from_uri("//Bob", CRYPTO_SR25519).ss58_address
        body = b'{"model":"yugos","messages":[{"role":"user","content":"offline"}]}'
        payload = "\n".join([
            "btauth/1", "sr25519", "POST", "/v1/chat/completions",
            sha256(body).hexdigest(), str(nonce), sender, receiver,
        ]).encode()
        with patch("time.time_ns", return_value=nonce), \
                patch.object(proof, "_NONCES", http_auth.InMemoryNonceStore()):
            result = proof.attest("create", "job-1")
            self.assertEqual(result["digest"], sha256(payload).hexdigest())
            self.assertEqual(result["body_digest"], sha256(body).hexdigest())
            with self.assertRaises(http_auth.ReplayedRequest):
                proof.attest("create", "job-1")

    def test_rejects_arbitrary_inputs_before_signing(self):
        with patch.object(http_auth, "sign") as sign:
            for bad in ("", "../x", "a/b", "x?y", "1\n", "X", "a" * 129, None):
                with self.subTest(ref=bad), self.assertRaises(ValueError):
                    proof.attest("receipt", bad)
            with self.assertRaises(ValueError):
                proof.attest("transfer", "job-1")
            sign.assert_not_called()

    def test_signed_body_is_checked(self):
        verify = http_auth.verify

        def changed(headers, body, **kwargs):
            return verify(headers, body + b" ", **kwargs)

        with patch.object(http_auth, "verify", side_effect=changed):
            with self.assertRaises(http_auth.BadSignature):
                proof.attest("create", "job-1")

    def test_first_delivery_and_unsigned_header(self):
        self.assertEqual(proof.probe(), {
            "late_valid": True, "copy_valid": True, "header_not_signed": True,
        })


if __name__ == "__main__":
    unittest.main()
