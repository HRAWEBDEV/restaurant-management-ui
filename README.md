# restaurant-management-ui

Next.js dashboard UI for a restaurant management system. Next.js 16 + React 19 + Tailwind CSS v4 + TypeScript.

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The app redirects to a locale-prefixed route (`/fa` by default). `fa` is the default locale (RTL); `en` is also active (LTR) and switchable from the panel's language settings.

Other scripts:

```bash
npm run build        # production build
npm run lint         # eslint
npm run test:run     # vitest one-shot (npm run test = watch mode)
npx tsc --noEmit     # typecheck (no dedicated script)
```

The backend ("engine") is a separate repo. API requests go through the axios instance in `src/utils/axios.ts`, whose base URL comes from `NEXT_PUBLIC_API_URL` in `.env.development` (gitignored — create it locally; the dev default is `http://localhost:8080/api`, engine routes are mounted at `/api/v1`). Static assets served by the engine (e.g. user profile images under `static/`) resolve against `NEXT_PUBLIC_STATIC_URL` (dev default `http://localhost:8080/static`), falling back to the API origin + `/static`.

### OpenAPI types

The engine serves its OpenAPI document at runtime. The UI keeps a committed snapshot of it and generates types from it:

```bash
npm run api:pull      # fetch {API_BASE}/v1/doc → src/api-spec/engine-openapi.json (engine dev server must be running)
npm run api:generate  # snapshot → src/api/generated/api.d.ts (openapi-typescript)
```

`api:pull` resolves the URL from `ENGINE_SPEC_URL` (full-URL override), else `NEXT_PUBLIC_API_URL` (+ `/v1/doc`), else `http://localhost:8080/api`. Both the snapshot and the generated file are committed, so building never requires the engine to be running; re-run both after engine API changes and commit the diff — that diff is the contract change under review. Service type aliases are re-pointed onto the generated types, while hand-written zod schemas remain the runtime validation layer; `src/api-spec/contract-checks.ts` locks the two together so `tsc --noEmit` fails when the engine's contract drifts. See the API layer section of `AGENTS.md` for the full rules.

The project uses local fonts (`IRANSansWebFaNum` for `fa`, variable `Roboto` for `en`, in `public/fonts`). The default is set per locale in `src/app/[lang]/layout.tsx` via the `--font-sans` CSS variable; `font-iran-sans` and `font-roboto` utilities come from `src/app/globals.css`.

## Versioning & Releases

The app follows [Semantic Versioning](https://semver.org) (`MAJOR.MINOR.PATCH`) with release automation:

- **Conventional Commits**: commit/PR titles like `feat:`, `fix:`, `chore:` (scope optional, e.g. `feat(menu): add categories`). `feat:` → MINOR bump, `fix:` → PATCH, `BREAKING CHANGE:` footer → MAJOR.
- **release-please**: a GitHub Action (`.github/workflows/release-please.yml`) watches `main` and opens/updates a **Release PR** that bumps the version and writes `CHANGELOG.md`. A release happens when a human merges that PR — the bot then tags the release (`v0.2.0`) and creates a GitHub Release.
- **Required repo setting**: Settings → Actions → General → Workflow permissions → enable **"Allow GitHub Actions to create and approve pull requests"** (and the same option on the org level, if it is overridden there). Without it, release-please fails with "GitHub Actions is not permitted to create or approve pull requests".
- **Version in the UI**: `next.config.ts` reads `package.json` at build time and exposes it as `process.env.APP_VERSION`. App code reads it via `getAppVersion()` (`src/lib/version.ts`); the `<AppVersion />` component (`src/components/app-version.tsx`) renders it — it is currently not mounted on any page.
- Never bump `package.json`'s `version` or edit release sections in `CHANGELOG.md` by hand — release-please owns both.
- **Milestones**: use GitHub milestones (named `v0.2.0` etc.) to group issues/PRs per planned release; release-please links merged PRs into the matching release notes.
