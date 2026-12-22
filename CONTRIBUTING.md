# Contributing to PhasorBench

A useful first contribution is a small reproducible capture with an independent expected result. Simulation exports are welcome. Include the simulator, sampling rate, signal definition and steps to reproduce. Only share files you have permission to redistribute.

## Local checks

1. Open `index.html` with its `src` folder present.
2. Run `node --test` from the repository root using Node.js 22+.
3. For a numerical change, add a case with a known analytical result. Include the error tolerance and explain why it is reasonable. Run `python tools/crosscheck.py` with NumPy if available.
4. For interface changes, complete [the lab](docs/lab.md) at desktop and phone widths. Check keyboard navigation, CSV rejection, downloads, print preview and the frequency warning. The UI unit tests use stand-ins for browser objects.
5. Run `node tools/bundle.js`. Open the resulting file offline and repeat the default angle exercise. Generated files under `dist/` stay out of Git.

## Review

Please keep a change focused, describe its user benefit and list the checks you actually ran. Include a regression test for each corrected calculation. Changes to conventions or assumptions also need a documentation update. Do not attach student records, credentials, private measurement files or unredacted screenshots.

## Possible contributions

- Add a small anonymised export from a simulator with a stated expected answer.
- Add a timed capture with controlled noise and investigate estimator bias over fewer than ten cycles.
- Improve diagram accessibility and report browser or screen-reader limitations.

These are suggestions. Check existing issues first to avoid duplicating work.
