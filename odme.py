"""OD matrix estimation from MATLAB scenario inputs."""
import argparse
from pathlib import Path
import numpy as np
from numba import njit, set_num_threads, config
from scipy.io import loadmat, savemat
from routes import Graph, assign


@njit(cache=True)
def objective(w, x, y, t, cap, target, od, v):
    total = 0.
    for i in range(len(x)):
        f = (1-w)*x[i] + w*y[i]
        total += t[i]*f*(1+.03*(f/cap[i])**4)
    benefit = 0.
    for i in range(len(od)):
        for j in range(len(od)):
            benefit += target[i,j]*((1-w)*od[i,j]+w*v[i,j])
    return total - benefit


@njit(cache=True)
def search(x, y, t, cap, target, od, v, tol, legacy, tg=False):
    r = (np.sqrt(5.)-1)/(np.sqrt(5.)+1)
    a, b = 0., 1.
    width = 1.
    left, right = r, 1-r
    lo = objective(left, x, y, t, cap, target, od, v)
    hi = objective(right, x, y, t, cap, target, od, v)
    while abs(b-a) > tol:
        width *= 1-r
        if lo > hi:
            a = left
            midpoint = a + width/2
            left = right
            if not legacy:
                lo = hi
            right = b-r*width
            hi = objective(right, x, y, t, cap, target, od, v)
        else:
            b = right
            midpoint = a + width/2
            # Original TG minZxt overwrites STLO before copying it to STRO.
            if tg and width/2 <= .1:
                left = midpoint
                lo = objective(left, x, y, t, cap, target, od, v)
            right = left
            if not legacy:
                hi = lo
            left = a+r*width
            lo = objective(left, x, y, t, cap, target, od, v)
        if width < 1e-15:
            break
    return midpoint if tg else (a+b)/2


@njit(cache=True)
def fw_step(x, y, t, cap):
    a, b = 0., 1.
    r = (np.sqrt(5.)-1)/2
    while b-a > .0001:
        left, right = a+(1-r)*(b-a), a+r*(b-a)
        lo, hi = 0., 0.
        for i in range(len(x)):
            f = x[i]+left*(y[i]-x[i])
            lo += t[i]*f*(1+.03*(f/cap[i])**4)
            f = x[i]+right*(y[i]-x[i])
            hi += t[i]*f*(1+.03*(f/cap[i])**4)
        if lo <= hi:
            b = right
        else:
            a = left
    return (a+b)/2


def impute(links, sub, observed, flow, free, target, gpu, corrected):
    # CMODEstimation: adjust bounds in row-major OD order.
    small = Graph(sub, len(free), gpu)
    sf = small.paths()[0]
    st = small.paths(sub[:, 5])[0]
    missing = ~np.isin(links[:, 0], sub[:, 0])
    # MissLink.m stops scanning at the last subnetwork row, then checks
    # only the final base row. Preserve this quirk for archived runs.
    if not corrected and np.all(np.diff(links[:, 0]) > 0) and np.all(np.diff(sub[:, 0]) > 0):
        missing[:-1] &= links[:-1, 0] < sub[-2, 0] if len(sub) > 1 else False
    if not np.isin(sub[:, 0], links[:, 0]).all():
        raise ValueError("Unknown subnetwork link ID")
    x = flow[missing].copy()
    upper, lower = np.full_like(x, observed.max()), np.zeros_like(x)
    for i, j in np.argwhere(np.isfinite(sf) & (st > target)):
        if sf[i, j] > free[i, j]:
            x = upper = np.minimum(upper, x)
        else:
            x = lower = np.maximum(lower, x)
    observed[missing] = (upper+lower)/2


