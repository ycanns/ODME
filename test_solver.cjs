"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
require("./docs/solver.js");
require("./docs/demo.js");
const { assign, solve } = globalThis.ODME;

function checkBalance(links, od, flow) {
  assert.equal(flow.length, links.length);
  assert.ok([...flow, ...od.flat()].every(n => n >= 0 && Number.isFinite(n)));
  const residual = new Float64Array(1 + Math.max(...links.flatMap(([, u, v]) => [u, v])));
  links.forEach(([, u, v], e) => {
    residual[u] += flow[e];
    residual[v] -= flow[e];
  });
  od.forEach((row, i) => row.forEach((trips, j) => {
    if (i === j) assert.equal(trips, 0);
    residual[i + 1] -= trips;
    residual[j + 1] += trips;
  }));
  assert.ok(residual.every(n => Math.abs(n) < 1e-7));
}

// Procedural test network · parallel paths via a shared junction
function fixture() {
  const links = [], z = 4;
  const add = (u, v, time) => links.push([links.length + 1, u, v, time, 100]);
  for (let u = 1; u <= z; u++) {
    add(u, u % z + 1, 3);
    add(u, z + 1, 2);
    add(z + 1, u, 2);
  }
  const prior = Array.from({ length: z }, (_, i) =>
    Array.from({ length: z }, (_, j) => i === j ? 0 : (i + 1) * (j + 2) * 4));
  return { links, prior };
}

test("Equilibrium, deterministic solution and input immutability", () => {
  const { links, prior } = fixture();
  const observed = assign({ links, od: prior });
  checkBalance(links, prior, observed);
  const input = { links, prior, observed, missing: [1] };
  const snapshot = JSON.stringify(input);
  const result = solve(input);
  assert.equal(JSON.stringify(input), snapshot);
  checkBalance(links, result.od, result.flow);
  const hidden = observed.slice();
  hidden[0] = 0;
  assert.deepEqual(solve({ ...input, observed: hidden }), result);
  assert.ok(result.imputed[0] > 0);
  assert.deepEqual(result.imputed.slice(1), observed.slice(1));
  assert.equal(result.converged, result.history.at(-1)[0] < 1);
  assert.ok(result.converged || result.history.length === 999);
});

test("Uniform growth on direct links · one-step Cho update", () => {
  const z = 3, growth = 1.1, links = [];
  const prior = Array.from({ length: z }, (_, i) =>
    Array.from({ length: z }, (_, j) => {
      if (i === j) return 0;
      links.push([links.length + 1, i + 1, j + 1, 1, 100]);
      return 100;
    }));
  const observed = assign({ links, od: prior }).map(n => n * growth);
  const r = solve({ links, prior, observed });
  assert.equal(r.history.length, 1);
  const [gap, w] = r.history[0];
  assert.ok(Math.abs(gap - links.length * 0.15 * (growth ** 4 - 1)) < 1e-10);
  assert.ok(w > 0.99 && w < 1);
  links.forEach(([, u, v], e) => {
    const expected = prior[u - 1][v - 1] * (1 + w * (growth - 1));
    assert.ok(Math.abs(r.od[u - 1][v - 1] - expected) < 1e-10);
    assert.ok(Math.abs(r.flow[e] - expected) < 1e-10);
  });
});

test("Invalid OD, observation and link inputs", () => {
  const { links, prior } = fixture();
  const args = { links, prior, observed: Array(links.length).fill(0) };
  assert.throws(() => solve({ ...args, missing: [-1] }), RangeError);
  assert.throws(() => solve({ ...args, observed: [] }), RangeError);
  assert.throws(() => assign({ links: links.slice(0, 1), od: prior }), RangeError);
  prior[0][0] = 1;
  assert.throws(() => solve(args), RangeError);
});

test("Generated square grid · straight roads and balanced flows in all 24 cases", () => {
  const {nodes, links, priors, masks, observed} = makeExample();
  assert.equal(Object.keys(nodes).length, 26);
  assert.equal(links.length, 74);
  for (const [,u,v] of links) {
    if (Math.min(u,v) > 5) {
      assert.ok(nodes[u][0] === nodes[v][0] || nodes[u][1] === nodes[v][1]);
    }
    assert.ok(links.some(([,a,b]) => a === v && b === u));
  }
  for (const prior of Object.values(priors)) {
    for (const missing of [[], ...Object.values(masks)]) {
      const r = solve({links, prior, observed, missing});
      checkBalance(links, r.od, r.flow);
    }
  }
});

const local = path.join(__dirname, "results", "network", "odme-local.json");
test("Optional local scenario checks", { skip: !fs.existsSync(local) }, () => {
  const { links, priors, observations, observed: base, masks } = JSON.parse(fs.readFileSync(local, "utf8"));
  for (const prior of Object.values(priors)) {
    for (const [key, missing] of Object.entries({0: [], ...masks})) {
      const observed = key === "0" ? base : observations[key];
      const r = solve({ links, prior, observed, missing });
      checkBalance(links, r.od, r.flow);
      assert.ok(r.history.every(([gap, w]) => Number.isFinite(gap) && gap >= 0 && w > 0 && w < 1));
      assert.equal(r.converged, r.history.at(-1)[0] < 1);
      assert.ok(r.converged || r.history.length === 999);
    }
  }
});
