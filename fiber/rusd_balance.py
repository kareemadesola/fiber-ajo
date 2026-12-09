#!/usr/bin/env python3
"""Print the on-chain RUSD (testnet stablecoin) balance of each local node.
Usage: rusd_balance.py name:port [name:port ...]"""
import json, subprocess, sys, urllib.request
RPC = "https://testnet.ckbapp.dev/"
CLI = __file__.rsplit("/", 1)[0] + "/dist/fnn-cli"

def rpc(method, params):
    req = urllib.request.Request(RPC, json.dumps({"id": 1, "jsonrpc": "2.0", "method": method, "params": params}).encode(),
                                 {"content-type": "application/json", "user-agent": "curl/8.5.0"})
    return json.load(urllib.request.urlopen(req, timeout=20))["result"]

for entry in sys.argv[1:]:
    name, port = entry.split(":")
    info = json.loads(subprocess.check_output([CLI, "-u", f"http://127.0.0.1:{port}", "--raw-data", "info"]))
    lock = info["default_funding_lock_script"]
    udt = [u for u in info["udt_cfg_infos"] if u["name"] == "RUSD"][0]["script"]
    type_script = {"code_hash": udt["code_hash"], "hash_type": udt["hash_type"], "args": udt["args"]}
    res = rpc("get_cells", [{"script": lock, "script_type": "lock", "filter": {"script": type_script}}, "asc", "0x64"])
    total = sum(int.from_bytes(bytes.fromhex(c["output_data"][2:34]), "little") for c in res["objects"])
    print(f"{name:6} {total / 1e8:>12} RUSD  ({len(res['objects'])} cells)")
