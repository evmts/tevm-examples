"""Check source-span pins and run every SMT obligation with an explicit witness check."""

import argparse
import hashlib
import json
from pathlib import Path
import subprocess

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
VALIDATOR = "scripts/verify-examples.mjs"
SPANS = {
    "required-scripts": [
        (VALIDATOR, "const REQUIRED_APP_SCRIPTS", "\n"),
        (VALIDATOR, "\tconst scripts = pkg.scripts", "\n\t// Published-package policy"),
    ],
    "published-range": [
        (VALIDATOR, "const numeric =", "\n}"),
        (VALIDATOR, "\tconst depSections", "\n\treturn errors"),
    ],
    "consistent-ranges": [
        (VALIDATOR, "const DEPENDENCY_SECTIONS", "\n"),
        (VALIDATOR, "export function checkTevmRangeConsistency(", "\n}"),
        (VALIDATOR, "\terrors.push(...checkTevmRangeConsistency(", "\n"),
    ],
    "asset-status": [
        ("scripts/smoke-http.mjs", "const sameOrigin =", "\nstop()"),
    ],
}


def source_pins():
    pins = {}
    for proof, spans in SPANS.items():
        values = []
        for path, start, end in spans:
            source = (ROOT / path).read_text()
            if source.count(start) != 1:
                raise ValueError(f"{path}: expected exactly one {start!r}")
            begin = source.index(start)
            finish = source.index(end, begin)
            values.append(hashlib.sha256(source[begin:finish].encode()).hexdigest())
        pins[proof] = values
    return pins


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="validate inventory and source pins only")
    args = parser.parse_args()
    proofs = sorted((HERE / "proofs").glob("*.smt2"))
    if {p.stem for p in proofs} != set(SPANS):
        raise SystemExit("SMT proof inventory differs from source-pin inventory")
    if json.loads((HERE / "model_pins.json").read_text()) != source_pins():
        raise SystemExit("SMT model source pin mismatch: review source and corresponding proofs")
    print(f"{sum(map(len, SPANS.values()))} source pins verified", flush=True)
    if not args.check:
        for proof in proofs:
            result = subprocess.run(["z3", "-T:10", str(proof)], capture_output=True, text=True, timeout=15)
            if result.returncode or result.stderr or result.stdout.split() != ["sat", "unsat"]:
                raise SystemExit(f"{proof.name}: expected sat/unsat, got {result.stdout} {result.stderr}")
            print(f"{proof.name}: witness sat, counterexample unsat")


if __name__ == "__main__":
    main()
