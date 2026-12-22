# A five-minute lab on three-phase balance

Use the built-in examples. You need only a browser. Before each change, write down your prediction.

| Experiment | What to do | What to explain |
| --- | --- | --- |
| Angle shift | In Angle error, set B to −120°, then −108°. Keep B at 230 V. | Why did VUF change even though the three RMS values stayed equal? |
| Amplitude | Choose Low phase B. Compare the positive and negative sequence RMS values. | Can you recover 7.14% using just those two numbers? |
| Phase labels | Choose B / C reversed. Click Swap B ↔ C, then undo. | Which two components exchange places? Why is the original ratio undefined? |
| Harmonics | Choose Harmonics and open the spectrum. | Calculate 100 × √(11.5² + 6.9²) / 230. Why does positive-sequence voltage stay at 230 V? |
| Round trip | Save the harmonic CSV and re-import it. Choose 50 Hz. | Compare the reported THD and the spectrum with the earlier result. |

## Explain the result to a classmate

A three-phase system has both voltage magnitudes and timing relationships. A meter reporting three equal RMS magnitudes cannot tell you whether adjacent phases are separated by 120°. Sequence components can reveal that missing information. Harmonic distortion answers a different question about waveform shape.

## Try a new case

Set B to 207 V and −120°. Calculate (230 − 207) / (230 + 207 + 230) × 100. Compare the prediction with the tool. It should be about 3.45%.

## Report an issue

Include the sample or synthetic settings, expected result, measured result, browser and steps to reproduce. Remove student names, IDs, proprietary data and other private details. Do not submit confidential lab files.
