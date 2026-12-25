// Generated teaching example only. No research records or precomputed results.
globalThis.makeExample = function makeExample() {
  "use strict";
  const nodes = {}, links = [], priors = {}, masks = {};
  let seed = 2;
  const random = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
  const grid = Array.from({length: 5}, () => []);
  function street(u, v, connector = false) {
    for (const [from, to] of [[u, v], [v, u]]) {
      const time = connector ? 1 : 6 + Math.floor(random() * 6);
      const capacity = connector ? 8000 : Math.round(1300 + random() * 1600);
      links.push([links.length + 1, from, to, time, capacity]);
    }
  }
  // Square teaching grid, with one uninterrupted span on each outer side.
  let next = 6;
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      if ((r-2)**2 + (c-2)**2 === 4) continue;
      grid[r][c] = next;
      nodes[next++] = [c * 10, (4 - r) * 10];
    }
  }
  function connect(row) {
    const ids = row.filter(Boolean);
    ids.slice(1).forEach((v,i) => street(ids[i], v));
  }
  grid.forEach(connect);
  for (let c=0; c<5; c++) connect(grid.map(row=>row[c]));
  for (let i = 0; i < 5; i++) {
    const r = i < 2 ? 0 : i === 2 ? 2 : 4;
    const road = grid[r][i === 2 ? 2 : i === 0 || i === 3 ? 0 : 4];
    const [x, y] = nodes[road];
    nodes[i + 1] = [x + (x === 0 ? -4 : 4), y + (i < 2 ? 4 : -4)];
    street(i + 1, road, true);
  }
  const truth = Array.from({ length: 5 }, (_, i) =>
    Array.from({ length: 5 }, (_, j) => i === j ? 0 : Math.round(650 + random() * 1450)));
  const observed = ODME.assign({links, od: truth});
  const error = truth.map(row => row.map(() => 2 * random() - 1));
  for (const level of [5, 10, 20, 30]) {
    priors[level] = truth.map((row, i) =>
      row.map((value, j) => Math.round(value * (1 + error[i][j] * level / 100))));
  }
  const roadIDs = links.filter(([,u,v]) => Math.min(u,v) > 5).map(([k]) => k);
  for (let i = roadIDs.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [roadIDs[i], roadIDs[j]] = [roadIDs[j], roadIDs[i]];
  }
  for (let level = 10; level <= 50; level += 10)
    masks[level] = roadIDs.slice(0, Math.round(roadIDs.length * level / 100));
  return {nodes, links, truth, observed, priors, masks};
};
