"""Replay scenario declarations without executing MATLAB or overwriting repeated names."""
import argparse
import csv
import re
from pathlib import Path
import numpy as np
from scipy.io import loadmat, savemat
from odme import estimate, read_case


def cases(folder):
    loads = []
    for line in (folder/"Scenario_Test.m").read_text(errors="replace").splitlines():
        match = re.fullmatch(r"load ([\w+&.-]+\.mat)", line.strip())
        if match:
            name = match[1]
            if name == "Network.mat":
                loads = []
            else:
                loads.append(name)
        saved = re.fullmatch(r"save (Scenario_#?\d+) (Ti|newTi)", line.strip())
        if saved:
            volume, *sub, prior = loads
            yield saved[1], saved[2], prior, volume, sub[0] if sub else None


def run(folder, output, workers, gpu):
    jobs = list(cases(folder))
    if not jobs:
        raise ValueError("No supported scenario declarations")
    last = {job[0]: i for i, job in enumerate(jobs, 1)}
    output.mkdir(parents=True, exist_ok=False)
    with (output/"summary.csv").open("w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["run", "source", "prior", "volume", "iterations", "converged",
                         "od_rmse", "max_od_delta", "max_flow_delta"])
        for i, (name, key, prior, volume, sub) in enumerate(jobs, 1):
            net, od, obs, sn, truth = read_case(folder, prior, volume, sub)
            r = estimate(net, od, obs, model="cho" if key == "Ti" else "tg",
                         sub=sn, workers=workers, gpu=gpu)
            rmse = np.linalg.norm(r["Ti"]-truth)/np.sqrt(od.size-len(od))
            savemat(output/f"{i:02}_{name}.mat", dict(r, Matrix_RMSE=rmse))
            errors = []
            for suffix, var, out in [("", key, "Ti"), ("_(assigned_Volme)", "fi", "fi")]:
                path = folder/(name+suffix+".mat")
                old = loadmat(path).get(var) if last[name] == i and path.exists() else None
                errors.append(np.max(abs(r[out]-old)) if old is not None else "")
            writer.writerow([i, name, prior, volume, len(r["history"]), r["converged"],
                             rmse, *errors])
            f.flush()


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("folder", type=Path)
    p.add_argument("output", type=Path)
    p.add_argument("--workers", type=int, default=4)
    p.add_argument("--gpu", action="store_true")
    a = p.parse_args()
    run(a.folder, a.output, a.workers, a.gpu)
