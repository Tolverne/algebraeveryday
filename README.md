# Algebra Everyday

Private, local-first handwritten mathematics practice for developing automaticity. Students write with a stylus or finger, receive feedback directly on their ink, and retain their own learning history. Teachers optionally receive class-level analytics; individual portfolios are shared only by explicit file export.

**Status:** M1.1 digital ink implementation, awaiting verification. Student workspace is interactive; recognition, marking, persistent storage and cloud services are not implemented. Teacher and recognition lab remain M0 placeholders.

## Quick start
Node.js 22+:
    npm install
    npm test
    npm run build
    npm run dev

Open http://localhost:4173 (teacher at /teacher, lab at /recognition-lab).
Browser checks: npx playwright install chromium; npm run test:browser.
See [M1.1 manual acceptance and limitations](docs/m1.1.md). Work is in-memory only; export before reloading. No real student records.

## Start here
- [Product specification](docs/product.md)
- [Technical architecture](docs/architecture.md)
- [Mathematics and marking](docs/marking.md)
- [Recognition research plan](docs/recognition.md)
- [Local storage and portfolios](docs/portfolio.md)
- [Privacy and classroom analytics](docs/privacy.md)
- [Testing and release gates](docs/testing.md)
- [Roadmap](ROADMAP.md)
- [Development guide](CONTRIBUTING.md)

## Non-negotiables
- No student accounts, no student identifiers in cloud analytics, no cloud handwriting endpoint.
- Separate working rows, each with its own coordinate space; unrestricted handwriting within a row.
- Local recognition; explicit abstention when uncertain; no mathematical grading by an LLM.
- Retain compact analytical history separately from bounded raw-ink portfolio.
- Student-initiated file sharing outside the Algebra Everyday service.
- No real student samples, credentials or proprietary datasets in this public repository.
