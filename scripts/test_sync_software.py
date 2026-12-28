import importlib.util
import json
import tempfile
import unittest
from io import BytesIO
from pathlib import Path
from unittest.mock import patch

import yaml
from PIL import Image


class SoftwareSyncTests(unittest.TestCase):
    def test_full_catalog_sync(self):
        spec = importlib.util.spec_from_file_location(
            "software_sync", Path(__file__).with_name("sync-software.py")
        )
        sync = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(sync)
        source = sync.SOURCE_DATA
        catalog = yaml.safe_load(source.read_text(encoding="utf-8"))
        expected = next(s["items"] for s in catalog["sections"] if s["id"] == "apps")
        self.assertIn("killerbench", [app["slug"] for app in expected])
        image = BytesIO()
        Image.new("RGB", (32, 24)).save(image, "PNG")
        see_through = BytesIO()
        Image.new("RGBA", (32, 24), (255, 0, 0, 0)).save(see_through, "PNG")
        # One picture twice, the phones once together and once alone, a script's placeholder and a picture that isn't a screenshot
        page = (
            '<img src="screenshots/07.png?v=2"><img src="brand/icon.png"><button><img src="screenshots/01.png?v=2"></button>'
            '<img src="screenshots/android-trio.webp"><img src="screenshots/android-1.jpg"><img src="screenshots/07.png?v=2">'
            "<script>var src = '<img src=\"screenshots/NN.png\">';</script>"
        )
        phones_only = '<img src="screenshots/02.png"><img src="screenshots/android-1.jpg"><img src="screenshots/android-2.jpg">'

        fetched = []

        def response(url, *, github=False):
            if url.endswith("/releases/latest"):
                repo = url.split("/")[-3]
                data = {"tag_name": "v1.0.0", "published_at": "2026-11-02T16:12:15Z",
                        "assets": [{"name": repo + ".exe", "size": 1048576}]}
                if repo in ("KillerPDF", "KillerScan"):
                    data["assets"].append({"name": repo + "-linux-amd64.deb", "size": 1})
                if repo == "KillerPDF":
                    data["assets"].append({"name": "KillerPDF.apk", "size": 1})
            elif "/contents/Strings?" in url:
                data = [{"type": "file", "name": str(i) + ".xaml"} for i in range(20)]
            elif "/contents/Themes?" in url:
                data = [{"type": "file", "name": str(i) + ".xaml"} for i in range(13)]
                data += [{"type": "file", "name": "Instrument.xaml"}]
            elif url.endswith("/CHANGELOG.md"):
                return b"## [1.0.0] - 2026-11-02\n", "text/plain"
            elif url.endswith("/android-trio.webp"):
                return see_through.getvalue(), "image/webp"
            elif url.endswith((".png", ".jpg")):
                fetched.append(url)
                return image.getvalue(), "image/png"
            elif url == "https://killendar.net/":
                return phones_only.encode(), "text/html"
            elif url.endswith(".net/"):
                return page.encode(), "text/html"
            else:
                self.fail("Unexpected network request: " + url)
            return json.dumps(data).encode(), "application/json"

        with tempfile.TemporaryDirectory(prefix="software-sync-check-") as folder:
            root = Path(folder)
            with patch.object(sync, "ROOT", root), \
                    patch.object(sync, "GENERATED_DATA", root / "data/software_generated.yaml"), \
                    patch.object(sync, "GENERATED_SHOTS", root / "screenshots"), \
                    patch.object(sync, "request_bytes", side_effect=response):
                self.assertEqual(sync.main(), 0)
            result = yaml.safe_load((root / "data/software_generated.yaml").read_text(encoding="utf-8"))
            apps = next(s["items"] for s in result["sections"] if s["id"] == "apps")
            self.assertEqual([a["slug"] for a in apps], [a["slug"] for a in expected])
            for app in apps:
                shots = [p.split("/")[-1].split("?")[0] for p in app["screenshot_paths"]]
                # Every picture on the app's page, in the page's order. KillerMCP has no page of its own and names its file.
                self.assertEqual(shots, {"killermcp": ["1.jpg"], "killendar": ["1.jpg", "2.jpg", "3.jpg"]}.get(
                    app["slug"], ["1.jpg", "2.jpg", "3.webp"]))
                themes = ["13 themes"] if app.get("count_themes", True) else []
                self.assertEqual(app["stats"], ["20 languages", *themes, "1 MB exe"])
                systems = {"killerpdf": ["windows", "linux", "android"], "killerscan": ["windows", "linux"]}
                self.assertEqual([s["id"] for s in app["systems"]], systems.get(app["slug"], ["windows"]))
                for name in shots:
                    with Image.open(root / "screenshots" / app["slug"] / name) as shot:
                        self.assertEqual(shot.size, (32, 24))
                        if name.endswith(".webp"):
                            self.assertEqual(shot.convert("RGBA").getpixel((0, 0))[3], 0)
            order = [u for u in fetched if u.startswith("https://killerpdf.net/")]
            self.assertCountEqual(order, ["https://killerpdf.net/screenshots/07.png", "https://killerpdf.net/screenshots/01.png"])


if __name__ == "__main__":
    unittest.main()
