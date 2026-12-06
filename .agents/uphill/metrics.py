"""Emit measured Uphill checks from the same entry points as CI."""

import os
from pathlib import Path
import subprocess
import sys

checks = {
    "source-audit": [sys.executable, "scripts/check-safety-audit.py"],
    "consumer-contract": ["node", "scripts/verify-examples.mjs"],
}
with Path(os.environ["UPHILL_METRICS"]).open("a") as stream:
    for metric, command in checks.items():
        result = subprocess.run(command, check=False)
        print(metric, "workspace", "pass" if result.returncode == 0 else "fail", file=stream)