def estimate(links, prior, observed, *, model="cho", gpu=False, workers=4,
             sub=None, corrected=False, steps=None, fw=100):
    set_num_threads(min(workers, config.NUMBA_NUM_THREADS))
    links, od, obs = [np.array(a, dtype=float, copy=True) for a in (links, prior, observed)]
    obs = obs.ravel()
    z = len(od)
    if (z < 2 or od.shape != (z, z) or len(obs) != len(links)
            or not np.isfinite(od).all() or not np.isfinite(obs).all()
            or np.any(od < 0) or np.any(obs < 0) or np.any(od.diagonal())):
        raise ValueError("Expected nonnegative observations and square OD with zero diagonal")
    if model not in ("cho", "tg") or fw < 0 or (steps is not None and steps < 1):
        raise ValueError("Invalid model or iteration count")
    graph = Graph(links, z, gpu, host_cost=model == "tg")
    free, pred = graph.paths()
    if not np.isfinite(free).all():
        raise ValueError("Unreachable zone pair in base network")
    t, cap = links[:, 3].copy(), links[:, 4].copy()
    x = assign(graph.src, pred, od)
    for _ in range(fw):
        _, pred = graph.paths(x)
        y = assign(graph.src, pred, od)
        w = fw_step(x, y, t, cap)
        x += w*(y-x)
    target = graph.paths(obs)[0]
    if sub is not None:
        sub = np.asarray(sub, dtype=float)
        if model != "cho" or sub.ndim != 2 or sub.shape[1] < 6 or not (
                np.isfinite(sub[:, 5]).all() and (sub[:, 5] >= 0).all()):
            raise ValueError("Expected Cho subnetwork with observed volume in column six")
        impute(links, sub, obs, x, free, target, gpu, corrected)
        target = graph.paths(obs)[0]
    cho = model == "cho"
    history = []
    for _ in range(steps or (999 if cho else 99)):
        cost, pred = graph.paths(x)
        active = target > cost
        den = np.maximum(cost-free, 1e-12)
        v = np.zeros_like(od)
        if cho:
            v[active] = od[active]*((target-free)[active]/den[active])**.25
        else:
            v[active] = od[active] + 2*(target-cost)[active]/den[active]
        y = assign(graph.src, pred, v)
        w = search(x, y, t, cap, target, od, v,
                   .002 if cho else 1e-6, cho and not corrected, not cho and not corrected)
        x = (1-w)*x + w*y
        od = (1-w)*od + w*v
        gap = abs(np.sum(target-cost))
        history.append((gap, w))
        if gap < (1 if cho else .01):
            break
    if not (np.isfinite(od).all() and np.isfinite(x).all()):
        raise ArithmeticError("Nonfinite solution")
    return dict(Ti=od, fi=x[:, None], history=np.array(history),
                OberV=obs[:, None], converged=gap < (1 if cho else .01))


def read_case(folder, prior, volume, sub=None):
    data = loadmat(folder/"Network.mat")
    data.update(loadmat(folder/prior))
    data.update(loadmat(folder/volume))
    sn = loadmat(folder/sub)["Network_SN"] if sub else None
    return data["Network"], data["ITT_2"], data["OberV"], sn, data.get("ITT_1")


def demo():
    """Procedural three-zone example, independent of the archive."""
    links, counts = [], []
    prior = np.zeros((3, 3))
    for direction in (1, -1):
        for length in (1, 2):
            for start in range(3-length):
                u, v = start, start+length
                if direction < 0:
                    u, v = v, u
                links.append([len(links)+1, u+1, v+1, 3*length-1, 100])
                prior[u, v] = 20 + (u+1)*5 + (v+1)*10
                counts.append(0 if length == 2 else 100+10*direction+start*5)
    return np.array(links), prior, counts, None, None


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("folder", type=Path, nargs="?")
    p.add_argument("--prior", default="5_OD.mat")
    p.add_argument("--volume", default="ObervedVolume.mat")
    p.add_argument("--sub")
    p.add_argument("--workers", type=int, default=4)
    p.add_argument("--gpu", action="store_true")
    p.add_argument("--corrected", action="store_true")
    p.add_argument("--model", choices=["cho", "tg"], default="cho")
    p.add_argument("--output", type=Path)
    a = p.parse_args()
    net, od, obs, sn, truth = read_case(a.folder, a.prior, a.volume, a.sub) if a.folder else demo()
    result = estimate(net, od, obs, model=a.model, gpu=a.gpu, workers=a.workers,
                      sub=sn, corrected=a.corrected)
    print(result["Ti"], "iterations", len(result["history"]), "converged", result["converged"])
    if truth is not None:
        result["Matrix_RMSE"] = np.sqrt(np.sum((result["Ti"]-truth)**2)/(od.size-len(od)))
        print("OD RMSE", result["Matrix_RMSE"])
    if a.output:
        a.output.parent.mkdir(parents=True, exist_ok=True)
        with a.output.open("xb") as stream:
            savemat(stream, result)
