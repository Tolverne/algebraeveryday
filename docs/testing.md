# Test strategy and release gates

## Layers
- Unit: exact rationals, parser invalid input, identities, contradictions, nonzero division, generation bounds and deterministic seeds.
- Golden marking: alternate solutions, combined steps, final only, ECF, duplicate lines, wrong arithmetic/sign, blank/unsupported/ambiguous, correct answer after invalid step, reversed sides.
- Recognition: writer-disjoint held-out samples; calibration, exact row, token alignment, false confident marks, coverage; stratify by device, writing style and notation. Evaluate incorrect answers as well as correct.
- Integration: row revision stale result, draft recovery, marking transaction, portfolio pruning without history loss, backup/restore migration, no duplicate attempt or sync on retry.
- Browser/device: stylus, touch, mouse, orientation/resize, pointercancel, offline after initial install, no network during practice, quota/storage eviction and accessible controls. Target iPad Safari, Android Chrome and desktop Chrome/Edge; confirm actual school hardware.
- Security: malformed/oversized import, XSS, arbitrary SVG/URLs, schema unknown keys, teacher isolation, code abuse, dedupe replay, small-cell suppression, network capture ensuring no ink or identifiers.
- Classroom pilot: independent human reference marking, disagreement adjudication, usability, retention and transfer; appropriate consent and no high-stakes grading.

## Proposed release gates (not measured)
100% of defined deterministic golden cases; >=99% correct score among automatically accepted attempts; <0.5% false negative marking of correct work; >=98% correct annotation anchor where localizable; <=5% clarification requests aspirational; report abstention separately and with confidence intervals. P95 warm marking under 1 s on representative device aspirational; measure cold model load separately. No requirement to force a grade when uncertain. Scope or threshold adjustments require owner review and evidence. No live student cloud data until privacy gate. Track model versions, rubric versions and benchmark results with reproducible synthetic fixtures.
