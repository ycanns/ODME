import os
import unittest
import numpy as np
from odme import demo, estimate
from routes import Graph, assign


class Tests(unittest.TestCase):
    def test_paths(self):
        net, od, *_ = demo()
        g = Graph(net.astype(float), 3, False)
        d, p = g.paths()
        np.testing.assert_equal(d, [[0,2,4],[2,0,2],[4,2,0]])
        np.testing.assert_equal(assign(g.src, p, od.astype(float)), [100,110,0,75,80,0])

    def test_parallel(self):
        for model in ("cho", "tg"):
            case = demo()[:3]
            r = estimate(*case, model=model, workers=1)
            if model == "cho":
                self.assertAlmostEqual(r["Ti"][0, 2], 64.64114529, places=6)
            for gpu in ([False, True] if os.getenv("ODME_GPU") == "1" else [False]):
                other = estimate(*case, model=model, workers=4, gpu=gpu)
                for k in ("Ti", "fi"):
                    np.testing.assert_allclose(r[k], other[k], atol=1e-8, rtol=0)

    def test_invalid(self):
        net, od, obs, *_ = demo()
        with self.assertRaises(ValueError):
            estimate(net[:3], od, obs[:3])
        net[0, 4] = 0
        with self.assertRaises(ValueError):
            estimate(net, od, obs)

    def test_corrected(self):
        net, od, obs, *_ = demo()
        sn = np.column_stack([net, obs])[[0,1,3,4]]
        r = estimate(net, od, obs, sub=sn, corrected=True)
        self.assertTrue(np.isfinite(r["Ti"]).all())
        np.testing.assert_equal(np.diag(r["Ti"]), 0)
