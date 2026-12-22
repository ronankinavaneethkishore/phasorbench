# PhasorBench

[Repository](https://github.com/ronankinavaneethkishore/phasorbench) · [Author profile](https://github.com/ronankinavaneethkishore) · [Validation notes](docs/method.md) · [MIT licence](LICENSE)

**Why can all three meters show 230 V while the system is unbalanced?** Shift phase B by 12° and the negative-sequence voltage becomes about 7% of the positive-sequence voltage. PhasorBench lets you try that experiment, inspect the waveforms and run the same measurements on a CSV.

![Calculated example showing 230 V on all phases, B at minus 108 degrees, and a voltage unbalance factor of 7.00 percent](docs/angle-example.png)

## Reproduce a measurement regression

Choose **Short dip**. Only B drops from 230 V to 138 V during cycles 4–6. The cycle screen isolates the 60–120 ms interval. Use **Cycle CSV** for the per-cycle values. For automated testing, run `node verify.js` to compare six fixture files with 20 explicit expectations. A mismatch fails the build and reports the measured value. [Build your own check](docs/regression.md).

## Try it in one minute

1. Download the source ZIP, extract it and open **index.html** in a modern browser. Keep the `src` folder beside it. No installation, account or server is required.
2. Move **B angle** from −108° to −120°. The unbalance should fall from 7.00% to 0.00%.
3. Choose **B / C reversed**. The negative sequence now dominates. Press **Swap B ↔ C** to relabel the recording and compare the result. This affects the data view only.
4. Choose **Harmonics**. THD changes to 5.83% even though the fundamental stays balanced. Open the harmonic spectrum to find the fifth and seventh harmonics.
5. Download a CSV, load it again or export the fitted values as JSON. Use the arrow keys on the waveform to move the cursor one sample at a time.

The browser runs all analysis locally. It makes no external service calls. Synthetic examples are labelled and reproducible.

## Analyse a recording

Provide simultaneous, uniformly sampled **phase-to-neutral voltage** channels in volts. For example, the first three lines of [the balanced capture](examples/balanced.csv) are

```csv
time_s,Va,Vb,Vc
0,325.269119346,-162.634559673,-162.634559673
0.0003125,323.702859631,-134.240852132,-189.462007499
```

- Use four columns, in any order. Use `time_s` for seconds or `time_ms` for milliseconds. The aliases `t`, `time`, `t_s` mean seconds and `t_ms` means milliseconds.
- Comma, semicolon and tab delimiters work. Use decimal points. Fields may be individually quoted. Embedded delimiters and multiline fields are outside this simple numeric format.
- Include at least four cycles and 64 samples, at most two seconds and 100,000 samples. File limit is 8 MiB. Keep sample intervals within 0.5% of their mean.
- Use 360 samples/s or more. At 60 Hz, a 13th-order fit needs at least 1,625 samples/s. Use a higher sampling rate with appropriate anti-aliasing for realistic data. Low-rate captures may hide or fold harmonics.
- For data exported by a simulator, choose a fixed output time step and rename the four columns. Reject transients or extract a steady section before fitting.

## Command line and library

Use Node.js 22 or newer. The JavaScript code has no runtime packages to install. From the project root run

```sh
node cli.js examples/angle.csv
node cli.js examples/low.csv 50 > result.json
node --test
node tools/bundle.js
```

The CLI takes a CSV path and optional frequency in Hz (45–65) or `auto`. An optional third argument sets the cycle reference in volts (default 230). It writes JSON to standard output. Invalid input gives an error on standard error and exit code 1. The last command builds a single portable HTML file under `dist/`.

```js
const fs = require('node:fs');
const { parseCSV, analyse } = require('./src/phasor');
const data = parseCSV(fs.readFileSync('examples/low.csv', 'utf8'));
const result = analyse(data, 50);
console.log(result.dominant, result.vufPct.toFixed(2)); // ABC 7.14
```

`analyse({time, volts}, frequency)` accepts seconds and an array of three channel arrays. Results include frequency, sample rate, phase RMS, fitted DC, complex RMS phasors, angle, harmonic RMS, residual RMS, sequence components, voltage unbalance factor (VUF) and warnings. Each phase's `harmonics[0]` is its fundamental. Angles use the first measurable phase as reference. An undefined ratio or angle is returned as `null`.

## What is checked?

| Synthetic input | Check at 50 Hz |
| --- | --- |
| [Balanced](examples/balanced.csv) | Positive sequence 230 V, VUF 0% |
| [B at −108°](examples/angle.csv) | Equal RMS, VUF 7.00% |
| [B at 184 V](examples/low.csv) | VUF 7.14% |
| [B and C reversed](examples/reverse.csv) | Negative sequence 230 V, undefined VUF |
| [5% fifth + 3% seventh](examples/distortion.csv) | THD 5.83%, balanced fundamental |

Read [the method and validation notes](docs/method.md) or try [the short classroom exercise](docs/lab.md). [Contributions](CONTRIBUTING.md) are welcome, especially reproducible, anonymised simulator exports.

## Scope

Educational prototype for short three-phase recordings. The spectral fit assumes steady data. No certification, compliance decisions, protection settings or real-time control. A high negative-sequence magnitude can reflect channel ordering. This tool cannot tell you how equipment is physically wired. Use existing files or simulation, never an improvised connection to mains.

The initial implementation and documentation were developed with AI assistance. The supplied examples are synthetic. No field deployment or university endorsement is claimed.

[MIT licence](LICENSE)
