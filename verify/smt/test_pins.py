"""Run the production checker against a temporary repository with source drift."""

import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    shutil.copytree(HERE, root / "verify/smt")
    shutil.copytree(HERE.parents[1] / "scripts", root / "scripts")
    command = [sys.executable, str(root / "verify/smt/run_smt_suite.py"), "--check"]
    subprocess.run(command, check=True)
    path = root / "scripts/smoke-http.mjs"
    source = path.read_text()
    predicate = "response.status !== 200"
    occurrences = source.count(predicate)
    if occurrences != 1:
        raise SystemExit(
            f"fixture error: expected exactly one {predicate!r} in {path.name}, found {occurrences}"
        )
    path.write_text(source.replace(predicate, "response.status >= 400"))
    result = subprocess.run(command, capture_output=True, text=True)
    if result.returncode != 1 or "source pin mismatch" not in result.stderr:
        raise SystemExit("source mutation did not trigger the expected drift failure")
    print("mutated smoke status predicate rejected")

    path.unlink()
    result = subprocess.run(command, capture_output=True, text=True)
    if result.returncode != 1 or path.name not in result.stderr:
        raise SystemExit("missing pinned source did not trigger a failure naming the file")
    print("missing pinned source rejected")
