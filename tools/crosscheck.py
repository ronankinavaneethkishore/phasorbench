"""Compare CLI output against independent NumPy SVD and complex transforms.

Optional maintainer check. From repository root, run python tools/crosscheck.py
with NumPy installed and Node.js on PATH. No external data is used.
"""
import json
import subprocess
import tempfile
from pathlib import Path
import numpy as np


def verify(hz, rate, count, seed, filename):
    rng = np.random.default_rng(seed)
    t = np.arange(count) / rate
    w = 2 * np.pi * hz * t[:, None]
    theta = np.deg2rad([4, -115, 123]) + rng.normal(0, 0.02, size=3)
    u = np.sqrt(2) * np.array([231., 217., 236.]) * np.cos(w + theta)
    u += rng.normal(0, 0.08, size=u.shape) + np.array([0.2, -3., 0.])
    for h in (3, 5, 7):
        u += rng.uniform(0.1, 7., size=3) * np.cos(h*w + h*theta)
    np.savetxt(filename, np.column_stack([t, u]), comments="", delimiter=",",
               header="time_s,Va,Vb,Vc")
    highest = min(13, int(0.48 * rate / hz))
    harmonics = np.arange(1, highest + 1)
    design = np.column_stack([np.ones(count), np.cos(w*harmonics), np.sin(w*harmonics)])
    fit = np.linalg.lstsq(design, u, rcond=None)[0]
    roots = (fit[1:highest+1] - 1j*fit[highest+1:]) / np.sqrt(2)
    a = np.exp(2j*np.pi/3)
    transform = np.array([[1,a,a**2], [1,a**2,a], [1,1,1]]) / 3
    seq = np.abs(transform @ roots[0])
    expected = 100 * seq[1] / seq[0]
    thd = 100 * np.linalg.norm(roots[1:], axis=0) / np.abs(roots[0])
    residual = np.sqrt(np.mean((u-design @ fit)**2, axis=0))

    def analyse(frequency):
        raw = subprocess.check_output(["node", "cli.js", str(filename), str(frequency)])
        return json.loads(raw)

    fixed = analyse(hz)
    auto = analyse("auto")
    np.testing.assert_allclose(fixed["vufPct"], expected, atol=1e-8, rtol=0)
    for j, name in enumerate(["positive", "negative", "zero"]):
        np.testing.assert_allclose(fixed["sequence"][name]["rms"], seq[j], atol=1e-8, rtol=0)
        phase = fixed["phases"][j]
        np.testing.assert_allclose(phase["harmonics"], np.abs(roots[:, j]), atol=1e-8, rtol=0)
        np.testing.assert_allclose(phase["thdPct"], thd[j], atol=1e-8, rtol=0)
        np.testing.assert_allclose(phase["residualRms"], residual[j], atol=1e-7, rtol=0)
    err = abs(auto["frequencyHz"] - hz)
    assert err < 0.005, (hz, err)
    print(f"{hz:5.2f} Hz | {count:4} samples | VUF {expected:.5f}% | "
          f"auto error {err:.6f} Hz | PASS")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as folder:
        for i, case in enumerate([(46.25, 2400, 913), (49.83, 4000, 1777),
                                  (50, 3200, 640), (59.94, 5000, 2101),
                                  (60, 4800, 965), (63.75, 1350, 420)]):
            verify(*case, 404+i, Path(folder) / "case.csv")
