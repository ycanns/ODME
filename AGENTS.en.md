# ODME contributor guide

[한국어](AGENTS.md) · **English** · [README](README.en.md) · [English simulator](https://ycanns.github.io/ODME/?lang=en) · [한국어 시뮬레이터](https://ycanns.github.io/ODME/?lang=ko)

## Publication scope

- National dashboard — Publish only the viewer, rounded summary metrics and generalized map images in `docs/ktdb/`. Use at least five detectors per area. Keep the national model, research HTML, station-level and OD-pair values, inputs and result files private

- Publish only executable code, instructions, validation methods and aggregate results
- Keep data off GitHub and Pages, including raw, converted and sample files, nodes, links, coordinates, attributes, OD values, counts, estimated outputs and data arrays embedded in code
- Generate a virtual network and inputs at runtime for the default view and distinguish it from the research network
- On the public page, load research inputs only through a local file picker, process them in browser memory, prevent uploads and persistent storage, and restore the virtual network on refresh
- For private offline use, load the research data embedded in `results/network/ODME.html` and keep both that file and `odme-local.json` out of public or shared locations
- Keep the original ZIP, MATLAB research code, MAT inputs, absolute local paths and credentials private
- Store research material in `.private/` and local outputs in `results/`
- Review staged files and embedded data with `git diff --cached --stat` and `git diff --cached` before publishing

## Models and data

| Scope | Files | Behavior to preserve |
|---|---|---|
| Browser | `docs/index.html`, `docs/app.js`, `docs/style.css` | Korean and English views, display and local input handling |
| Virtual network and estimation | `docs/demo.js`, `docs/solver.js` | Generated inputs, five-zone Cho estimation, distinct links for each direction |
| Local preparation | `tools/prepare_local.py` | Private input generated from the original ZIP, excluded from commits |
| Python estimation | `odme.py` | MAT I/O, Cho and experimental TG |
| Routing and assignment | `routes.py` | Shortest paths by origin, all-or-nothing assignment, CPU and CUDA comparisons |
| Batch runner | `scenarios.py` | Declaration order from the two top-level `Scenario_Test.m` scripts, no MATLAB command execution |

- Follow `Cho(partial)/CMODEstimation.m` and `Turnquist & Gur/ODEstimation.m`
- Keep same-named functions from nested folders separate because their updates and stopping rules differ
- Preserve default compatibility behavior for trailing omissions in `MissLink`, left and right objective updates in `minZxt`, the additive TG rule and the absolute value of the signed residual sum
- Isolate experimental fixes with Python’s `--corrected` flag
- Check EMME model coordinates against MATLAB node IDs and use MATLAB attributes for zone connectors

## Validation

- Run `python -m unittest -v`
- For GPU tests, set `$env:ODME_GPU="1"` in PowerShell and rerun the same command
- Run `node test_solver.cjs` and check browser OD estimates, link flows and the stopping rule
- After changing dashboard JS or CSS, run `python tools/version_assets.py` and then `python tools/version_assets.py --check`. Check the title, metrics, OD matrix and network in both languages in a fresh tab and after reloading an existing tab
- With access to the research inputs, follow the [README](README.en.md) batch examples using fresh output directories
  - Compare `Ti` and `fi` separately across single-core, multicore and CUDA runs with a maximum absolute difference threshold of `1e-7`
  - Record agreement across execution modes, reproduction of archived outputs and stopping status separately
  - Preserve run order for repeated TG `Scenario_1` outputs and compare only the final save
  - Exclude TG from empirical findings until reproduction discrepancies are resolved

## Documentation and deployment

- Update both languages together across `README.md` ↔ `README.en.md`, `AGENTS.md` ↔ `AGENTS.en.md` and the dashboard
- Use concise bullets and tables, matching values, units, validation scope and reciprocal language links
- Use blue and neutral tones with text labels for selection and direction
- Deploy GitHub Pages from `docs/` on `main`
- Check the remote commit, deployed revision and live page and solver code
- Check for uploads and persistent storage, then verify that refresh restores the virtual network on the public page and reloads the research network in the private offline file
- On mobile and desktop, open `?lang=ko` and `?lang=en` directly and check language switching, input changes, recalculation, OD direction, link results, clipping and horizontal overflow

## KTDB 247-zone road display

- Default view — Emphasized roads with area means as 2D hexagons or 3D columns. Heights rounded to the nearest 500 person trips per day
- Road strokes — Two-way assigned person trips per day for the selected round. Five fixed width and brightness bands with inclusive lower bounds at 2,000, 10,000, 30,000 and 60,000. Narrower strokes in dense areas
- **Roads only / 도로만 보기** — Off by default. Hide area symbols and their legend. Keep road flows, round, angle and metrics unchanged. Synchronize the main and enlarged views
- Map files — Six states (FW 20 and 100 final, FW 1000 prior and updates 1–3) × four views (2D, default 3D, left and right) × two modes. Use `s{index}-{view}.webp` for the default and `roads-s{index}-{view}.webp` for roads only
- Before publication — Check 48 generalized 1,200×1,020 WebP maps. Exclude metadata and source data. Include both modes in cache versioning. Verify round, angle, enlarged view and layer restoration in both languages on mobile and desktop
- Playback check — FW 1000 loops from prior through updates 1–3, with 3 seconds per round. Preserve the current round and playback state across 2D, 3D and Roads only. Check map, table and metric alignment
- Controls — Pause on round selection. Start paused at the lowest holdout RMSE under reduced motion and allow manual playback. Stop the timer in hidden tabs and on single-map FW 20 and 100 runs
