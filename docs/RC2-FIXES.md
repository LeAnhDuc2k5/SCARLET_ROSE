# SCARLET ROSE v1.0 RC2

Based on the 20/24 Playwright report.

- Use installed Chrome for desktop and mobile; HTML reporter and failure traces.
- Wait for DOMContentLoaded instead of external image resources; wait for cart URL and assert item visibility before reload, then assert persistence again.
- Guest cart modifications are saved synchronously before navigation and gated on session/cart readiness. Signed-in cart sync remains unchanged.
- Remove global loading boundary and block metadata streaming to allow notFound() to return HTTP 404. This trades some perceived loading speed for proper status codes. Existing error and not-found UI remain.
- No SQL migrations, payment integrations or dependencies added.

Run npm install, npm run build, npm run test:e2e, then npx playwright show-report. Chrome must be installed. If using Edge, change channel to msedge. If old dev server is running, stop it before testing.

The browser tests must be rerun locally; syntax checks are not proof of passing E2E.
