"""Offline conversion of a local ODME archive into a browser import file."""

import argparse
import json
import re
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile

import numpy as np
from scipy.io import loadmat


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "results" / "network" / "odme-local.json"
PAGE = OUTPUT.with_name("ODME.html")
DOCS = ROOT / "docs"


def require(condition, label):
    if not condition:
        raise ValueError(label)


def parse_layout(data, zone_count, links):
    """EMME centroid records first, then ordinary nodes in numeric order."""
    points, directed = {}, set()
    section = None
    for line in data.decode("ascii", errors="replace").splitlines():
        fields = line.split()
        if not fields:
            continue
        if fields[0] == "t":
            section = fields[1]
        elif fields[0] in ("a", "a*"):
            if section == "nodes":
                key = int(fields[1])
                require(key not in points, "Duplicate EMME node")
                points[key] = (fields[0] == "a*", list(map(float, fields[2:4])))
            elif section == "links":
                directed.add(tuple(map(int, fields[1:3])))
    require(sum(p[0] for p in points.values()) == zone_count, "Zone count mismatch")
    ordered = sorted(points, key=lambda i: (not points[i][0], i))
    mapping = dict(enumerate(ordered, start=1))
    require(set(mapping) == set(links[:, 1:3].ravel()), "Node set mismatch")
    require({(mapping[u], mapping[v]) for u, v in links[:, 1:3]} == directed,
            "EMME and MATLAB link endpoints differ")
    return {k: points[v][1] for k, v in mapping.items()}


def convert(archive):
    names = archive.namelist()

    def member(suffix):
        matches = [name for name in names if name == suffix or name.endswith("/" + suffix)]
        require(len(matches) == 1, f"Expected one archive member ending in {suffix}")
        return matches[0]

    prefix = member("Cho(partial)/Network.mat").removesuffix("Network.mat")

    def array(filename, variable):
        raw = BytesIO(archive.read(prefix + filename))
        values = loadmat(raw, variable_names=[variable])[variable]
        require(np.isfinite(values).all() and (values >= 0).all(), f"Invalid {filename}")
        return values

    links = array("Network.mat", "Network")
    truth = array("Network.mat", "ITT_1")
    observed = array("ObervedVolume.mat", "OberV").ravel()
    require(links.shape == (observed.size, 5), "Invalid network dimensions")
    require(np.array_equal(links[:, 0], np.arange(1, len(links) + 1)), "Link ID order")
    require(np.all(links[:, 1:] > 0), "Invalid network properties")
    require(truth.shape == (len(truth), len(truth)) and not np.any(truth.diagonal()),
            "Invalid reference OD")
    nodes = parse_layout(archive.read(member("BasicNetworks.prn")), len(truth), links)
    priors, masks, observations = {}, {}, {}
    for path in sorted(names):
        if not path.startswith(prefix):
            continue
        name = path[len(prefix):]
        prior = re.fullmatch(r"(\d+)_OD\.mat", name)
        missing = re.fullmatch(r"MissingVolume(\d+)_\.mat", name)
        if prior:
            values = array(name, "ITT_2")
            require(values.shape == truth.shape and not np.any(values.diagonal()),
                    f"Invalid OD dimensions or diagonal in {name}")
            priors[prior[1]] = values.tolist()
        elif missing:
            key = missing[1]
            sub = array(name.replace("_.mat", "_SN.mat"), "Network_SN")
            volume = array(name, "OberV").ravel()
            kept = np.isin(links[:, 0], sub[:, 0])
            require(volume.shape == observed.shape and np.array_equal(links[kept], sub[:, :5]),
                    f"Subnetwork mismatch for {name}")
            require(np.array_equal(volume[kept], sub[:, 5]) and not np.any(volume[~kept]),
                    f"Volume mismatch for {name}")
            masks[key] = links[~kept, 0].astype(int).tolist()
            # Preserve scenario-specific rounding of retained observations.
            observations[key] = volume.tolist()
    require(priors and masks, "No compatible scenarios")
    return dict(links=links.tolist(), nodes=nodes, truth=truth.tolist(),
                observed=observed.tolist(), priors=priors, masks=masks,
                observations=observations)


def standalone(content):
    """Offline copy only, leaving the public page and its CSP untouched."""
    html = (DOCS / "index.html").read_text(encoding="utf-8")
    html = html.replace('href="ktdb/?', 'href="https://ycanns.github.io/ODME/ktdb/?')
    # Resolve the versioned public URLs to the same local files for inlining.
    html = re.sub(r'((?:src|href)="[a-z]+\.(?:js|css))\?v=[a-f0-9]{12}"', r'\1"', html)
    require("script-src 'self'" in html, "Expected a local script policy")
    html = html.replace("script-src 'self'", "script-src 'unsafe-inline'", 1)
    css_tag = '<link rel="stylesheet" href="style.css">'
    require(html.count(css_tag) == 1, "Expected one local stylesheet")
    css = (DOCS / "style.css").read_text(encoding="utf-8")
    html = html.replace(css_tag, f"<style>{css}</style>")
    for name in ("solver.js", "demo.js", "app.js"):
        tag = f'<script src="{name}"></script>'
        require(html.count(tag) == 1, f"Expected one script tag for {name}")
        code = (DOCS / name).read_text(encoding="utf-8")
        require("</script" not in code.lower(), f"Unsafe inline script in {name}")
        script = f"<script>{code}</script>"
        if name == "app.js":
            safe = content.replace("<", r"\u003c")
            script = f'<script type="application/json" id="local-data">{safe}</script>' + script
        html = html.replace(tag, script)
    return html


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path, help="Local MATLAB ZIP")
    parser.add_argument("--json-only", action="store_true", help="Skip offline HTML")
    args = parser.parse_args()
    with ZipFile(args.archive) as archive:
        payload = convert(archive)
    require(OUTPUT.resolve() == OUTPUT, "Expected a local output directory")
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    content = json.dumps(payload, separators=(",", ":"), allow_nan=False)
    if not OUTPUT.exists() or OUTPUT.read_text(encoding="utf-8") != content:
        with OUTPUT.open("x", encoding="utf-8") as stream:
            stream.write(content)
    print(OUTPUT.relative_to(ROOT).as_posix())
    if not args.json_only:
        require(PAGE.resolve() == PAGE, "Expected a local HTML output file")
        page = standalone(content)
        if PAGE.exists():
            require('id="local-data"' in PAGE.read_text(encoding="utf-8"),
                    "Unexpected file at offline HTML path")
        PAGE.write_text(page, encoding="utf-8")
        print(PAGE.relative_to(ROOT).as_posix())


if __name__ == "__main__":
    main()
