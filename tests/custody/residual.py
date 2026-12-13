"""Negative control: moving a deposit does not invalidate signatures over a paid service account."""

import json

from bittensor import MoveGamma, http_auth
from bittensor.sp_core import CRYPTO_SR25519, Keypair


def check():
    # Dev identities only. The two objects represent two copies of the same key.
    def dev(name):
        return Keypair.create_from_uri("//" + name, CRYPTO_SR25519)

    original, copy, fresh, service = map(dev, ["Dave", "Dave", "Charlie", "Bob"])
    sender, receiver = original.ss58_address, service.ss58_address
    move = MoveGamma(34, sender, fresh.ss58_address, "all")
    assert move.signer == "coldkey"
    # No transaction. Model only a provider's independent, already credited test ledger.
    credit = {sender: 2, fresh.ss58_address: 3}
    body = b'{"model":"yugos","messages":[{"role":"user","content":"offline"}]}'
    path = "/v1/chat/completions"
    nonces = http_auth.InMemoryNonceStore()

    def direct(key):
        auth = http_auth.sign(
            key, method="POST", path=path, body=body, receiver_ss58=receiver
        )
        user = http_auth.verify(
            auth,
            body,
            method="POST",
            path=path,
            self_hotkey_ss58=receiver,
            expected_crypto_type=CRYPTO_SR25519,
            nonce_store=nonces,
        ).hotkey_ss58
        if credit[user] == 0:
            return 402
        credit[user] -= 1
        return 200

    before = direct(original)
    del original
    after = direct(copy)
    empty = direct(copy)
    assert (before, after, empty) == (200, 200, 402)
    assert credit[fresh.ss58_address] == 3
    print(
        json.dumps(
            {
                "mock_provider": True,
                "before": before,
                "retained_copy": after,
                "after_exhaustion": empty,
                "new_account_unchanged": True,
            }
        )
    )


if __name__ == "__main__":
    check()
