# System map • Mahmud Portfolio

CMS discovery and hosting controls use portfolio/admin-centers.js, src/lib/discovery.ts, src/lib/hosting.ts and src/lib/hosting-admin.ts. SystemCheck stores the index settings and meter snapshot. Dockerfile, compose.yaml and scripts/start-hosting.mjs deploy the target. scripts/migrate-media.mjs rewrites a local rehearsal copy.

[ছবি, সার্চ ও হোস্টিং বদলের গাইড](HOSTING_AND_DISCOVERY_BN.md)

[Ask MH retrieval](../src/lib/portfolio-relevance.ts) ranks public records selected by [public routes](../src/routes/public.ts). [Journal routes](../src/routes/content.ts) support a card-only response at /api/public/content?view=cards.

[Production setup](PRODUCTION_SETUP_BN.md) · [Contact verification client](../portfolio/inquiry-submit.js) loads on submit. [Public routes](../src/routes/public.ts) expose the site key via GET /api/public/inquiry-verification and verify the inquiry action on POST /api/public/inquiries. Keys are configured together.

[Documentation hub](INDEX.md) · [Stack](#stack) · [Request flow](#flow) · [Features](#features) · [API](#api) · [Database](#database) · [Integrations](#integrations) · [Development](DEVELOPMENT.md)

Use the linked implementation for exact fields and current behavior. Paths in code spans are relative to the repository root. Environment variable names below identify configuration inputs only.

<a id="stack"></a>
## Technology and hosting

| Layer | Technology | Responsibility and source |
|---|---|---|
| Browser | HTML, CSS, vanilla JavaScript | [portfolio/](../portfolio/) holds the public site, admin shell, visual editors and assets. [styles.css](../portfolio/styles.css) and [theme runtime](../portfolio/theme-runtime.js) control shared presentation. |
| Runtime | Node.js >=20 and <25, npm, TypeScript 5, tsx | [package.json](../package.json) declares supported versions and commands. [Lockfile](../package-lock.json) resolves dependencies. [Compiler settings](../tsconfig.json) and [CI](../.github/workflows/quality.yml) define build expectations. CI uses Node 22. |
| Web application | Express 5 | [Local entry](../src/server.ts) connects to PostgreSQL. [Application](../src/app.ts) composes middleware, routes, HTML responses and static delivery. |
| Production | Vercel Functions and cron | [vercel.json](../vercel.json) rewrites requests to [api/index.ts](../api/index.ts), which exports the same Express app. The build runs migration and seed scripts with environment-specific guards. |
| Data | PostgreSQL through Prisma 6 | [Schema](../prisma/schema.prisma) uses DATABASE_URL. [DB client](../src/lib/db.ts) manages the application connection pool. [Migrations](../prisma/migrations/) define structural changes. The database host and credentials belong to the deployment environment. |
| Validation and access | Zod, bcryptjs, jsonwebtoken, cookie-parser | [Authentication](../src/lib/auth.ts), [account security](../src/lib/admin-access-security.ts) and [RBAC](../src/lib/rbac.ts). Check server permissions even when the UI hides a button. |
| HTTP controls | Helmet, CORS, express-rate-limit, Morgan | [Middleware registration](../src/app.ts) controls headers, origins, request limits and logging. |
| Files and exports | Vercel Blob, AWS SDK for S3, ExcelJS, PDF.js | [Storage adapter](../src/lib/storage.ts), [analytics workbook](../src/routes/analytics.ts), [PDF preparation](../scripts/prepare-pdf-reader.mjs). See [storage boundaries](#integrations). |
| Verification | Node test runner, Playwright, GitHub Actions | [Focused checks](../scripts/) · [Browser specs](../tests/) · [Workflows](../.github/workflows/). |

<a id="flow"></a>
## Request and publishing flow

```mermaid
flowchart TD
  B[Browser] --> V[Vercel routing]
  V --> E[Express app]
  L[Local server] --> E
  E --> H[HTML and portfolio assets]
  E --> P[Public routes and published content]
  E --> A[Auth and admin access checks]
  A --> C[CMS and Studio APIs]
  C --> R[Drafts, revisions and publishing]
  R --> D[Prisma and PostgreSQL]
  P --> D
  C --> M[Media storage adapter]
  E --> I[Server integrations]
```

**Reading a page.** Start in [src/app.ts](../src/app.ts) for the URL, SEO and redirects. Follow the HTML script tags into the browser module, then follow its fetch URL to the [router](#api). Public responses must filter private, draft and deleted records.

**Editing a page.** Trace the admin control through the authenticated route, validated payload, Prisma write and revision logic. Check the corresponding public projection separately. Standard CMS settings and Studio drafts have different save semantics. Verify publish, preview and restore for the specific resource before promising that a save is private.

<a id="features"></a>
## Feature ownership

| Screen or path | Start in the browser | Server and persistence |
|---|---|---|
| Home `/` | [index.html](../portfolio/index.html) · [app.js](../portfolio/app.js) · [theme modules](../portfolio/homepage-theme-modules.js) | [Public homepage and settings](../src/routes/public.ts) · [hero config](../src/lib/hero-config.ts) · SiteSettings and HomepageSection |
| Header, menu sets and mobile navigation | [Navigation](../portfolio/production-navigation.js) · [menu sets](../portfolio/menu-sets.js) · [responsive behavior](../portfolio/responsive.js) | [Presets](../src/lib/navigation-presets.ts), NavigationPreset and legacy navigationConfig. Check both the global fallback and named widget selection. |
| Work `/work.html`, `/work/:slug` | [Archive](../portfolio/work.js) · [project](../portfolio/project.js) · [detail styling and interactions](../portfolio/project-polish.js) | [Project projection](../src/lib/public-project.ts) · [related work](../src/lib/related-projects.ts) · [case study contract](v2-case-study-contract.md) |
| Journal `/blog.html`, `/journal/:slug` | [Journal](../portfolio/blog.js) · [home carousel](../portfolio/homepage-journal-carousel.js) | [Content router](../src/routes/content.ts), Content records and published filtering |
| Hire, Studio and presentations | [Recruiter](../portfolio/hire.js) · [client journey](../portfolio/studio.js) · [presentation](../portfolio/presentation.html) | [Recruiter](../src/lib/recruiter.ts) · [Studio](../src/lib/studio.ts) · [presentation](../src/lib/presentation.ts). Public /studio is distinct from the CMS editors. |
| Services `/services`, `/services/:slug` | [Landing](../portfolio/services-landing.js) · [CMS controls](../portfolio/admin-services-landing.js) · [detail](../portfolio/service.html) | [Public services](../src/routes/public.ts) · [inquiry routing](../portfolio/inquiry-routing.js). Preserve quote-only pricing. |
| Creative Lab `/creative-lab`, tool and demo routes | [Catalog](../portfolio/creative-lab.js) · [registry](../portfolio/creative-tool-module-registry.js) · [admin](../portfolio/admin-creative-tools.js) | [Public tools](../src/lib/creative-tools.ts) · [admin](../src/routes/creative-tools-admin.ts). Check each tool’s published state and distinguish a demo from a working engine. |
| CMS and account | [admin.html](../portfolio/admin.html) · [admin.js](../portfolio/admin.js) · [extensions](../portfolio/admin-addendum.js) | [Account routes](../src/routes/auth.ts) · [session and restore guards](../src/lib/auth.ts) · [workspace idle lock](../portfolio/admin-session.js) · POST `/api/auth/activity` · [CMS](../src/routes/admin.ts). The configured private login path can affect access. |
| Page Studio | [Editor](../portfolio/page-studio.js) · [devices](../portfolio/studio-responsive.js) · [renderer](../portfolio/page-studio-renderer.js) · [QA](../portfolio/widget-qa.html) | [Schema, registry and defaults](../src/lib/page-studio.ts) · [private routes](../src/routes/page-studio.ts) · [public projection](../src/routes/page-studio-public.ts) |
| Homepage Studio | [Editor](../portfolio/homepage-studio.js) · [runtime](../portfolio/homepage-studio-runtime.js) | [Homepage schema](../src/lib/homepage-studio.ts) uses HomepageSection.config under `homepage_studio_state`. Verify both the published layout and existing homepage fallback. |
| Client portal and reviews | [Manager](../portfolio/client-portal-admin.js) · [review](../portfolio/creative-review.js) | [Workspace](../src/routes/review-workspaces.ts) · [public review](../src/routes/public-reviews.ts) · [access checks](../src/lib/review-access.ts) |
| Media, brand assets and uploads | [Library](../portfolio/admin-media-library.js) · [fallback](../portfolio/public-media.js) | [Media listing](../src/lib/media-list.ts) · [reference handling](../src/lib/media-bulk-refs.ts) · [storage](../src/lib/storage.ts) |
| Ask MH and CMS writing assistance | [Public chat](../portfolio/ai-assistant.js) · [CMS assistant](../portfolio/admin-ai-assist.js) | [Public assistant](../src/routes/public.ts) · [CMS AI](../src/routes/cms-ai.ts) · [usage](../src/lib/assistant-insights.ts) · [token accounting](../src/lib/ai-usage.ts) |
| Analytics, SEO and maintenance | [Analytics events](../portfolio/analytics.js) · [monitor](../portfolio/admin-monitor.js) · [audit](../portfolio/admin-link-audit.js) · [SEO](../portfolio/admin-seo.js) | [Metrics](../src/routes/analytics.ts) · [SEO](../src/routes/seo.ts) · [operations](../src/routes/operations.ts) · [backup](../src/lib/backup-restore.ts) |

<a id="api"></a>
## API ownership

Mount order and middleware live in [src/app.ts](../src/app.ts). These are prefixes for locating code. Inspect the handler for its actual HTTP verb, role, validation and response.

| Prefix | Router | Purpose |
|---|---|---|
| /api/auth | [auth.ts](../src/routes/auth.ts) | Login, sessions, MFA, recovery, team and access settings |
| /api/public | [public.ts](../src/routes/public.ts) | Public content projections, inquiries, chat, errors and shares |
| /api/admin | [admin.ts](../src/routes/admin.ts) | Site settings, projects, dashboard, media and CMS actions |
| /api/public/content and /api/admin/content | [content.ts](../src/routes/content.ts) | Journal read and management routes mounted under /api |
| /api/admin/ai-content | [cms-ai.ts](../src/routes/cms-ai.ts) | Authenticated writing support |
| /api/admin/creative-tools | [creative-tools-admin.ts](../src/routes/creative-tools-admin.ts) | Catalog editing and publication |
| /api/admin/page-studio | [page-studio.ts](../src/routes/page-studio.ts) | Custom pages, reusable blocks, navigation and /homepage-studio |
| /api/public/page-studio | [page-studio-public.ts](../src/routes/page-studio-public.ts) | Published pages, layout and dynamic data |
| /api/admin/review-workspaces | [review-workspaces.ts](../src/routes/review-workspaces.ts) | Client review administration |
| /api/public/reviews | [public-reviews.ts](../src/routes/public-reviews.ts) | Token-scoped review access |
| /api/analytics and /api/admin/analytics | [analytics.ts](../src/routes/analytics.ts) | Events, reports, monitor and exports |
| /api/admin/seo | [seo.ts](../src/routes/seo.ts) | Metadata, indexing, redirects and Search Console |
| /api/admin/maintenance | [maintenance.ts](../src/routes/maintenance.ts) | Maintenance and recovery operations |
| /api/admin/operations | [operations.ts](../src/routes/operations.ts) | Health, recovery and operational checks |

<a id="database"></a>
## Database map

All models below use the PostgreSQL datasource in [schema.prisma](../prisma/schema.prisma). Follow the actual relations, unique constraints and indexes there. JSON subfields also have TypeScript contracts. A storage key or URL in PostgreSQL does not preserve the original file.

| Domain | Prisma models | What they hold |
|---|---|---|
| Identity | `User`, `AdminSession`, `PasswordResetToken` | Accounts, session revocation, time-limited password recovery |
| Portfolio | `Project`, `ProjectMetric`, `Content`, `Brand`, `Testimonial` | Projects, evidence-backed results, journal, logos and testimonials |
| Global configuration | `SiteSettings`, `HomepageSection` | Theme, slider, skills, hero, navigation, inquiry and Studio configuration, section order and layout |
| Page authoring | `CustomPage`, `PageTemplate`, `ReusableBlock`, `NavigationPreset` | Page data, templates, shared blocks and menu sets |
| Classification and embedding | `TaxonomyTerm`, `PageTaxonomyAssignment`, `TrustedEmbedSource` | Terms, page assignments and allowed embed sources |
| Creative Lab | `CreativeTool` | Tool catalog and publication state |
| Media | `Media` | Asset metadata, provider, size and references |
| Leads | `Inquiry`, `InquiryActivity`, `BusinessDocument` | Form submissions, routing tags, follow-up activity and admin-only quotes, proposals and invoices in [operations](../src/routes/operations.ts) |
| Sharing and reviews | `PreviewToken`, `ProjectReview`, `ReviewWorkspace`, `ReviewVersion`, `ReviewAccessToken`, `ReviewComment`, `ReviewDecision` | Preview access, legacy reviews and versioned review workflows |
| Search | `SeoSettings`, `EntityProfile`, `RedirectRule`, `SeoAuditIssue`, `IndexNowSubmission` | SEO policy, entity data, redirects, audit and submissions |
| Traffic | `AnalyticsEvent`, `AnalyticsDaily` | Event history and daily aggregates |
| Assistant | `AssistantTurn`, `AssistantDay` | Shared conversation turns and daily request counts |
| History and recovery | `ActivityLog`, `ContentRevision`, `BackupRecord` | Actions, revisions, backup metadata and optional payloads |
| Operations | `SystemCheck`, `EmailDelivery`, `ErrorIncident` | Service observations, email status and captured incidents |

<a id="integrations"></a>
## Integrations and recovery boundaries

| Integration | Code and setup | What to check |
|---|---|---|
| PostgreSQL | [DB client](../src/lib/db.ts) · [environment template](../.env.example) | Use isolated development credentials. A fresh clone contains no live database. Verify the provider and retention in deployment settings. |
| Media and CDN | [Storage](../src/lib/storage.ts) · [media recovery](../scripts/media-recovery.mjs) | Vercel Blob was observed in production during the Phase 4 check. S3-compatible, GitHub and local paths depend on configuration. [Production validation](../src/lib/env.ts) currently requires a Blob token. Browser transfer samples do not establish CDN invoices or total bandwidth. |
| Resend | [Inquiry delivery](../src/lib/email.ts) · [password recovery](../src/lib/password-reset.ts) | Verify sender, permitted recipient and delivery separately. Never paste reset links or secrets into Git. |
| Gemini | [Key selection](../src/lib/assistant-keys.ts) · [CMS assistant](../src/lib/cms-ai.ts) | Verify model configuration, quota handling and private-data boundaries. A usage count is separate from provider billing. |
| Search Console and IndexNow | [Search routes](../src/routes/seo.ts) · [IndexNow](../src/lib/indexnow.ts) | Search Console requires OAuth configuration and a property. A sitemap alone does not establish a connection. |
| Daily care | [Schedule](../vercel.json) · [handler logic](../src/lib/scheduled-care.ts) | /api/cron/daily-care at 20:15 UTC in the checked-in configuration. Check CRON_SECRET and actual execution history independently. |
| Recovery | [Schedule](../scripts/backup-schedule.mjs) ·  [Off-site workflow](../.github/workflows/offsite-recovery.yml) · [Bengali runbook](OFFSITE_BACKUP_RUNBOOK_BN.md) | Keep code, database, original media and separately managed secrets recoverable. Rehearse restores on an isolated target. A BackupRecord alone cannot demonstrate disaster recovery. |

[Back to documentation](INDEX.md) · [How to change this system](DEVELOPMENT.md)

### Private recovery notes
The Migration panel in portfolio/admin-centers.js links to portfolio/recovery-notes.html. The standalone reader uses browser Web Crypto, PBKDF2-SHA256 (600,000 iterations) and AES-256-GCM with random salt and IV. It stores encrypted JSON on-device only. No database table or server API receives notes. Retain the reader and export separately from the notes password. When changing the inline script, refresh its CSP hash and rerun the encrypted recovery notes browser tests.
