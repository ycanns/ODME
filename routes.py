"""Directed shortest paths and deterministic all-or-nothing loading."""
import numpy as np
from numba import njit, prange


@njit(parallel=True, cache=True)
def trees(offset, dest, edge, cost, z):
    n = len(offset) - 1
    dist = np.full((z, n), np.inf)
    pred = np.full((z, n), -1, np.int32)
    for i in prange(z):
        seen = np.zeros(n, np.bool_)
        dist[i, i] = 0.
        for _ in range(n):
            best = np.inf
            u = -1
            for j in range(n):
                if not seen[j] and dist[i, j] < best:
                    u, best = j, dist[i, j]
            if u < 0:
                break
            seen[u] = True
            for k in range(offset[u], offset[u+1]):
                v, e = dest[k], edge[k]
                if best + cost[e] < dist[i, v]:
                    dist[i, v] = best + cost[e]
                    pred[i, v] = e
    return dist[:, :z].copy(), pred


@njit(parallel=True, cache=True)
def assign(src, pred, od):
    z = len(od)
    flow = np.zeros((z, len(src)))
    for i in prange(z):
        for j in range(z):
            v = j
            while v != i:
                e = pred[i, v]
                if e < 0:
                    break
                flow[i, e] += od[i, j]
                v = src[e]
    return flow.sum(axis=0)


CUDA = r'''
extern "C" __global__ void shortest(int n, int z, const int *offset,
    const int *dest, const int *edge, const double *cost,
    double *dist, int *pred, unsigned char *seen) {
    int i = blockDim.x * blockIdx.x + threadIdx.x;
    if (i >= z) return;
    long long start = (long long)i*n;
    dist += start;
    pred += start;
    seen += start;
    dist[i] = 0.;
    for (int step=0; step<n; ++step) {
        double best = 1.7976931348623157e308;
        int u = -1;
        for (int j=0; j<n; ++j)
            if (!seen[j] && dist[j]<best) {
                best=dist[j];
                u=j;
            }
        if (u<0) break;
        seen[u]=1;
        for (int k=offset[u]; k<offset[u+1]; ++k) {
            int v=dest[k], e=edge[k];
            if (best+cost[e]<dist[v]) {
                dist[v]=best+cost[e];
                pred[v]=e;
            }
        }
    }
}
'''


class Graph:
    def __init__(self, links, z, gpu, host_cost=False):
        if (links.ndim != 2 or links.shape[1] < 5 or not len(links)
                or not np.isfinite(links[:, :5]).all()
                or np.any(links[:, 1:5] <= 0)
                or np.any(links[:, 1:3] % 1)
                or len(np.unique(links[:, 0])) != len(links)):
            raise ValueError("Invalid links or duplicate link ID")
        self.z = z
        self.src, dst = links[:, 1:3].astype(np.int32).T - 1
        self.n = max(z, 1 + int(max(self.src.max(), dst.max())))
        order = np.argsort(self.src, kind="stable").astype(np.int32)
        offsets = np.searchsorted(self.src[order], np.arange(self.n+1)).astype(np.int32)
        self.args = (offsets, dst[order], order)
        self.t, self.cap = links[:, 3].copy(), links[:, 4].copy()
        self.gpu = gpu
        self.host_cost = host_cost
        if gpu:
            import cupy as cp
            self.kernel = cp.RawKernel(CUDA, "shortest")
            self.args = tuple(map(cp.asarray, self.args))
            if not host_cost:
                self.t, self.cap = cp.asarray(self.t), cp.asarray(self.cap)
            self.d = cp.empty((z, self.n), cp.float64)
            self.p = cp.empty_like(self.d, dtype=cp.int32)
            self.seen = cp.empty_like(self.d, dtype=cp.uint8)

    def paths(self, flow=None):
        if not self.gpu:
            cost = self.t if flow is None else self.t*(1+.15*(flow/self.cap)**4)
            return trees(*self.args, cost, self.z)
        import cupy as cp
        if self.host_cost:
            # TG branches on tiny cost differences. Use the CPU power implementation.
            cost = cp.asarray(self.t if flow is None else self.t*(1+.15*(flow/self.cap)**4))
        else:
            cost = self.t if flow is None else self.t*(1+.15*(cp.asarray(flow)/self.cap)**4)
        self.d.fill(cp.inf)
        self.p.fill(-1)
        self.seen.fill(0)
        self.kernel(((self.z+63)//64,), (64,), (np.int32(self.n), np.int32(self.z),
                    *self.args, cost, self.d, self.p, self.seen))
        return self.d[:, :self.z].get(), self.p.get()
