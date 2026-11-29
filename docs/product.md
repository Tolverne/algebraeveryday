# Product specification

## Purpose
Build fluency with short, frequent, handwritten practice and immediate trustworthy feedback. This is formative learning, not high-stakes assessment, ranking or student surveillance. No teacher marking queue. Student agency and mathematical reasoning take priority over speed.

## Users and journeys
Student opens/install app without credentials, chooses practice, sees a generated equation, writes one mathematical step per row using pen/finger, adds any number of rows, submits, clarifies unreadable symbols if necessary, receives marks and feedback, retries or advances. The original submitted attempt is immutable; retries are linked locally but separately recorded. Student sees progress, chooses or pins portfolio items, previews a file and explicitly exports it to their teacher. Teacher may create a class and distribute a revocable code; views only coarse aggregates, or separately opens a student-supplied file locally.

## Workspace
One initially blank row; add more above/below, reorder, delete, undo/redo, erase, enlarge row for fractions and show active row. No fixed limit on number in normal use; protective technical size bounds on import/storage. Each row is its own SVG with stable ID and logical viewBox; an equation may contain fraction bars, numerator and denominator within that row. No page-level line detection. Row allocation does not eliminate within-row symbol grouping or two-dimensional fraction recognition. No automatic correctness hints before submission unless explicitly requested. Cross-outs/overwriting may require redraw. Support left-handed layouts, contrast, feedback text not colour alone, accessible controls and non-punitive timing. Question itself does not need to be copied; blank rows ignored. Clarification via touch choices or redraw, not typing; no answer-revealing choices.

## POC scope
Generate ax+b=c with a nonzero integer coefficient, integer solution and bounded integer constants. Start with one-step and two-step equations, signs and zero handled deliberately. Only x as variable. Initial notation: digits, x, +, minus, equals, simple multiplication/division, parentheses and rational intermediates as supported; stacked fractions added behind a tested capability flag. Valid alternative steps and error carried forward (ECF) supported. Unsupported notation is not marked wrong. No free-text OCR, graphs, calculus, cloud AI, teacher login or sync in first working POC.

## Learning
Record first-attempt and retry outcomes separately; accuracy by skill, confidence abstentions, hints, active time and delayed retention. Adapt practice using transparent skill rules and periodic review; never equate speed with ability. Student can disable timing display and export/delete local data. Active time uses foreground engagement with capped inactivity; distinguishes configured lesson hours from other time, not proof of homework completion.

## Success
Students can write naturally, understand annotations, correct mistakes and practice offline. Teachers see actionable misconceptions without individual dashboards. Validate learning gains with baseline/transfer/delayed assessments and voluntary pilot; do not claim improvement based only on app completion. See testing gates.
