# Measurement method and validation

## Fitting a steady record

Let the first timestamp define time zero. The sample rate is the reciprocal of the mean interval. The analysis uses sample indices at this uniform rate after the timestamp check. Duration means N / fs, so the span between first and last timestamps is one sample interval shorter.

Auto mode subtracts each channel mean, applies a Hann window and sums the three single-frequency energies. A coarse scan (at most 1 Hz per step) finds a peak from 45 to 65 Hz. A local ternary search refines the peak. A single tone should dominate that band. The time window applies only to this search.

For each phase, the unwindowed model is

```text
v[i] = d + Σ (c[h] cos(hωi) + s[h] sin(hωi))
ω = 2π f / fs
H = min(13, floor(0.48 fs / f))
V[h] = (c[h] − j s[h]) / √2
```

The fit solves one small normal system with three right-hand sides by elimination. The time-span and sample-rate checks keep the basis separated for ordinary inputs. This method can lose precision for very small residuals. Near-zero fit residuals are particularly sensitive to cancellation in the energy subtraction. The optional NumPy check uses a direct least-squares solve instead.

Record RMS includes DC and any parts the fit does not explain. With a partial final cycle it may differ from the RMS inferred from the phasors. Use the field `fundamental` for the fundamental RMS.

## Sequence components

With a = exp(j 2π/3), take the complex fundamental RMS phasors A, B and C. The positive convention is ABC, with B lagging A by 120°.

```text
V₁ = (A + a B + a² C) / 3
V₂ = (A + a² B + a C) / 3
V₀ = (A + B + C) / 3
VUF (%) = 100 |V₂| / |V₁|
THD₂…H (%) = 100 √(Σ from h=2 to H of |V[h]|²) / |V[1]|
```

Complex phasors in JSON use the start of the recording. Displayed angles subtract the fundamental angle of A, falling back to B or C when necessary. Swapping B and C exchanges V₁ and V₂. For a reverse set, VUF can be very large or undefined. A strong common-mode component may be invisible in line-to-line voltages, which is why this tool requires phase-to-neutral input.

## What makes the angle example work?

For a balanced 230 V set, change only B by δ. The magnitudes become

```text
|V₂| = 230 × 2 |sin(δ/2)| / 3
|V₁| = 230 × √(5 + 4 cos δ) / 3
```

At δ = 12° this gives about 7.003% VUF. At δ = 0° the ratio is zero. If the only change is B dropping to 184 V, then |V₂| = 46/3 V and |V₁| = 644/3 V. Their ratio is exactly 1/14.

## Numerical conventions

- A component below or equal to one millionth of the largest phase fundamental has an undefined angle. The same floor protects ratio denominators.
- A fit with maximum fundamental below 0.0000001 V or below 1% of the highest input RMS is rejected. The four-cycle gate allows a 0.005-cycle tolerance for estimation error.
- The label “mixed” means that the two sequence magnitudes differ by at most 1% of the largest phase fundamental. It is a heuristic for display.
- A residual above 5% of phase RMS raises a fit warning. The threshold is a diagnostic choice. A small residual does not rule out aliasing.
- Fixed-frequency mode uses your chosen value without adjusting it. Compare THD only at matching harmonic orders. Interharmonics, drifting frequency, strong transients, non-simultaneous channels and out-of-band interference can bias the estimates.

## Reproduce the checks

1. From the repository root run `node --test` for synthetic cases, invalid data, the command line and interface event logic with test doubles.
2. Optionally run `python tools/crosscheck.py` in an environment with NumPy and Node.js. The script creates six deterministic noisy captures, solves them independently with NumPy, and checks the CLI. It compares fixed-frequency harmonics, sequence magnitudes, VUF and THD at 10⁻⁸ absolute tolerance, residual RMS at 10⁻⁷ V, and requires the automatic frequency error to be under 0.005 Hz.
3. Perform the [manual exercise](lab.md) in a browser. A passing numerical test cannot validate the visual layout, device sampling chain or field accuracy.

Initial local check used Node.js 24.24.0 and NumPy 2.3.5. The largest absolute automatic frequency error across these six simulated records was below 0.00003 Hz. This is a test result for those particular inputs, not a general accuracy specification.

## Further reading

- [W. Mack Grady, Fundamentals of Electric Power Systems, symmetrical components](https://web.ecs.baylor.edu/faculty/grady/2020_10_19_and_21_Fundamentals_of_Electric_Power_Systems_Grady_Notes_June_2007.pdf)
- [Schneider Electric, supply voltage unbalance](https://productinfo.se.com/ion8650/viewer?docidentity=SupplyVoltageUnbalance-EC181CF3&extension=xml&lang=en&manualidentity=TechnicalNotePowerQualityIONMetersA-F23D934A). Formal methods include time aggregation beyond this single-record demonstration.
- [NI, signal terminology and total harmonic distortion](https://www.ni.com/en/support/documentation/supplemental/06/signal-generator-terminology-and-specifications.html)
