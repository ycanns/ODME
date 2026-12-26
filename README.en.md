# ODME · Origin–destination matrix estimation

[한국어](README.md) · **English** · [Contributor guide](AGENTS.en.md)

**[Open English simulator](https://ycanns.github.io/ODME/?lang=en)** · [한국어 시뮬레이터 열기](https://ycanns.github.io/ODME/?lang=ko)

**[KTDB national dashboard](https://ycanns.github.io/ODME/ktdb/?lang=en)** · [전국망 한국어 대시보드](https://ycanns.github.io/ODME/ktdb/?lang=ko)

- **National network** — Validation RMSE and traffic assignment convergence by OD update for 247 KTDB zones
- **Map** — Thicker, brighter roads for higher two-way assigned person trips. Five fixed flow bands across rounds. 2D hexagons and 3D columns show the mean per site across 5–30 detectors per area
- **Roads only** — Hide or restore area symbols in the main or enlarged view while keeping the selected round and 3D angle
- **Autoplay** — FW 1000 loops from the prior OD through updates 1–3, with 3 seconds per round. Maps and metrics advance together in 2D, 3D and Roads only
- **Pause and play** — Select a round to pause. Reduced motion starts paused at the lowest holdout RMSE. FW 20 and 100 show only the final map
- **Interpretation** — Person trips compared directly with vehicle counts. Holdout sites used for round selection

- **Goal** — Estimate trips between zones from observed link counts and a prior origin–destination (OD) matrix
- **Public simulator** — Run the Cho model on a virtual network and inputs generated in the browser
- **Original research network** — Prepare locally from your own copy of the original ZIP
- **Public scope** — Code, documentation and aggregate validation results only, with no research or sample data files

## Using the simulator

| Mode | How to start | On refresh |
|---|---|---|
| Public demo | Open the [simulator](https://ycanns.github.io/ODME/?lang=en) | Start with the virtual network |
| Local research input | Choose the local `odme-local.json` in the public page’s file picker | Clear the imported data from memory and return to the virtual network |
| Offline research network | Open `ODME.html` on your computer | Reload the research network embedded in the file |

1. **Choose inputs** — Combine four prior OD levels (5%, 10%, 20%, 30%) with six missing count rates (0% to 50% in 10 percentage point steps)
2. **Compare OD matrices** — Switch between prior, estimate, change and reference for 20 directional pairs, with origins in rows and destinations in columns
3. **Inspect the network** — Switch between assigned volume, observed volume and volume-to-capacity ratio, then compare both directions of a road segment
4. **Interpret results** — Check OD error and stopping status separately and distinguish imputed volumes from observations

### Virtual and research networks

- Shared scale — Five zones, 21 road nodes, 64 directed road links and 10 zone connectors
- Virtual network — Generated square road grid and synthetic demand, with prior OD perturbations of up to ±5%, ±10%, ±20% or ±30%
- Research network — EMME model coordinates from `BasicNetworks.prn` and node IDs, directions, free-flow times and capacities from `Network.mat`
- Coordinates — Relative positions in the model, with no confirmed city or geographic coordinate system
- Missing percentages — Nominal rates across 64 directed road links, with small deviations due to whole-link counts
- Research network combinations — 20 standard Cho cases with missing counts and four additional full-observation comparisons
- Outside the browser’s scope — Combined missing count and measurement error cases #47 and #48, and Turnquist & Gur (TG)
- Browser validation — All 20 standard missing-count cases on the research network reproduced archived MATLAB OD matrices and link volumes in Chrome, with maximum absolute differences below `1e-7`

## Prepare the research network from the original ZIP

- Prerequisites — Local repository copy, PowerShell in the project root, Python 3.12 as the tested version
- Input — Your copy of `ODME_all_code.zip`, with no manual extraction required
- Example path — Original ZIP stored locally in `.private/`

~~~powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python tools/prepare_local.py ".private/ODME_all_code.zip"
~~~

- `results/network/odme-local.json` — Local input for the public page, processed in browser memory without uploading to a server
- `results/network/ODME.html` — Offline page containing research data, for private use only
- JSON only — Add `--json-only` to the preparation command
- Before switching archives — Move existing outputs to a separate private folder

## Python estimation and validation

- Separate local execution — CPU or NVIDIA GPU, with MATLAB-compatible MAT input and output
- Browser solver check — Run `node test_solver.cjs` with Node.js in the project root
- Default check — Independent three-zone synthetic example when no input directory is supplied
- First run — Includes compilation time for Numba and any selected CUDA kernels

~~~powershell
python odme.py --workers 4
python -m unittest -v
~~~

### Optional NVIDIA GPU setup

~~~powershell
python -m pip install "cupy-cuda12x[ctk]==14.3.0"
python odme.py --workers 4 --gpu --output results/demo.mat
$env:ODME_GPU="1"
python -m unittest -v
~~~

- CUDA path conflicts — Clear an old path in the current PowerShell session with `$env:CUDA_PATH=$null`
- CPU — Numba parallelization across origins for shortest paths and all-or-nothing assignment
- CUDA — Shortest paths by origin and Cho link costs, with TG link costs on the CPU to limit rounding differences
- Both models — CPU assignment and line search, possible GPU transfer overhead on small networks, speedup unmeasured

### Original scenarios · Single and batch runs

- **Python batch preparation** — Extract the top-level `Cho(partial)` and `Turnquist & Gur` folders into `.private/src/`
- Choose a fresh output file or directory for each run and omit `--gpu` for CPU-only execution

~~~powershell
python odme.py ".private/src/Cho(partial)" --prior 5_OD.mat --volume MissingVolume10_.mat --sub MissingVolume10_SN.mat --workers 4 --gpu --output results/cho2.mat
python scenarios.py ".private/src/Cho(partial)" results/cho_1 --workers 1
python scenarios.py ".private/src/Cho(partial)" results/cho_4 --workers 4
python scenarios.py ".private/src/Cho(partial)" results/cho_cuda --workers 4 --gpu
python scenarios.py ".private/src/Turnquist & Gur" results/tg_cuda --workers 4 --gpu
~~~

- Single-run models — Default `--model cho` or experimental `--model tg`
- Batch runs — Parse only the `load` and `save` declarations in the top-level `Scenario_Test.m` scripts, producing numbered MAT files and `summary.csv`
- Outside the port’s scope — Same-named functions in nested directories and the 64-link `Test2`, `LUBs` and `SMODEstimation` experiments

| MAT variable | Input or output |
|---|---|
| `Network` | Link ID, start node, end node, free-flow time and capacity, with one-based nodes and zones first |
| `ITT_2` | Prior Z × Z OD matrix, zero diagonal |
| `OberV` | Nonnegative counts in link order, original default filename `ObervedVolume.mat`, adjusted values on output |
| `Network_SN` | Optional subnetwork retaining original link IDs, observed counts in column six |
| `ITT_1` | Reference OD for evaluation, required for batch scoring, excluded from estimation |
| `Ti`, `fi` | Estimated OD matrix and assigned link volumes |
| `history`, `converged` | Absolute sum of signed cost differences before each update and update weight, plus the original stopping flag |
| `Matrix_RMSE` | Root mean square OD error excluding intrazonal trips |

### Comparison with archived results · Python

| Model | Runs | Both archived `Ti` and `fi` reproduced | Original stopping rule met |
|---|---:|---:|---:|
| Cho(partial) · CMODEstimation | 22 | 22/22 | 21/22 |
| Turnquist & Gur · ODEstimation | 48 | 14/43 | 0/48 |

- Comparison basis — MATLAB results saved in the ZIP versus Python outputs, with separate validation for browser calculations
- Execution modes — Maximum absolute differences below `1e-7` across single-core, four-core and four-core plus RTX 3080 Ti runs for all 70 cases
- Cho — Maximum absolute differences from archived outputs at most `2.28e-12` for OD and `4.55e-12` for link volumes, with case #47 reaching the 999-iteration limit
- **Experimental TG** — Five comparisons unavailable due to repeated saves of `Scenario_1`, unexplained differences in 29 of 43 comparable cases, all 48 runs reaching the 99-iteration limit

### Calculation and interpretation

- BPR travel costs → Dijkstra shortest paths → all-or-nothing assignment → 100 initial Frank–Wolfe iterations → joint updates of OD and link flows
- Default compatibility mode — Original value reuse in `minZxt`, trailing link handling in `MissLink` for sorted links and the additive rule in the top-level TG `findVij`
- Python `--corrected` — Update objective values at the corresponding positions during golden-section search and use the full difference between link ID sets
- Both modes — Denominator floor of `1e-12`, with possible cancellation of positive and negative cost differences before taking the absolute value of their sum
