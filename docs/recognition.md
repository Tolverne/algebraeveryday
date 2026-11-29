# Recognition research plan

## Core hypothesis
Explicit rows eliminate inter-line layout inference; fraction geometry remains within rows. Prefer local online (stroke-based) recognition with symbol alignment. Keep alternative candidates and calibrated uncertainty. Do not use solution correctness to choose a transcript.

## Candidate adapters to evaluate (not validated or selected)
- MathNote OCR: https://github.com/YonatanNemtsov/mathnote-ocr — investigate raw stroke input, symbol positions, licence and model export.
- ink-on/CoMER: https://github.com/kimseungdae/ink-on — investigate browser ONNX inference, rasterization, confidence and alignment limitations.
- $P/$Q template classifiers: https://depts.washington.edu/madlab/proj/dollar/pdollar.html — baseline for small symbol vocabulary.
- Custom CNN plus stroke sequence model: train only if benchmarks justify it; export via ONNX. No runtime cloud fallback by default.

## Pipeline
Per row: filter duplicate points and normalize scale while retaining inverse transform; generate candidate stroke groups (nearby/intersecting/temporal); recognize symbols via online and/or raster adapter; parse 2D relations (fraction bar versus minus, numerator and denominator, baseline); retain top-k candidates with token-to-stroke mapping. Syntax may reject invalid transcripts; do not prefer the mathematically correct candidate. If candidates differ in grade, feedback location or interpretation, request clarification; if confidently unsupported, abstain. Calibrate on held-out writers and report coverage versus selective error.

## Lab
Load synthetic/approved local samples, replay strokes, view normalized row, segmentation overlays, candidates, confidence, AST, transition and resulting feedback; edit labels and export versioned local benchmark data. Measure CPU latency (cold and warm), model size, memory, exact row accuracy, symbol alignment, false confident marks and clarification burden. Compare stylus/finger, devices, signs, cramped symbols, fractions, crossings-out, alternative correct and incorrect working.

## Data and rights
Potential sources: MathWriting (https://github.com/google-research/google-research/tree/master/mathwriting), CROHME, EMNIST. Verify dataset terms, code licence, weights, redistribution and commercial use separately before downloading or distributing. No automatic collection of student ink. Use synthetic fixtures and consented adult volunteers initially; school/guardian approval and explicit purpose/retention review before any child data collection. Writer-disjoint split; no personal or raw student data in repo, cloud analytics or CI. Model registry records hash, source, licences, scope, metrics and limitations. Local personalization optional, resettable, never silently uploaded.

## M1.R implementation
See [feasibility report](m1.r.md). Two local geometric baselines and labelled-data benchmark exist; external neural models are not integrated. Synthetic template perturbations are not evidence of real handwriting accuracy.
