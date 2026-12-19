import importlib.util
import io
from pathlib import Path
import tarfile
import tempfile
import unittest

spec = importlib.util.spec_from_file_location("acquire", Path(__file__).with_name("acquire-python.py"))
acquire = importlib.util.module_from_spec(spec)
spec.loader.exec_module(acquire)

class ArchiveTests(unittest.TestCase):
    def test_controls(self):
        for label, names in [
            ("absolute", [("/escape", None)]),
            ("traversal", [("../escape", None)]),
            ("duplicate", [("file", None), ("./file", None)]),
            ("external link", [("link", "../escape")]),
        ]:
            with self.subTest(label=label), tempfile.TemporaryDirectory() as tmp:
                root = Path(tmp)
                path = root / "test.tar.gz"
                with tarfile.open(path, "w:gz") as tar:
                    for name, link in names:
                        item = tarfile.TarInfo(name)
                        if link:
                            item.type = tarfile.SYMTYPE
                            item.linkname = link
                            tar.addfile(item)
                        else:
                            item.size = 1
                            tar.addfile(item, io.BytesIO(b"x"))
                with self.assertRaises((ValueError, tarfile.FilterError)):
                    acquire.extract_verified(path, root / "out")
                self.assertFalse((root / "escape").exists())
                with self.assertRaisesRegex(ValueError, "identity mismatch"):
                    acquire.extract(path, root / "verified")
                self.assertFalse((root / "verified").exists())

    def test_resource_limits(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            path=root/"limits.tar.gz"
            with tarfile.open(path,"w:gz") as tar:
                for name in ("a","b"):
                    item=tarfile.TarInfo(name)
                    item.size=2
                    tar.addfile(item,io.BytesIO(b"xx"))
            for name,limits in (("members",dict(max_members=1)),("bytes",dict(max_bytes=3))):
                with self.subTest(name=name):
                    with self.assertRaisesRegex(ValueError,"Archive exceeds extraction limits"):
                        acquire.extract_verified(path,root/name,**limits)
                    self.assertEqual(list((root/name).iterdir()),[])
                    print("ARCHIVE_LIMIT_REJECTED",name)

if __name__ == "__main__":
    unittest.main()
