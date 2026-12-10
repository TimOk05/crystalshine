# CrystalShine

Independent website preview for CrystalShine cleaning and maintenance in London. The quote builder prepares a local draft. The official live calculator is linked at crystalshine.uk.

```sh
npm ci
npm run dev
npm run check
npm run build
npm test
npm run copycheck
```

The development server uses `http://127.0.0.1:49372/crystalshine/` unless you set `PORT`. Install the Playwright browser with `npx playwright install chromium` if needed. The test runner serves the built `dist/` directory on port 49373. The GitHub Actions workflow publishes only that directory to Pages.
