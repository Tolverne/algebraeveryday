# Delivery roadmap

Each milestone ends in a reviewable PR, reproducible test results and an explicit demo. Do not advance on the assumption that recognition works; run a feasibility spike early alongside M1. M0 is the planning and scaffold milestone, not a completed application.

| Milestone | Depends on | Deliverable and exit gate |
|---|---|---|
| M0 | — | Product and architecture docs, contracts, fixtures, workspace skeleton, smoke checks; owner review |
| M1.1 | M0 | React/TypeScript student shell, seeded questions, independent SVG ink rows, pointer capture and undo; mouse/touch/pen manual checks |
| M1.2 | M1.1 | IndexedDB drafts, service worker, offline reload, backup/restore; interrupted writes and migration tests |
| M1.R | M0, M1.1 for real ink | Recognition feasibility spike: compare adapters on consented/synthetic fixtures, record latency and limitations; go/no-go before investing in full recognition |
| M2.1 | M0 | Seeded question generator and exact rational parser; independently cross-check against SymPy |
| M2.1c | M2.1 | Static GitHub Pages deployment, base-path-safe PWA, independent hosted-path browser tests |
| M2.2 | M2.1 | Equivalence, transformations, rubric/ECF, error codes and traceable annotations; golden test matrix |
| M3.1 | M1.R | Recognition lab with row playback, symbol groups, confidence, top-k, ground truth and dataset provenance |
| M3.2 | M3.1 | Chosen local model adapter in worker; calibration, writer-disjoint evaluation, ambiguity handling; no dependency on cloud |
| M4 | M1.2, M2.2, M3.2 | Complete handwriting-to-feedback flow; clarification/redraw, scoring, retries, local history; marking quality gate |
| M5.1 | M4 | Learning profile, active-time measurement, adaptive practice and delayed retention |
| M5.2 | M4 | Bounded portfolio selection, pinning, term/sample export and offline teacher import; security and retention tests |
| M6.1 | M5.1 | Privacy-reviewed class codes, opt-in aggregate sync, teacher authentication and isolated classroom storage |
| M6.2 | M6.1 | Class dashboard, threshold suppression, weekly summaries and out-of-lesson activity; threat-model and school approval |
| M7 | M5.2, M6.2 (if enabled) | Classroom pilot with consent, device evaluation, learning and fairness analysis; release decision |
| M8+ | M7 | Additional algebra families, other mathematical domains; no scope expansion until baseline reliable |

## M1.1 implementation — awaiting verification
- [x] React/Vite, TypeScript, generated lockfile and CI configured; initial build, 13 unit and 3 browser tests pass. Final npm ci verification pending.
- [x] Build one question panel and one initial blank working row; add, delete, reorder rows.
- [x] Capture stable stroke IDs and row-local normalized points via Pointer Events; handle pointer cancellation, scroll and pen/finger input.
- [x] Render original ink as SVG; eraser, clear, undo/redo and adjustable height; no keyboard entry needed.
- [x] Export a synthetic attempt as JSON and SVG; use deterministic question fixture, not fake recognition.
- [x] Add unit tests for row state and browser tests for input, resize and ordering.
- [ ] Demonstrate on at least desktop and a touch device before marking M1.1 complete.

See [M1.1 implementation and acceptance](docs/m1.1.md) for manual tests and outstanding gates.

## M1.2 implementation — awaiting verification
- [x] IndexedDB draft persistence, reserved separate history/portfolio stores, revision-checked transactions and save status.
- [x] Versioned backup/restore, validation and storage information.
- [x] Production manifest, icons and versioned static-only offline service worker.
- [x] Automated schema, transaction, migration, reload and offline browser tests written.
- [ ] Verify CI and physical install / offline behavior.
See [M1.2 implementation](docs/m1.2.md). M1.R is the next recognition feasibility milestone.

## M1.R feasibility spike — experimental
- [x] Local ink sample import, replay, normalisation and candidate segmentation.
- [x] Two independent distance metrics over a shared hand-authored template bank, top-k and heuristic abstention.
- [x] Ground-truth row and stroke-group labels, local dataset export and benchmark CLI/UI.
- [ ] Collect consented adult handwriting; measure writer-disjoint coverage/error and physical-device latency.
- [ ] Evaluate third-party model/weight licences and run MathNote OCR / CoMER adapters on the same held-out samples before selecting a production recogniser.
See [M1.R feasibility](docs/m1.r.md). M2 deterministic mathematics can proceed independently; M3 production recognition remains gated.

## M2.1a — exact arithmetic and parsing
- [x] Math.js parsing adapter; restricted token stream, library-neutral AST, original source spans.
- [x] Fraction.js BigInt rational arithmetic and constant evaluator.
- [x] Mathematics inspector in the recognition lab; parser can be tested without handwriting.
- [x] M2.1b linear-form reduction, domain checks, solution/equivalence, configurable generator and independent SymPy cross-check tooling.
See [M2.1a](docs/m2.1a.md).

## M2.1b — exact linear equations
- [x] Affine expression reduction, left/right forms, difference and normalized canonical equation.
- [x] Unique solution, identity, contradiction and domain-aware equivalence.
- [x] Versioned configurable generator; legacy questionFor unchanged.
- [x] Mathematics Inspector comparison and generator controls.
- [x] Independent SymPy oracle in CI (test-only).
- [x] M2.2a transformation evidence and diagnostics.
- [x] M2.2b rubric, ECF and feedback in the development lab.
See [M2.1b](docs/m2.1b.md).

## M2.1c — GitHub Pages
- [x] Production subpath build and static directory routes; local root build retained.
- [x] Base-aware service worker, manifest, icons and navigation.
- [x] CI static-host simulation and deployment workflow.
- [x] Owner confirms first live deployment works.
- [ ] Physical tablet installation verification.
See [deployment guide](docs/m2.1c.md).

## M2.2a — transformation analysis
- [x] Versioned local transition engine, original-solution relation, side orientation and exact operation hypotheses.
- [x] Structural evidence for explicit operations, combined steps, repeated/reversed lines and equivalent unexplained jumps.
- [x] Conservative misconception hypotheses and source-span/ink-anchor localization.
- [x] Transformation laboratory, golden transition cases and browser tests.
- [x] M2.2b rubric criteria, mark allocation, ECF decisions and conservative uncertainty gate.
See [M2.2a](docs/m2.2a.md).

## M2.2b — criterion-based marking
- [x] Versioned initial one-/two-step rubrics, exact validated question metadata.
- [x] Method credit once per criterion, explicit combined operations, final accuracy, ECF.
- [x] Pending/unsupported outcomes, feedback evidence and real-anchor annotations.
- [x] Marking laboratory and golden score matrix, root/Pages browser tests.
- [ ] M2.3 integrated lab and expanded evaluation; M4 handwriting candidate adjudication and feedback overlay.
See [M2.2b](docs/m2.2b.md).

## Delivery governance
Record decisions as ADRs; each PR links milestone, scope, tests run, limitations and follow-up. No timetable promised before device/model feasibility. Risks: handwriting recognition and licensing (high), annotation misalignment (high), privacy/re-identification (high), storage eviction (medium), accessibility and timing bias (high), browser differences (medium). Mitigate via early benchmarks, immutable coordinates, abstention, privacy review, export and device pilot.
