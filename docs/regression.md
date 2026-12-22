# Catching a waveform regression in a build

A CSV can look fine while the channel labels, sample scaling or phase convention silently change. Use a short synthetic recording and an explicit set of independent expectations to catch that change.

## Try the built-in checks

Run `node verify.js` from the root with Node.js 22 or later. It checks six small captures in `examples/checks.json`. A matched run returns status 0. A value outside tolerance returns status 1 and a JSON report with expected and actual values. An unreadable file or invalid specification returns status 2 with a JSON error on standard error.

## Build a check for your own export

Put a CSV named `capture.csv` and a file called `expected.json` together in a new directory. For a 50 Hz waveform with a 230 V base and one B dip from cycle 4 through cycle 6, this is one possible specification.

```json
[
  {
    "file": "capture.csv",
    "hz": 50,
    "nominal": 230,
    "checks": [
      {"key": "cycleScreen.events.length", "expected": 1},
      {"key": "cycleScreen.events.0.phase", "expected": "B"},
      {"key": "cycleScreen.events.0.startMs", "expected": 60, "atol": 0.2},
      {"key": "cycleScreen.events.0.extremeV", "expected": 138, "atol": 0.1}
    ]
  }
]
```

Run `node verify.js path/to/expected.json`. Omit hz for automatic estimation. Use dot-separated field names and zero-based array indices from `node cli.js capture.csv`. Use exact comparisons for text and null, and absolute tolerance in the displayed measurement units for numbers. Omitting atol means exact comparison. Select tolerances from your fixture, instrument or simulator uncertainty, independently of the tool's output.

## Cycle screen conventions

Consecutive cycles start at sample zero. Boundary k is the nearest sample to k × sampleRate / frequency. Partial trailing data is excluded and reported. Each channel is screened separately, using RMS including DC. A run below 90% or above 110% of the nominal voltage counts once, with the most extreme RMS retained. Threshold equality is in range. The end timestamp is exclusive. A low event immediately followed by a high one produces two entries.

Sampling near a boundary can shift an event into a neighbouring window. A low sampling rate, wrong nominal voltage, drifting frequency or non-integer samples per cycle can change the result. Whole-record harmonic estimates can be misleading for changing amplitudes. Select a steady segment for harmonic measurements. These are teaching conventions, not standardized disturbance classification, clearing times or a compliance report.
