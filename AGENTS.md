# Repository Guidelines

## Project Structure

This is a small Node.js/Express point-of-sale app. `server.js` starts the app and mounts the routers in `routes/`. Business logic lives in `lib/` (orders, inventory, pricing, tax, coupons, Khata ledger, reporting, and JSON storage). The browser interface and assets are in `public/` (`index.html`, `js/app.js`, `css/style.css`). `config.js` contains shop, tax, inventory, and coupon settings. `data/db.json` is the file-backed application dataset. `docs/architecture.svg` diagrams the main modules and order flow. There is no test directory currently.

## Development Commands

- `npm start` runs the app with Node at the configured port (3000 by default).
- `npm test` currently exits with “no test specified”; it does not run a test suite.
- There is no build, lint, or formatting script configured. For local UI or API changes, start the app and check the relevant browser flow manually; do not treat that as automated test coverage.

## Style and Naming

Follow the existing CommonJS JavaScript style: two-space indentation, single-quoted strings, semicolons, and `var` declarations. Use lowercase filenames such as `inventory.js`; route modules export an Express router, while library modules expose named functions. Keep route handling in `routes/` and reusable business rules in `lib/`. Match existing field names in persisted data (for example, product `stock` and order item `qty`). No formatter or linter is configured, so keep diffs consistent with neighboring code.

## Testing

No framework, test files, or coverage threshold is present. When adding tests, first agree on a framework and wire it into `package.json`; use names that identify the module or behavior, such as `inventory.test.js`. Cover stock boundaries, cancellation, Khata reversals, and pricing/tax totals when changing those paths. Until then, describe any manual verification performed in the pull request.

## Commits and Pull Requests

Recent history uses short, lowercase, descriptive commit subjects (for example, `customer khata credit ledger and order cancellation`). Continue that style and keep each commit focused. Pull requests should explain the behavior change, list verification performed, link a related issue when available, and include screenshots for visible UI changes. Call out any edits to `data/db.json` so reviewers can distinguish sample-data changes from application behavior.

## Data and Configuration Safety

`lib/store.js` reads and rewrites `data/db.json` as a whole file. Avoid casual edits to this dataset and review its diff carefully after any local workflow that writes data. `config.js` includes an admin key and shop details; do not add real credentials or secrets to committed files.
