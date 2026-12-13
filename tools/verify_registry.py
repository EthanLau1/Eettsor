"""Read one historical Finney service registration. No wallet or service call."""
import hashlib
import json
import urllib.request

from bittensor.sp_core import ss58_decode

ARCHIVE = "https://archive.chain.opentensor.ai"
BLOCK = 9711702
BLOCK_HASH = "0x3c68372acbf599a3c251e1e5799a1913befacf2e597520bc2307dbd15c2968b8"
NETUID = 34
HOTKEY = "5HjBSeeoz52CLfvDWDkzupqrYLHz1oToDPHjdmJjc4TF68LQ"
URL = "https://api.yugos.ai/services.json"
# Twox128("SubtensorModule") || Twox128("Services") at the pinned block.
PREFIX = bytes.fromhex("658faa385070e074c85bf6b568cf0555bebc5b76152ddd09e43cd7046d104a27")


def rpc(method, params):
    body = json.dumps({"jsonrpc": "2.0", "id": 1, "method": method, "params": params})
    req = urllib.request.Request(ARCHIVE, body.encode(), {"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as response:
        data = json.load(response)
    if data.get("id") != 1 or "error" in data or data.get("result") is None:
        raise RuntimeError(f"Archive returned no valid result for {method}")
    return data["result"]


def main():
    if rpc("chain_getBlockHash", [BLOCK]) != BLOCK_HASH:
        raise RuntimeError("Unexpected block hash")
    # Identity(u16 netuid) followed by Blake2_128Concat(AccountId32).
    public = bytes(ss58_decode(HOTKEY))
    key = PREFIX + NETUID.to_bytes(2, "little") + hashlib.blake2b(public, digest_size=16).digest() + public
    encoded = rpc("state_getStorage", ["0x" + key.hex(), BLOCK_HASH])
    # ServiceInfo at this height contains the SCALE byte vector for this short URL.
    url = URL.encode("ascii")
    if encoded != "0x" + (bytes([len(url) << 2]) + url).hex():
        raise RuntimeError("Registration does not match the pinned publisher and URL")
    print(json.dumps({"block": BLOCK, "hash": BLOCK_HASH, "netuid": NETUID, "hotkey": HOTKEY, "url": URL}))


if __name__ == "__main__":
    main()
