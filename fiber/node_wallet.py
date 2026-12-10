#!/usr/bin/env python3
"""On-chain wallet of a local Fiber node: its testnet address and CKB balance.

Usage: node_wallet.py <rpc_port>            -> prints "<ckb> <address>"
       node_wallet.py <rpc_port> --min <ckb> -> exits 1 with a clear message if below <ckb>
"""
import json
import subprocess
import sys
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from ckb_address import HASH_TYPES, encode  # noqa: E402

CKB_RPC = "https://testnet.ckbapp.dev/"


def wallet(port: str):
    out = subprocess.run([str(HERE / "dist" / "fnn-cli"), "-u", f"http://127.0.0.1:{port}", "--raw-data", "info"],
                         capture_output=True, text=True)
    if out.returncode != 0:
        sys.exit(f"node on port {port} is not reachable: is it running? ({out.stderr.strip()[:120]})")
    lock = json.loads(out.stdout)["default_funding_lock_script"]
    payload = (bytes([0]) + bytes.fromhex(lock["code_hash"][2:]) + bytes([HASH_TYPES[lock["hash_type"]]])
               + bytes.fromhex(lock["args"][2:]))
    address = encode("ckt", payload)
    body = {"id": 1, "jsonrpc": "2.0", "method": "get_cells_capacity", "params": [{"script": lock, "script_type": "lock"}]}
    req = urllib.request.Request(CKB_RPC, json.dumps(body).encode(),
                                 {"content-type": "application/json", "user-agent": "curl/8.5.0"})
    result = json.load(urllib.request.urlopen(req, timeout=20)).get("result")
    return (int(result["capacity"], 16) / 1e8 if result else 0.0), address


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    ckb, address = wallet(sys.argv[1])
    if "--min" in sys.argv:
        need = float(sys.argv[sys.argv.index("--min") + 1])
        if ckb < need:
            sys.exit(f"node on port {sys.argv[1]} has {ckb:g} CKB on-chain but needs at least {need:g}.\n"
                     f"  Claim testnet CKB at https://faucet.nervos.org for:\n  {address}")
    print(f"{ckb:g} {address}")
