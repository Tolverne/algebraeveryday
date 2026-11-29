# Technical architecture

## Layered design
Student UI -> digital-ink -> recognition adapter (worker) -> math-parser -> math-engine -> transformation-engine -> marking-engine -> feedback-renderer. question-generator supplies versioned question/rubric. learning-engine consumes compact outcomes; local-storage persists drafts, analytical history, retained portfolio and outbox. portfolio reads local snapshots and produces files; teacher app imports files locally. analytics builds allowlisted aggregates only; separate classroom-api receives those. No route from ink or portfolio to analytics.

Each row owns strokes with stable IDs, ordered points, logical x/y, time relative to attempt and optional pressure. Use fixed logical width and adjustable height, CSS scaling rather than rewriting stored coordinates. Keep original ink immutable; render feedback in separate SVG group with row-local anchors. Avoid arbitrary SVG import; regenerate SVG from validated points. Recognition results reference row revision, stroke IDs, bounds, candidates and model version; discard stale worker responses. Review fallback asks for redraw/selection; ambiguous score or region stays ungraded. Worker isolates model loading; cancel stale requests, cache per row and revision, lazy-load versioned model assets.

## Workspace packages
See individual directories and packages/contracts/src/index.ts. Dependency direction: contracts <- all; ink and recognition independent of mathematical correctness; parser and engine have no UI or IO; transformation and marking consume typed results; renderer consumes annotation anchors only; analytics consumes projected outcomes only; portfolio uses explicit retained snapshots. Keep adapters injectable; test fixtures bypass recognizer only in developer tests, never in student marking.

## Stack decisions (proposed)
React + TypeScript + Vite PWA; Pointer Events, SVG, IndexedDB via Dexie or thin adapter; Web Worker and ONNX Runtime Web if benchmark supports; Python/PyTorch recognition lab and SymPy cross-checks. Teacher app static UI, separate local file viewer; optional FastAPI backend, database selected after privacy and deployment review. M0 intentionally dependency-free, uses Node static demo server and contract smoke tests. Introduce lockfile and CI install with M1. No paid API or deployment yet.

## Data lifecycle
Draft -> immutable submitted snapshot -> recognition -> parsed expressions -> marking or abstention -> compact history commit -> portfolio retention -> optional aggregate outbox. Commit history and portfolio atomically or recover idempotently; don't discard ink before history is durable. Model/rubric/schema versions accompany records. Local backup includes full local history, settings and retained work (explicit separate export). Restore validates schema, size and duplicates; migration must be transactional and preserve previous backup.

## Error states
Unrecognised, unsupported, incomplete, stale revision, storage full, model unavailable and offline sync are distinct. No score of zero for system failures. Show feedback only for the current submitted revision. Retry recognition offline, allow manual symbol confirmation or skip without penalty. Never infer handwriting from expected correct answer.

## Security
No secrets in client bundle. No third-party analytics, fonts or runtime model calls by default. CSP, safe SVG generation, dependency review, schema bounds and malformed import tests. Teacher auth independent from class code. Cache application assets only; do not cache network responses with student records. See privacy document.
