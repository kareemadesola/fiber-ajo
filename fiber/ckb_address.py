#!/usr/bin/env python3
"""Turn a CKB lock script into a full-format address (bech32m, CKB RFC 0021).

Usage: ckb_address.py <code_hash> <hash_type> <args> [ckt|ckb]
"""
import sys

CHARSET = "qpzry9x8gf2tvdw0s3jn54khce6mua7l"
BECH32M_CONST = 0x2BC830A3


def polymod(values):
    gen = [0x3B6A57B2, 0x26508E6D, 0x1EA119FA, 0x3D4233DD, 0x2A1462B3]
    chk = 1
    for v in values:
        b = chk >> 25
        chk = (chk & 0x1FFFFFF) << 5 ^ v
        for i in range(5):
            chk ^= gen[i] if ((b >> i) & 1) else 0
    return chk


def hrp_expand(hrp):
    return [ord(x) >> 5 for x in hrp] + [0] + [ord(x) & 31 for x in hrp]


def convertbits(data, frombits, tobits):
    acc, bits, ret, maxv = 0, 0, [], (1 << tobits) - 1
    for value in data:
        acc = (acc << frombits) | value
        bits += frombits
        while bits >= tobits:
            bits -= tobits
            ret.append((acc >> bits) & maxv)
    if bits:
        ret.append((acc << (tobits - bits)) & maxv)
    return ret


def encode(hrp, payload):
    data = convertbits(payload, 8, 5)
    pm = polymod(hrp_expand(hrp) + data + [0] * 6) ^ BECH32M_CONST
    checksum = [(pm >> 5 * (5 - i)) & 31 for i in range(6)]
    return hrp + "1" + "".join(CHARSET[d] for d in data + checksum)


HASH_TYPES = {"data": 0, "type": 1, "data1": 2, "data2": 4}


def main():
    if len(sys.argv) < 4:
        sys.exit(__doc__)
    code_hash, hash_type, args = sys.argv[1:4]
    hrp = sys.argv[4] if len(sys.argv) > 4 else "ckt"
    payload = (
        bytes([0x00])
        + bytes.fromhex(code_hash.removeprefix("0x"))
        + bytes([HASH_TYPES[hash_type]])
        + bytes.fromhex(args.removeprefix("0x"))
    )
    print(encode(hrp, payload))


if __name__ == "__main__":
    main()
