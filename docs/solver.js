// Cho(partial) · browser implementation of odme.py and routes.py
(() => {
  "use strict";

  const nonnegative = n => Number.isFinite(n) && n >= 0;
  const positive = n => Number.isFinite(n) && n > 0;
  const validID = n => Number.isSafeInteger(n) && n > 0;
  const fourth = x => (x * x) * (x * x);

  function validate(links, prior, observed, missing) {
    const ids = new Set();
    for (const [id, u, v, t, c] of links) {
      if (!validID(id) || ids.has(id) || !validID(u) || !validID(v) ||
          !positive(t) || !positive(c)) throw new RangeError("Invalid network");
      ids.add(id);
    }
    if (!ids.size || missing.some(id => !ids.has(id)) || new Set(missing).size >= ids.size)
      throw new RangeError("Invalid link mask");
    if (prior.length < 2 || prior.some((row, i) =>
      row.length !== prior.length || row[i] !== 0 || !row.every(nonnegative)))
      throw new RangeError("Invalid OD matrix");
    if (observed.length !== links.length || !observed.every(nonnegative))
      throw new RangeError("Invalid observed volumes");
  }

  function network(links, z) {
    const count = links.reduce((n, [, u, v]) => Math.max(n, u, v), z);
    const outgoing = Array.from({ length: count }, () => []);
    const times = new Float64Array(links.length);
    links.forEach(([, u], e) => outgoing[u - 1].push(e));
    const pred = Array.from({ length: z }, () => new Int32Array(count));
    const dist = new Float64Array(count);
    const seen = new Uint8Array(count);

    // Dijkstra trees · first node in ID order on equal cost
    function paths(flow) {
      const cost = new Float64Array(z * z);
      for (let e = 0; e < links.length; e++) {
        const t = links[e][3];
        times[e] = flow ? t * (1 + 0.15 * (flow[e] / links[e][4]) ** 4) : t;
      }
      for (let i = 0; i < z; i++) {
        dist.fill(Infinity);
        dist[i] = 0;
        pred[i].fill(-1);
        seen.fill(0);
        for (;;) {
          let u = -1, best = Infinity;
          for (let j = 0; j < count; j++) {
            if (!seen[j] && dist[j] < best) {
              u = j;
              best = dist[j];
            }
          }
          if (u < 0) break;
          seen[u] = 1;
          for (const e of outgoing[u]) {
            const v = links[e][2] - 1;
            if (best + times[e] < dist[v]) {
              dist[v] = best + times[e];
              pred[i][v] = e;
            }
          }
        }
        cost.set(dist.subarray(0, z), i * z);
      }
      return cost;
    }

    // All-or-nothing loading on the latest trees · origin-wise sum
    function assign(od) {
      const flow = new Float64Array(links.length);
      const local = new Float64Array(links.length);
      for (let i = 0; i < z; i++) {
        local.fill(0);
        for (let j = 0; j < z; j++) {
          let v = j;
          while (v !== i) {
            const e = pred[i][v];
            if (e < 0) throw new RangeError("Unreachable zone pair");
            local[e] += od[i * z + j];
            v = links[e][1] - 1;
          }
        }
        for (let e = 0; e < flow.length; e++) flow[e] += local[e];
      }
      return flow;
    }
    return { paths, assign };
  }

  function integral(link, f) {
    return link[3] * f * (1 + 0.03 * fourth(f / link[4]));
  }

  function fwStep(links, x, y) {
    const r = (Math.sqrt(5) - 1) / 2;
    let a = 0, b = 1;
    while (b - a > 0.0001) {
      const left = a + (1 - r) * (b - a), right = a + r * (b - a);
      let lo = 0, hi = 0;
      for (let e = 0; e < links.length; e++) {
        const d = y[e] - x[e];
        lo += integral(links[e], x[e] + left * d);
        hi += integral(links[e], x[e] + right * d);
      }
      if (lo <= hi) b = right;
      else a = left;
    }
    return (a + b) / 2;
  }

  function impute(links, mask, obs, flow, free, target, z) {
    const sub = links.filter(([id]) => !mask.has(id));
    const small = network(sub, z);
    const sf = small.paths();
    const st = small.paths(obs.filter((_, e) => !mask.has(links[e][0])));
    const max = Math.max(...obs);
    const sorted = links.every(([id], i) => !i || links[i - 1][0] < id);
    // MissLink.m · last base row only after the penultimate subnetwork ID
    const cutoff = sub.length > 1 ? sub[sub.length - 2][0] : -Infinity;
    links.forEach(([id], e) => {
      if (!mask.has(id) || (sorted && e < links.length - 1 && id >= cutoff)) return;
      let x = flow[e], upper = max, lower = 0;
      for (let k = 0; k < sf.length; k++) {
        if (!Number.isFinite(sf[k]) || st[k] <= target[k]) continue;
        if (sf[k] > free[k]) x = upper = Math.min(upper, x);
        else x = lower = Math.max(lower, x);
      }
      obs[e] = (upper + lower) / 2;
    });
  }

  function choStep(links, x, y, target, od, v) {
    function objective(w) {
      let total = 0, benefit = 0;
      for (let e = 0; e < x.length; e++)
        total += integral(links[e], (1 - w) * x[e] + w * y[e]);
      for (let k = 0; k < od.length; k++)
        benefit += target[k] * ((1 - w) * od[k] + w * v[k]);
      return total - benefit;
    }
    // minZxt.m · original one-sided objective refresh
    const r = (Math.sqrt(5) - 1) / (Math.sqrt(5) + 1);
    let a = 0, b = 1, width = 1, left = r, right = 1 - r;
    let lo = objective(left), hi = objective(right);
    while (Math.abs(b - a) > 0.002) {
      width *= 1 - r;
      if (lo > hi) {
        a = left;
        left = right;
        right = b - r * width;
        hi = objective(right);
      } else {
        b = right;
        right = left;
        left = a + r * width;
        lo = objective(left);
      }
    }
    return (a + b) / 2;
  }

  function equilibrium(links, graph, od, steps) {
    const free = graph.paths();
    const flow = graph.assign(od);
    for (let n = 0; n < steps; n++) {
      graph.paths(flow);
      const y = graph.assign(od);
      const w = fwStep(links, flow, y);
      for (let e = 0; e < flow.length; e++) flow[e] += w * (y[e] - flow[e]);
    }
    return { free, flow };
  }

  function assign({ links, od }) {
    validate(links, od, new Float64Array(links.length), []);
    const graph = network(links, od.length);
    const { flow } = equilibrium(links, graph, od.flat(), 300);
    if (!flow.every(nonnegative)) throw new RangeError("Nonfinite assignment");
    return Array.from(flow);
  }

  function solve({ links, prior, observed, missing = [] }) {
    validate(links, prior, observed, missing);
    const z = prior.length, mask = new Set(missing);
    const obs = Array.from(observed, (x, e) => mask.has(links[e][0]) ? 0 : x);
    const od = prior.flat();
    const graph = network(links, z);
    const { free, flow } = equilibrium(links, graph, od, 100);
    let target = graph.paths(obs);
    if (mask.size) {
      impute(links, mask, obs, flow, free, target, z);
      target = graph.paths(obs);
    }
    const history = [], v = new Float64Array(od.length);
    let converged = false;
    for (let n = 0; n < 999; n++) {
      const cost = graph.paths(flow);
      let residual = 0;
      for (let k = 0; k < od.length; k++) {
        const den = Math.max(cost[k] - free[k], 1e-12);
        v[k] = target[k] > cost[k] ? od[k] * ((target[k] - free[k]) / den) ** 0.25 : 0;
        residual += target[k] - cost[k];
      }
      const y = graph.assign(v);
      const w = choStep(links, flow, y, target, od, v);
      for (let e = 0; e < flow.length; e++) flow[e] = (1 - w) * flow[e] + w * y[e];
      for (let k = 0; k < od.length; k++) od[k] = (1 - w) * od[k] + w * v[k];
      const gap = Math.abs(residual);
      if (!Number.isFinite(gap)) throw new RangeError("Nonfinite costs");
      history.push([gap, w]);
      converged = gap < 1;
      if (converged) break;
    }
    if (!flow.every(nonnegative) || !od.every(nonnegative))
      throw new RangeError("Nonfinite solution");
    return {
      od: prior.map((_, i) => od.slice(i * z, (i + 1) * z)),
      flow: Array.from(flow), history, converged, imputed: Array.from(obs)
    };
  }

  globalThis.ODME = { assign, solve };
})();
