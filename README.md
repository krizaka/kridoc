<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://krizaka-assets.b-cdn.net/brand/kridoc/logo-dark.svg">
    <img src="https://krizaka-assets.b-cdn.net/brand/kridoc/logo-light.svg" alt="Kridoc" width="96">
  </picture>
</p>

# Kridoc

> **Kridoc by Krizaka**: one name everywhere, the repository, the packages, the ids and every word a visitor reads (the catalogues
> `apps/web/messages/*.json`). The former code name is history only (krizaka-internal#2659); a test fails if it comes back in a rendered word.

**Status: in development.** Kridoc is Krizaka's document storage: it keeps the documents the clients of a small business hand it.
Access is by invitation: sign-up and sign-in are closed, with no waiting list and no date.

[![CI](https://github.com/krizaka/kridoc/actions/workflows/ci.yml/badge.svg)](https://github.com/krizaka/kridoc/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)

## What is here

`apps/web` holds two things, French by default and English, in both themes, built with `@krizaka/ui` and `@krizaka/fonts`:

- the **home** of `www.kridoc.com` (`app/[locale]/page.tsx`, `components/home/`, `lib/home/`): what Kridoc promises and for whom, that access is
  closed, the app's own documents table and retention setting to try on invented documents, what Kridoc does with a file, two
  recordings of the app (kept on the media CDN, listed in `lib/home/recordings.json`), the answers to give
  a client, what is still missing, and one way to write;
- the **application** (accounts, documents, storage settings), off by default: [docs/agents.md](docs/agents.md).

It holds no customer data. The home's journeys: `pnpm --filter @kridoc/web test:e2e` over a local PostgreSQL (`DATABASE_URL`) and Docker (the malware scanner); CI runs them on the pull requests that touch the app.

## Commands

```bash
pnpm install
pnpm check      # lint (ESLint, i18n, ast-grep ratchet), typecheck, tests
pnpm build
```

## How it is built

Started from [`krizaka/template-next-app`](https://github.com/krizaka/template-next-app): the pipeline is the org's reusable
workflows (`.github/workflows/ci.yml` only wires them), the SEO contract is `scripts/check-seo-family.mjs` (an identical copy in
every Krizaka site), and the rules for agents are in [AGENTS.md](AGENTS.md) and [docs/agents.md](docs/agents.md).

<!-- krizaka:workflows:start -->

## Workflows

What runs in the Actions tab of this repository.

- **Bump @krizaka packages** (`bump-krizaka.yml`): Moves every late @krizaka package after a release: one auto-merged PR for patches and minors, one apart for what may break. Runs when another repository triggers it, on demand.
- **CI** (`ci.yml`): Lint, tests and build of the repository. Runs on push, on every pull request, in the merge queue.
- **Dependabot auto-merge** (`dependabot-automerge.yml`): Auto-merges safe Dependabot updates. Runs on every pull request.
- **Template drift** (`drift.yml`): Checks the repository against the template it started from. Runs on demand.
- **Merge resolution** (`merge-resolution.yml`): Fails a PR that drops what main added without a deletion-explained line. Runs on every pull request.
- **Promote to production** (`production.yml`): Fast-forwards the production branch to the release tag. Runs when a release is published, on demand.
- **Release PR** (`release-please.yml`): Keeps one release PR open from the merged commits; its merge tags the release. Runs on push.
- **Security scan** (`security.yml`): Secret scan (gitleaks) and workflow scan (zizmor); both are required checks. Runs on every pull request, in the merge queue, on push.

<!-- krizaka:workflows:end -->

## Licence

[FSL-1.1-ALv2](LICENSE.md) (Functional Source License, Apache-2.0 future licence) © Technologies Krizaka Inc. — read,
run, modify and self-host it for any purpose except offering a competing service; each version becomes Apache-2.0 two
years after its release. Commits before the licence change remain [Apache-2.0](LICENSE-APACHE) — see [NOTICE](NOTICE)
and ADR-031. Kridoc's names and birds are not licensed: [trademark policy](https://github.com/krizaka/.github/blob/main/TRADEMARKS.md).

## Deploys

A release train, as krizaka-com runs it: release-please keeps one « chore: release » pull request; merging it tags `vX.Y.Z`, and
`production.yml` fast-forwards the `production` branch to the tag (`scripts/promote-production.mjs`, never forced, never backwards).
The App Platform app `kridoc` (`.do/app.yaml`, www.kridoc.com) deploys from `production`, never from `main`.

## Layout

As Verikora and Folioviv: `apps/web` (this site), room kept for `apps/mobile` (Expo) and `apps/desktop` (Tauri) and for `packages/*`
(the workspace is `apps/*` + `packages/*`). Mobile and desktop come once the design phase sets their scope (krizaka-internal#1916).
