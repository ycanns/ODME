"""Keep the Pages asset URLs in sync with their contents across LF/CRLF checkouts."""
import argparse
import hashlib
import re
from pathlib import Path


DOCS = Path(__file__).resolve().parents[1] / "docs"
INDEX = DOCS / "index.html"
ASSETS = ("style.css", "solver.js", "demo.js", "app.js")


def versioned(html, folder=DOCS, assets=ASSETS):
    for name in assets:
        content = (folder / name).read_text(encoding="utf-8")
        version = hashlib.sha256(content.encode("utf-8")).hexdigest()[:12]
        pattern = rf'"{re.escape(name)}(?:\?v=[a-f0-9]{{12}})?"'
        html, count = re.subn(pattern, f'"{name}?v={version}"', html)
        if count != 1:
            raise ValueError(f"Expected exactly one reference to {name}")
    return html


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Fail if the URLs are stale")
    args = parser.parse_args()
    for path, assets in [(INDEX, ASSETS), (DOCS / "ktdb/index.html", ("../style.css", "view.css", "view.js"))]:
        original = path.read_text(encoding="utf-8")
        updated = versioned(original, path.parent, assets)
        if updated != original:
            if args.check:
                raise SystemExit("Stale dashboard URLs. Run python tools/version_assets.py")
            path.write_text(updated, encoding="utf-8", newline="\n")
