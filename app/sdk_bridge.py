"""Local line protocol for built-in demo operations only."""
import json
import sys
import signal

import proof

# Parent owns termination and closes the bridge on SIGINT.
signal.signal(signal.SIGINT, signal.SIG_IGN)

for message in sys.stdin:
    try:
        action, ref = json.loads(message)
        data = proof.probe() if action == "probe" else proof.attest(action, ref)
        print(json.dumps(data), flush=True)
    except Exception:
        print('{"error":"PROOF_FAILED"}', flush=True)
