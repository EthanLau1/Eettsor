"""Offline btauth/1 request checks for four fixed Yugos-style operations.

The public development identities below have no authority. No wallet, network
transport or provider response is involved. The caller enforces delegation.
"""
from hashlib import sha256
from importlib.metadata import version
import re
import time

from bittensor import http_auth
from bittensor.sp_core import CRYPTO_SR25519, Keypair

_SDK = version("bittensor")
if _SDK != "11.3.11":
    raise RuntimeError("The offline proof requires bittensor==11.3.11")

_ACCOUNT = Keypair.create_from_uri("//Dave", CRYPTO_SR25519)
_RECEIVER = Keypair.create_from_uri("//Bob", CRYPTO_SR25519).ss58_address
_NONCES = http_auth.InMemoryNonceStore()
_CHAT = b'{"model":"yugos","messages":[{"role":"user","content":"offline"}]}'


def _request(action: str, ref: str) -> tuple[str, str, bytes, dict[str, str]]:
    if not isinstance(ref, str) or not re.fullmatch(r"[a-z0-9-]{1,128}", ref):
        raise ValueError("Invalid reference")
    if action == "create":
        return "POST", "/v1/chat/completions", _CHAT, {"idempotency-key": ref}
    if action == "lookup":
        return "GET", "/v1/receipts/lookup?protocol=chat_completions", b"", {"idempotency-key": ref}
    if action == "receipt":
        return "GET", f"/v1/requests/{ref}/receipt", b"", {}
    if action == "balance":
        return "GET", "/v1/gamma/balance", b"", {}
    raise ValueError("Unsupported operation")


def attest(action: str, ref: str) -> dict:
    """Verify the request locally. The idempotency header is local metadata."""
    method, path, body, extra = _request(action, ref)
    nonce = time.time_ns()
    auth = http_auth.sign(
        _ACCOUNT, method=method, path=path, body=body,
        receiver_ss58=_RECEIVER, nonce_ns=nonce,
    )
    caller = http_auth.verify(
        auth | extra, body, method=method, path=path,
        self_hotkey_ss58=_RECEIVER, expected_crypto_type=CRYPTO_SR25519,
        nonce_store=_NONCES,
    )
    if caller.hotkey_ss58 != _ACCOUNT.ss58_address or caller.nonce_ns != nonce:
        raise RuntimeError("Unexpected signer or nonce")
    payload = http_auth.build_payload(
        scheme="sr25519", method=method, path=path, body=body,
        nonce_ns=nonce, sender_ss58=caller.hotkey_ss58, receiver_ss58=_RECEIVER,
    )
    return {
        "engine": f"Bittensor {_SDK} / btauth/1 / sr25519",
        "verified": True,
        "digest": sha256(payload).hexdigest(),
        "body_digest": sha256(body).hexdigest(),
        "method": method,
        "path": path,
        "bound_key": "local" if extra else "none",
    }


def probe() -> dict:
    """Demonstrate limits of request authentication using isolated fake time."""
    method, path, body, extra = _request("create", "job-1")
    store = http_auth.InMemoryNonceStore()
    t = time.time_ns()
    second = 1_000_000_000

    def first_delivery(key, issued, arrival, *, change_header=False):
        headers = http_auth.sign(
            key, method=method, path=path, body=body,
            receiver_ss58=_RECEIVER, nonce_ns=issued,
        ) | extra
        if change_header:
            headers["idempotency-key"] = "job-2"
        caller = http_auth.verify(
            headers, body, method=method, path=path,
            self_hotkey_ss58=_RECEIVER, expected_crypto_type=CRYPTO_SR25519,
            nonce_store=store, now_ns=arrival,
        )
        return caller.hotkey_ss58 == _ACCOUNT.ss58_address

    # The simulated delegation ends at t + 0.5s. The verifier never sees it.
    late = first_delivery(_ACCOUNT, t, t + second)
    copy = Keypair.create_from_uri("//Dave", CRYPTO_SR25519)
    copied = first_delivery(copy, t + 2 * second, t + 2 * second + 1)
    # Use a fresh nonce: this isolates header coverage from replay detection.
    changed = first_delivery(_ACCOUNT, t + 3 * second, t + 3 * second + 1, change_header=True)
    return {"late_valid": late, "copy_valid": copied, "header_not_signed": changed}
