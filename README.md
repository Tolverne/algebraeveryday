# Algebra Everyday

Private, local-first handwritten mathematics practice for developing automaticity. Students write with a stylus or finger, receive feedback directly on their ink, and retain their own learning history. Teachers optionally receive class-level analytics; individual portfolios are shared only by explicit file export.

**Status:** M2.2b criterion-based marking laboratory, M2.2a transformation analysis, M2.1b exact linear-equation analysis and configurable question generation, M1.R experimental recognition lab and M1.2 local/offline student practice. No production marking or recognition integration, assessed portfolios or cloud services. Teacher remains a placeholder.

## Quick start
Node.js 22+:
    npm ci
    npm test
    npm run build
    npm run dev

Open http://localhost:4173 (teacher at /teacher, lab at /recognition-lab).
Browser checks: npx playwright install chromium; npm run test:browser.
For offline/install testing run `npm run build` then `npm run preview` at http://localhost:4174. Dev and preview have separate storage origins. Browser checks use the production build. See [M1.2 local storage and offline guide](docs/m1.2.md). Keep backups; browser storage may be cleared. No real student records.

## GitHub Pages (M2.1c)
Set Settings → Pages → Source to GitHub Actions. After a successful deployment, open https://tolverne.github.io/algebraeveryday/ (lab: /algebraeveryday/recognition-lab/, teacher: /algebraeveryday/teacher/). The workflow builds and deploys `dist-pages` from main. For a local static-host simulation run `npm run build:pages`, `npm run preview:pages`, then open http://127.0.0.1:4175/algebraeveryday/. `npm run test:pages` exercises this exact build. See [deployment guide](docs/m2.1c.md). Hosted and localhost storage are separate origins. GitHub project sites under the same owner share an origin: use a dedicated origin for sensitive student data before pilot.

## Recognition lab
Open http://localhost:4173/recognition-lab, import student ink JSON, inspect and label rows, compare the two local geometric baselines. Run `npm run benchmark:recognition` for the synthetic smoke benchmark, or `npm run benchmark:recognition -- path/to/dataset.json` for local labelled rows. See [M1.R feasibility](docs/m1.r.md).

The Mathematics inspector at the bottom of the recognition lab tests typed mathematical expressions or a selected recognition candidate independently of the ink model. See [M2.1a](docs/m2.1a.md) and [M2.1b](docs/m2.1b.md). The inspector now shows exact solutions, compares solution sets and generates configurable questions without changing the existing student practice stream.

The Transformation Laboratory (section 7) compares consecutive working rows, shows possible misconceptions and evidence spans, and separates local validity from original-question equivalence. See [M2.2a](docs/m2.2a.md). Section 8 now scores supported one-/two-step equations using versioned rubrics, ECF and clarification. See [M2.2b](docs/m2.2b.md). Student practice remains unmarked.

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
