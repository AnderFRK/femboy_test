# Frontend and page metadata validation

## Scope

The existing rose/lavender/sky identity, Astolfo mascot and illustrated background are retained. The shell now has stronger text accents, consistent surfaces, visible keyboard focus, a skip link, active navigation (including Batalla), labelled mobile controls and reduced-motion handling. The account invitation is in normal document flow instead of covering content. Footer links point to implemented routes rather than nonexistent legal pages.

Home copy explains the playful nature of the test without implying that it determines identity. It distinguishes local photo analysis from sharing the camera during a battle. The existing donation destination and payment behavior are unchanged.

`src/pageMetadata.js` is the shared source for:

| Route | Title |
| --- | --- |
| `/` | Femboy Test \| Test facial con IA local |
| `/acerca` | Acerca del proyecto \| Femboy Test |
| `/batalla` | Batalla 1vs1 en vivo \| Femboy Test |
| `/donar` | Apoya el proyecto \| Femboy Test |

Descriptions are route-specific. The Express HTML fallback inserts title, description and Open Graph title/description into the built HTML before sending it. The client updates the same values on navigation, including browser back/forward. No canonical or `og:url` is emitted, so a development preview cannot advertise a production canonical. Existing staging indexing policy remains outside this change.

Build and use the Express server when checking **served HTML**. Vite's standalone development server serves its normal index template; its client navigation still updates metadata, but it does not run the Express HTML fallback.

Only the HTML fallback and metadata imports changed in the backend. Authentication, schema, score validation, matchmaking and signaling are untouched. Battle presentation is adapted through the app wrapper/CSS, without editing battle modules.

## Reproduction

Use Node 22.13+ or 24, a fresh disposable PostgreSQL database and a dedicated local application process. Do not copy production env files. Build before starting the application, with `DATABASE_URL`, `APP_ORIGIN` and `PORT` explicitly pointing to that disposable environment. Never run the integration suite with its default URL: that may point to a real service.

```sh
npm ci
npm run lint
npm run build
npm run test:unit  # no database or network required

# Explicitly target your disposable local server:
TEST_BASE_URL=http://127.0.0.1:YOUR_PORT \
TEST_METADATA_URL=http://127.0.0.1:YOUR_PORT \
APP_ORIGIN=http://127.0.0.1:YOUR_PORT npm test
```

The existing integration suite checks session isolation, authorization, history, account lifecycle, WebSocket/polling authorization and a complete 45-second battle. It writes only to the explicitly selected disposable database; destroy that database afterward. New HTTP tests check the actual served head on all four routes, independent of client JavaScript.

### Browser acceptance

Install Playwright separately outside the worktree if it is not already available; no application dependency was added. Set `PLAYWRIGHT_MODULE` to its absolute `index.mjs` path when needed and `CHROMIUM_PATH` to an installed compatible Chromium binary. Supply an artifact directory outside the worktree.

```sh
TEST_BASE_URL=http://127.0.0.1:YOUR_PORT \
ARTIFACT_DIR=/absolute/path/outside/worktree/screenshots \
PLAYWRIGHT_MODULE=/absolute/path/to/playwright/index.mjs \
CHROMIUM_PATH=/absolute/path/to/chrome \
node scripts/check-frontend.js
```

The browser test checks metadata parity with HTTP, client-side navigation, history, mobile menu state/Escape, current-page semantics, no horizontal overflow at 320/375/768px, no account-banner overlap, reduced-motion particles, legible battle CTA icons and uncaught browser errors. It captures all four pages at desktop and responsive widths. It does not start a camera, matchmake with real users or follow the payment link.

## Verified in this implementation

- RED: all four HTTP metadata assertions failed on the original title.
- RED: browser acceptance failed on missing labelled navigation; a separate narrow-screen assertion reproduced the shrinking battle icon.
- GREEN: lint/build, unit tests, full isolated integration suite, HTTP metadata and browser checks pass.
- Docker image builds and the shared metadata module resolves inside the runtime image.
- Additional axe-core WCAG 2 A/AA and 2.1 AA scans found no violations on these four idle pages at 1440px and 320px. This is not a full accessibility certification or a test of every modal/camera state.
- Public development URL still returned HTTP **525**, with edge TLS verification successful. No public-preview success is claimed and no deployment was performed.
- Existing dependency audit reports 18 findings (including high/critical), and the build retains its pre-existing large-bundle warning. Dependency upgrades/code splitting are outside this frontend-only change.
