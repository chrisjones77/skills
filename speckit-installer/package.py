"""Deterministic installer inventory and verified materialization."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import stat

FILES = ["LICENSE","README.md","acquire-python.py","installer.py","locks/linux-x86_64-py312.lock","native-registration.py","network-replay.sh","package-files.json","package.py","provenance.py","test_archive.py"]
ROOT = Path(__file__).absolute().parent

def read_member(root, name):
    path = root / name
    if path.resolve() != path or root.resolve() != root:
        raise ValueError("Linked package path")
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(fd, "rb") as stream:
        before = os.fstat(stream.fileno())
        if not stat.S_ISREG(before.st_mode) or before.st_nlink != 1 or before.st_size > 2*1024*1024:
            raise ValueError("Invalid package member")
        data = stream.read(before.st_size+1)
        after = os.fstat(stream.fileno())
        entry = path.lstat()
        if len(data)!=before.st_size or before.st_ctime_ns!=after.st_ctime_ns or (entry.st_dev,entry.st_ino)!=(before.st_dev,before.st_ino):
            raise ValueError("Changed package member")
        return data

def inventory(root=ROOT):
    root = root.absolute()
    if json.loads(read_member(root,"package-files.json")) != FILES:
        raise ValueError("Unexpected package membership")
    data = {name:read_member(root,name) for name in FILES}
    members = [dict(path=name,size_bytes=len(value),sha256=hashlib.sha256(value).hexdigest()) for name,value in data.items()]
    canonical = json.dumps(dict(schema_version="speckit-installer.package.v1",members=members),separators=(",",":"),ensure_ascii=True)
    return dict(canonical=canonical,sha256=hashlib.sha256(canonical.encode()).hexdigest(),members=members,execution_authorized=False),data

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--expected")
    parser.add_argument("--root",type=Path,default=ROOT)
    parser.add_argument("--materialize",type=Path)
    args=parser.parse_args()
    record,data=inventory(args.root)
    if args.expected is not None and args.expected!=record["sha256"]:
        raise SystemExit("Package digest mismatch")
    if args.materialize:
        if not args.expected:
            raise SystemExit("Expected digest required")
        args.materialize.mkdir()
        for name,value in data.items():
            path=args.materialize/name
            path.parent.mkdir(parents=True,exist_ok=True)
            with path.open("xb") as out:
                out.write(value)
        if inventory(args.materialize)[0]!=record:
            raise SystemExit("Materialized identity mismatch")
    print(json.dumps(record,separators=(",",":")))

if __name__=="__main__":
    main()
