"""Check the reviewed source inventory in SAFETY.md (run from any directory)."""

import argparse
import hashlib
import os
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
IGNORED_DIRS = {
    "node_modules", "dist", "coverage", ".next", ".svelte-kit", ".vocs", ".vercel",
    ".tevm", ".vite", ".turbo", ".output", ".cache", "out", "build", "e2e", "__pycache__",
}
EXTENSIONS = {".js", ".jsx", ".mjs", ".cjs", ".ts", ".tsx", ".svelte", ".sol", ".mdx", ".html"}
ROW = re.compile(r"\| `([^|]+)` \| `([a-f0-9]{64})` \|")
GROUP = re.compile(r"### \[(FV|FUZZ|TEST|ARG)\] (.+)")


def inventory():
    entries = {}
    for tree in ("apps", "docs", "scripts", ".smithers/workflows"):
        for directory, dirs, files in os.walk(ROOT / tree):
            dirs[:] = [name for name in dirs if name not in IGNORED_DIRS]
            for name in files:
                path = Path(directory, name)
                if path.suffix not in EXTENSIONS or name.endswith(".d.ts"):
                    continue
                if any(part in name.split(".")[1:-1] for part in ("test", "spec", "bench")):
                    continue
                entries[path.relative_to(ROOT).as_posix()] = hashlib.sha256(path.read_bytes()).hexdigest()
    return entries


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--inventory", action="store_true", help="print current paths and SHA-256 values for review")
    args = parser.parse_args()
    actual = inventory()
    if args.inventory:
        for path, digest in sorted(actual.items()):
            print(f"| `{path}` | `{digest}` |")
        return 0

    expected = {}
    errors = []
    group = None
    for line in (ROOT / "SAFETY.md").read_text().splitlines():
        if line.startswith("#"):
            group = GROUP.fullmatch(line)
        if line.startswith("| `"):
            row = ROW.fullmatch(line)
            if not row or not group:
                errors.append(f"invalid or unclassified audit entry: {line}")
                continue
            path, digest = row.groups()
            if path in expected:
                errors.append(f"duplicate entry: {path}")
            expected[path] = digest
    if not expected:
        errors.append("audit inventory is empty")
    for path in sorted(actual.keys() | expected.keys()):
        if path not in actual:
            errors.append(f"retired source: {path}")
        elif path not in expected:
            errors.append(f"unreviewed source: {path}")
        elif actual[path] != expected[path]:
            errors.append(f"source changed: {path}")
    if errors:
        print("\n".join(errors), file=sys.stderr)
        return 1
    print(f"Safety audit passed: {len(expected)} source entries, 0 drift")
    return 0


if __name__ == "__main__":
    sys.exit(main())
