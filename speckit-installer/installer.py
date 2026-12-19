"""Bounded reference installer. Retrieval is explicit; replay uses local inputs."""
import argparse
import ensurepip
import hashlib
import os
import platform
import subprocess
import sys
from pathlib import Path

SOURCE = "34a0d388eac671d656eb05b125ad3ed6056168ed"
LOCK_SHA = "b569d9a5a34a80aef405b8b15d53459576763acd58ed19594ceb79b42697ab99"
LOCK = Path(__file__).resolve().parent / "locks/linux-x86_64-py312.lock"

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def run(*args, env=None):
    subprocess.run([str(a) for a in args], check=True, env=env)

def git(source, *args):
    return subprocess.check_output(["git", "-C", str(source), *args], text=True).strip()

def profile():
    if sys.version_info[:3] != (3, 12, 12) or platform.system() != "Linux" or platform.machine() != "x86_64":
        raise SystemExit("Unsupported reference profile")
    if digest(LOCK) != LOCK_SHA:
        raise SystemExit("Lock digest mismatch")

BOOTSTRAP_VERSION = "25.0.1"
BOOTSTRAP_WHEEL = "pip-25.0.1-py3-none-any.whl"
BOOTSTRAP_SHA = "c46efd13b6aa8279f33f2864459c8ce587ea6a1a59ee20de055868d8f7688f7f"

def bootstrap(output):
    bundled = Path(ensurepip.__file__).parent / "_bundled"
    if ensurepip.version() != BOOTSTRAP_VERSION or sorted(p.name for p in bundled.glob("*.whl")) != [BOOTSTRAP_WHEEL] or digest(bundled / BOOTSTRAP_WHEEL) != BOOTSTRAP_SHA:
        raise SystemExit("Bootstrap wheel identity mismatch")
    print("BOOTSTRAP_WHEEL_SHA256", BOOTSTRAP_SHA, flush=True)
    # Do not use the host pip or permit a network upgrade in this environment.
    run(sys.executable, "-m", "venv", "--without-pip", output)
    python = output / "bin/python"
    env = dict(os.environ, PIP_NO_INDEX="1", PIP_DISABLE_PIP_VERSION_CHECK="1")
    run(python, "-I", "-m", "ensurepip", "--default-pip", env=env)
    actual = subprocess.check_output([str(python), "-I", "-m", "pip", "--version"], text=True).split()[1]
    if actual != BOOTSTRAP_VERSION:
        raise SystemExit("Unexpected bootstrap pip version")
    print("BOOTSTRAP_PIP", actual)
    return python

def retrieve(root):
    root.mkdir()
    source = root / "source"
    run("git", "init", "--object-format=sha1", source)
    run("git", "-C", source, "fetch", "--depth=1", "https://github.com/github/spec-kit.git", SOURCE)
    run("git", "-C", source, "checkout", "--detach", "FETCH_HEAD")
    if git(source, "rev-parse", "HEAD") != SOURCE:
        raise SystemExit("Source mismatch")
    python = bootstrap(root / "retrieval-env")
    run(python, "-m", "pip", "--isolated", "download", "--only-binary=:all:", "--require-hashes", "--dest", root / "wheelhouse", "-r", LOCK)

def replay(root, output):
    source, wheels = root / "source", root / "wheelhouse"
    if git(source, "rev-parse", "HEAD") != SOURCE or git(source, "status", "--porcelain", "--untracked-files=all"):
        raise SystemExit("Source mismatch or dirty source")
    output.mkdir()
    env = dict(os.environ, SOURCE_DATE_EPOCH=git(source, "show", "-s", "--format=%ct", "HEAD"), PIP_NO_INDEX="1")
    python = bootstrap(output / "env")
    run(python, "-m", "pip", "--isolated", "install", "--no-index", "--find-links", wheels, "--require-hashes", "-r", LOCK, env=env)
    run(python, "-m", "pip", "--isolated", "wheel", "--no-index", "--no-deps", "--no-build-isolation", "--wheel-dir", output / "built", source, env=env)
    built = list((output / "built").glob("*.whl"))
    if len(built) != 1:
        raise SystemExit("Expected one built wheel")
    run(python, "-m", "pip", "--isolated", "install", "--no-index", "--no-deps", built[0], env=env)
    run(python, "-m", "pip", "check", env=env)
    run(output / "env/bin/specify", "version", env=env)
    run(output / "env/bin/specify", "init", output / "fixture", "--integration", "none", env=env)
    if not (output / "fixture/.specify").is_dir():
        raise SystemExit("Initialization missing")
    print("LOCK_SHA256", digest(LOCK))
    print("WHEEL_SHA256", digest(built[0]))

def main():
    p = argparse.ArgumentParser()
    p.add_argument("operation", choices=["retrieve", "replay"])
    p.add_argument("root", type=Path)
    p.add_argument("--output", type=Path)
    a = p.parse_args()
    profile()
    root = a.root.resolve()
    if a.operation == "retrieve":
        retrieve(root)
    elif a.output:
        replay(root, a.output.resolve())
    else:
        p.error("replay requires --output")

if __name__ == "__main__":
    main()
