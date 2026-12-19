"""Acquire the pinned archive without running its setup script."""
import hashlib
import pathlib
import sys
import tarfile
import urllib.request

URL = "https://github.com/actions/python-versions/releases/download/3.12.12-18393146713/python-3.12.12-linux-24.04-x64.tar.gz"
SIZE = 122120252
SHA = "fba5169cce4ca9a564fddde612e31928cb7c6e1d462b1040aabc4af8289cb101"

def verify(path):
    with path.open("rb") as f:
        actual = hashlib.file_digest(f, "sha256").hexdigest()
    if path.stat().st_size != SIZE or actual != SHA:
        raise ValueError("CPython archive identity mismatch")
    print("CPYTHON_ARCHIVE_SHA256", actual, flush=True)

def extract(path, destination):
    verify(path)
    extract_verified(path, destination)

def extract_verified(path, destination, *, max_members=100000, max_bytes=2_000_000_000):
    destination.mkdir()
    with tarfile.open(path, "r:gz") as archive:
        members = []
        total = 0
        for member in archive:
            total += member.size
            if len(members) >= max_members or total > max_bytes or member.size < 0:
                raise ValueError("Archive exceeds extraction limits")
            members.append(member)
        names = set()
        for member in members:
            name = pathlib.PurePosixPath(member.name)
            if name.is_absolute() or ".." in name.parts or str(name) in names:
                raise ValueError("Unsafe or duplicate archive path")
            names.add(str(name))
            if not (member.isfile() or member.isdir() or member.issym() or member.islnk()):
                raise ValueError("Unsupported archive member")
            tarfile.data_filter(member, str(destination))
        archive.extractall(destination, members=members, filter="data")
    print("CPYTHON_ARCHIVE_EXTRACTED", destination, flush=True)

def main():
    root = pathlib.Path(sys.argv[1]).resolve()
    root.mkdir()
    path = root / "python.tar.gz"
    with urllib.request.urlopen(URL, timeout=60) as response, path.open("xb") as out:
        total = 0
        while chunk := response.read(1024 * 1024):
            total += len(chunk)
            if total > SIZE:
                raise ValueError("Archive exceeds expected size")
            out.write(chunk)
    extract(path, root / "extracted")

if __name__ == "__main__":
    main()
