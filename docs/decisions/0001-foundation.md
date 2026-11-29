# ADR 0001: Local-first and row-based architecture
Status: proposed for M0 review.

Decisions: separate row canvases rather than free page; raw strokes authoritative, SVG derived; deterministic mathematics and marking; local recognizer adapter; abstain rather than infer correctness; distinct full analytical history and bounded portfolio; explicit file exchange rather than cloud individual profiles; opt-in coarse classroom aggregates only.

Alternatives: full-page OCR (unnecessary segmentation), cloud vision grading (cost, privacy, inconsistent grading), cloud student accounts (violates anonymity goal), keeping every ink snapshot (storage growth), emailing via service (unnecessary personal data). Tradeoffs: rows constrain layout, fractions still need within-row layout, offline storage can be lost, email systems can retain files, aggregate anonymity needs threat model, local recognition must be benchmarked. Revisit model/stack/retention defaults after milestones.
