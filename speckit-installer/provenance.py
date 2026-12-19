"""Record bootstrap observations; this is not a toolchain attestation."""
import ensurepip
import hashlib
import json
import os
import platform
import subprocess
import sys
from pathlib import Path

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def command(*args):
    return subprocess.check_output(args, text=True).strip()

exe = Path(sys.executable).resolve()
bundled = Path(ensurepip.__file__).parent / "_bundled"
record = {
    "schema_version": "speckit-bootstrap-observation.v1",
    "candidate": command("git", "rev-parse", "HEAD"),
    "event_revision": os.environ.get("GITHUB_SHA"),
    "runner_image": os.environ.get("ImageOS"),
    "runner_image_version": os.environ.get("ImageVersion"),
    "os_release": Path("/etc/os-release").read_text(),
    "architecture": platform.machine(),
    "python_version": sys.version,
    "python_executable_sha256": sha(exe),
    "python_executable": str(exe),
    "pip": command(sys.executable, "-m", "pip", "--version"),
    "ensurepip_version": ensurepip.version(),
    "ensurepip_wheels": {p.name: sha(p) for p in sorted(bundled.glob("*.whl"))},
    "git": command("git", "--version"),
    "execution_authorized": False,
}
print(json.dumps(record, sort_keys=True))
