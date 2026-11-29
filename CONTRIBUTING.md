# Development

Node.js 22+; run `npm install`, `npm test`, `npm run build`, and `npm run dev` from root. Browser tests: `npx playwright install chromium` then `npm run test:browser`. M1.1 dependencies are locked; use npm ci for reproducible installation, npm install only when deliberately updating dependencies. Python ML work will use isolated environment and pinned dependencies once experiments begin.

Branch from main, one milestone/submilestone per PR. Include acceptance criteria, commands/results, screenshots for UI changes, assumptions and limitations. Never commit real student records, credentials, unapproved datasets or model weights. Use synthetic fixtures. No default network calls in student app. Update versioned contracts/ADRs when changing interfaces. Do not mark a milestone complete until tests actually ran and manual device checks are recorded.
