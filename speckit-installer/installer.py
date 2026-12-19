"""Bounded reference installer. Retrieval is explicit; replay uses local inputs."""
import argparse
import ensurepip
import hashlib
import os
import platform
import subprocess
import sys
import stat
from pathlib import Path

SOURCE = "34a0d388eac671d656eb05b125ad3ed6056168ed"
WHEEL_SHA = "8a8be831777e3e02f16cfb5b676033d23b19f19a65eb4d2d61a592379405470b"
LOCK_SHA = "b569d9a5a34a80aef405b8b15d53459576763acd58ed19594ceb79b42697ab99"
LOCK = Path(__file__).resolve().parent / "locks/linux-x86_64-py312.lock"

def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()

def clean_env():
    env={k:v for k,v in os.environ.items() if not k.startswith(("PIP_","PYTHON","GIT_"))}
    env.update(PIP_CONFIG_FILE=os.devnull,PIP_DISABLE_PIP_VERSION_CHECK="1",GIT_CONFIG_NOSYSTEM="1",GIT_CONFIG_GLOBAL=os.devnull,GIT_NO_REPLACE_OBJECTS="1")
    return env

def verify_wheel(path):
    if digest(path)!=WHEEL_SHA:
        raise SystemExit("Built wheel digest mismatch")
    print("PREINSTALL_WHEEL_SHA256",WHEEL_SHA,flush=True)

def run(*args, env=None):
    subprocess.run([str(a) for a in args], check=True, env=env if env is not None else clean_env())

def git(source, *args):
    return subprocess.check_output(["git", "-C", str(source), *args], text=True,env=clean_env()).strip()

def verify_source(source):
    if source.resolve()!=source or not (source/".git").is_dir() or (source/".git").is_symlink():
        raise SystemExit("Invalid source root")
    if git(source,"rev-parse","HEAD")!=SOURCE or git(source,"rev-parse","--show-object-format")!="sha1":
        raise SystemExit("Source revision mismatch")
    flags=subprocess.check_output(["git","-C",str(source),"ls-files","-v","-z"],env=clean_env()).split(b"\x00")
    if any(row and not row.startswith(b"H ") for row in flags):
        raise SystemExit("Unsupported index flags")
    tree=subprocess.check_output(["git","-C",str(source),"ls-tree","-r","-z",SOURCE],env=clean_env())
    expected=set()
    for row in tree.split(b"\x00"):
        if not row: continue
        meta,name=row.split(b"\t",1)
        mode,kind,oid=meta.split()
        relative=os.fsdecode(name)
        path=source/relative
        if kind!=b"blob" or mode not in (b"100644",b"100755") or path.resolve()!=path:
            raise SystemExit("Unsupported source member")
        st=path.lstat()
        if not stat.S_ISREG(st.st_mode) or st.st_nlink!=1 or st.st_size>32*1024*1024:
            raise SystemExit("Invalid source member")
        data=path.read_bytes()
        if hashlib.sha1(b"blob "+str(len(data)).encode()+b"\x00"+data).hexdigest()!=oid.decode():
            raise SystemExit("Source blob mismatch")
        if bool(st.st_mode & stat.S_IXUSR)!=(mode==b"100755"):
            raise SystemExit("Source mode mismatch")
        expected.add(relative)
    actual=set()
    for directory,dirs,files in os.walk(source):
        if Path(directory)==source: dirs.remove(".git")
        for name in dirs:
            if (Path(directory)/name).is_symlink(): raise SystemExit("Linked source directory")
        for name in files: actual.add(str((Path(directory)/name).relative_to(source)))
    if actual!=expected or git(source,"status","--porcelain","--untracked-files=all"):
        raise SystemExit("Unexpected source membership or dirty source")
    print("SOURCE_BYTES_VERIFIED",flush=True)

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
    env = dict(clean_env(), PIP_NO_INDEX="1", PIP_DISABLE_PIP_VERSION_CHECK="1")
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
    run(python, "-m", "pip", "--isolated", "--disable-pip-version-check", "download", "--only-binary=:all:", "--require-hashes", "--dest", root / "wheelhouse", "-r", LOCK)

def replay(root, output):
    source, wheels = root / "source", root / "wheelhouse"
    verify_source(source)
    output.mkdir()
    env = dict(clean_env(), SOURCE_DATE_EPOCH=git(source, "show", "-s", "--format=%ct", "HEAD"), PIP_NO_INDEX="1")
    python = bootstrap(output / "env")
    run(python, "-m", "pip", "--isolated", "--disable-pip-version-check", "install", "--no-index", "--find-links", wheels, "--require-hashes", "-r", LOCK, env=env)
    run(python, "-m", "pip", "--isolated", "--disable-pip-version-check", "wheel", "--no-index", "--no-deps", "--no-build-isolation", "--wheel-dir", output / "built", source, env=env)
    built = list((output / "built").glob("*.whl"))
    if len(built) != 1:
        raise SystemExit("Expected one built wheel")
    verify_wheel(built[0])
    run(python, "-m", "pip", "--isolated", "--disable-pip-version-check", "install", "--no-index", "--no-deps", built[0], env=env)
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
