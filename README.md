# Algebra Everyday

Private, local-first handwritten mathematics practice for developing automaticity. Students write with a stylus or finger, receive feedback directly on their ink, and retain their own learning history. Teachers optionally receive class-level analytics; individual portfolios are shared only by explicit file export.

**Status:** M1.2 local draft storage and offline student practice; awaiting verification. Recognition, marking, assessed portfolios and cloud services are not implemented. Teacher and recognition lab remain placeholders.

## Quick start
Node.js 22+:
    npm ci
    npm test
    npm run build
    npm run dev

Open http://localhost:4173 (teacher at /teacher, lab at /recognition-lab).
Browser checks: npx playwright install chromium; npm run test:browser.
For offline/install testing run `npm run build` then `npm run preview` at http://localhost:4174. Dev and preview have separate storage origins. Browser checks use the production build. See [M1.2 local storage and offline guide](docs/m1.2.md). Keep backups; browser storage may be cleared. No real student records.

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
