# Portfolio release history

## Private recovery notes

Added local encrypted recovery notes, offline reader, export, lock timer and device recovery instructions to Migration Center.

## Unreleased · Discovery and hosting

Added AI index preview, crawler settings, usage and migration checks, optional billing alerts, encrypted source export, local media remapping and Docker deployment. See the hosting guide for setup and rehearsal requirements.

[ছবি, সার্চ ও হোস্টিং বদলের গাইড](docs/HOSTING_AND_DISCOVERY_BN.md)

## Content phases 7–14

- Home shows counts from published projects and journal entries. Case studies link to their original Behance presentations and eligible related reading.
- Project inquiries have a guided brief and service-specific prompts. The WhatsApp shortcut on case studies prepares a reference to the current project.
- Project and article pages include breadcrumb JSON-LD. Journal cards use a smaller cached response and stop rotating offscreen, during keyboard reading and on request.
- Ask MH ranks public projects and journal summaries before requesting a reply. Recommendation links use local paths from public records.
- Updated visual checks for the current homepage order, CMS section identifiers, quote navigation and assistant links. Isolated browser suite output directories.
- [বাংলা ব্যবহার নির্দেশিকা](docs/CMS_GUIDE_BN.md)

## Settings and navigation follow-up

- Activity lists scroll independently. Settings tabs stay in place on hover and inquiry status has a dedicated field.
- Control Center centers service status and links directly to the Ask MH editor.
- Menu Manager now has shortcuts to links, device preview and locations. Brands opens the seven-logo sample gallery by default. Demo marks do not imply a client relationship.

## CMS and public layout improvements

- Journal entries now use the project reorder animation and can be dropped above or below a target. Project filters no longer hide Journal controls.
- Menu Manager finds links by label or URL and keeps parent links in view. Batch Import groups each demo workbook with its instructions.
- Aligned homepage visibility controls, Work and Journal filters, Activity search and SEO Health actions. Shared scrollbar styling covers the public site and Studio.

## Production setup and contact verification

- [Bangla production guide](docs/PRODUCTION_SETUP_BN.md) covers five integrations and launch checks.
- Home and published Page Studio inquiries share on-demand Turnstile verification. Configure both keys together after deployment. The default remains off.

## Improvement plan 12 · Public layout and navigation

- Use a two-column tablet menu through 1024px, keep named submenus readable and improve focus visibility and hero spacing.
- Balance headings and archive interactions. Short cross-page fades respect reduced motion.
- Redirect /work and /journal to the existing archives while keeping query parameters. The individual project and article URLs stay unchanged.

## Improvement plan 11 · Account security and maintenance

- Account shows personal sign-in and lockout events, including warnings over a rolling 24 hours. No new database columns.
- Weekly Quality runs include dependency checks and disposable PostgreSQL recovery. Dependabot proposes npm and workflow updates via PR.

## Improvement plan 10 · AI and automation

- Generate a project description from a selected field. SEO drafts now target the SEO description instead of overwriting their source. Stale suggestions cannot overwrite edits to the destination.
- Review a downsized JPEG for alt text, or edit a redacted inquiry excerpt before requesting topic and priority. Nothing is sent to Gemini without confirmation. Applying a suggestion leaves the actual save to the editor.
- Search the Ask MH library. View metered Ask MH and CMS activity by model for the current UTC day. Browser-local rates yield an estimate only. No database migration required.


## Performance, Studio and client documents · improvement plan 7–9

- Responsive public Blob variants for cards, selected covers, slider and CMS thumbnails. Load preview-only CSS on demand and collect LCP, CLS and INP samples when analytics is enabled.
- Homepage Studio preview selection and optional four-second server draft autosave. Page Studio marks eligible text for in-place editing.
- Lead Center admin documents with line items, PDF printing, invoice conversion and manual payment status. Additive migration 0035. Private exports include documents. Anonymizing a lead erases linked documents. Calendar reminders plus optional count-only daily alerts.


## Phase 8 · Studio editing

- Homepage Studio can copy a module with its children into another destination in the same tab. Each copy has independent IDs. Fixed overlapping library filters at desktop widths.
- Both Studios now support keyboard duplication, save and history controls. Editor shortcuts leave native text editing intact. Regression coverage includes nested-to-root paste, undo, redo and draft save.

## Phase 7 · Homepage delivery

- Coalesce repeated public settings, project and testimonial reads on the homepage. Preload the configured hero and request responsive AVIF/WebP on Vercel with an original-image fallback.
- Verified Search Console URL-prefix ownership and submitted the sitemap. CMS reporting requires separate OAuth setup.

## Phase 5 and Phase 6 · Frontend and production audit

- Homepage project cards allow two caption lines. Motion preferences apply when moving from a service to selected work.
- Contact visitors can switch between a question, a project and a hiring inquiry while keeping their message. Existing service and assistant shortcuts still populate the form.
- Work archive links remember the query, category, order, compact view and saved-only filter. Bookmarks themselves stay in the current browser.
- Client review adds keyboard version switching, clearer feedback permissions and progress, and fallback states for unavailable previews.
- Fixed keyboard focus after activating the public skip link. Tested on Home, Work, Services and Journal.
- Updated the Services editor test to wait for CMS initialization. Homepage Studio drag checks now verify the actual source and drop target. Added archive history and keyboard navigation coverage.
- Local verification included isolated PostgreSQL restore and rollback. No schema migration or new credentials required. See the [owner guide](docs/CMS_GUIDE_BN.md).

## Phase 4 · Monitoring and analytics

- Admin Analytics now reports five-minute active visitors, recent paths, request and database timings, completed media storage and sampled browser transfer.
- Compare the latest rolling week with the prior week, download CSV and review Ask MH outcomes and attributed inquiries.
- Check the existing Search Console connection and run a bounded public HTML and image audit. Scan requests omit credentials and stop at redirects.
- Uses existing data models. No new credentials, scheduled email, migration or publishing changes. See docs/CMS_GUIDE_BN.md.

## Page Studio · Phase 3

- Browse widget thumbnails and open a rendered example before insertion. Edit matching plain text in the canvas.
- Copy independent widgets between pages in one session. Check nesting and widget limits on insertion.
- Set shared defaults for newly inserted widgets, then adjust typography, spacing and color per widget. Override dimensions by device.
- Retry draft saves and compare saved revisions with the current page before restoring. Refined inspector and management panel controls.
- Existing published pages need no migration. See docs/CMS_GUIDE_BN.md for usage.

## Page Studio new-page dialog

- Close and Cancel now dismiss the dialog without validating required fields. Create Page still validates the title and slug.
- Added desktop, tablet and mobile browser coverage for closing, cancelling, Escape and creating a draft.

## Page Studio canvas and publishing review

- Added pointer and touch drag insertion into the canvas and nested sections, with visible drop positions and a mobile canvas overlay.
- Added a clickable page review with widget-specific errors and heading warnings. Floating cards now stay inside their section as the viewport changes.
- Deferred CMS workspace panel requests until the workspace is ready. Added browser coverage for dragging, review navigation and responsive cards.

## Individual Page Studio widgets

- Added 15 independently selectable, editable and persisted widget types, bringing the registry to 62. Find them under Widgets → Site widgets. The nine section kits remain available.
- Added entrance animation settings and grouped advanced styles. Added separate skills and tools, sliders, cards, a phone mockup with a sample screen, a form, a counter, a ribbon and a typewriter heading.
- Added desktop, tablet and mobile checks, draft round-trip coverage, schema tests, reduced-motion checks and a simulated inquiry retry. The public QA fixture disables real submissions.

## Page Studio section kits and site content

- Added nine one-click combinations of editable widgets. Each kit appends to the draft and can be undone as a group.
- Added Skills & Tools from visible CMS entries with collection, featured, column and detail controls.
- Added stacked project cards and a scrollable journal feed with optional autoplay. Existing layouts retain tabs and grid defaults.
- Added a fixture draft round trip through the editor and server schema, public field filtering tests, kit checks at three widths and updated the QA gallery.

## Studio widget library and previews

- Page Studio now supports grouped search, browser-local pins, page usage counts, keyboard insertion and placement before or after a selected block.
- Homepage Studio adds module search, category filtering, result counts and responsive library controls.
- Browser regression coverage includes pin persistence, keyboard selection, insertion order, undo, read-only controls and clearing an empty search.

## Journal, maintenance and dependency fixes

- Site Maintenance counts active Media Library records across storage providers, excluding trashed assets.

- Added space for the raised Journal card border and adjusted the storage status so CONFIGURED stays on one line.
- Updated locked dependencies and scoped compatibility overrides for Prisma, Vercel and ExcelJS. Added a disposable database check for both XLSX import previews.

## Live audit fixes

- Reduced the full TMNT gallery board from 3.14 to 1.90 MiB at 1920 × 7040. Migration 0031 updates the bundled file size without changing links or captions.

- Migration 0030 fills only the six reviewed public project descriptions if still empty and unchanged. Future edits remain under Projects → Edit → SEO.

- Project galleries now resolve local images from the site root on nested work pages.
- Both Studio toolbars reflow on narrower screens. Ask MH supports Escape and renders bold emphasis without parsing answer HTML.
- Dashboard totals include custom journal types and use public scheduling rules. The SEO count excludes client-only and future projects.

<a id="release-2026-12-21"></a>
## 2026-12-21 · Production · Phases 08–12

[বাংলা CMS গাইড](docs/CMS_GUIDE_BN.md) · [লাইভ সেটআপের অবস্থা](docs/CMS_GUIDE_BN.md#live-status)

| পর্যায় | main commit | পরিবর্তন |
|---|---|---|
| 11–12 | [0ef4d16](https://github.com/DeveloperMahmud/mahmud_portfolio/commit/0ef4d1699b59238ccc10662f5fc327211453108f) | শেয়ার ছবি, crawler নিয়ম ও দৈনিক ব্যাকআপ যাচাই |
| 08–10 | [f7ea2b5](https://github.com/DeveloperMahmud/mahmud_portfolio/commit/f7ea2b545f7216ed17d25dda2871a44cc70e614b) | ক্লায়েন্ট রিভিউ, ড্যাশবোর্ড ও Gemini fallback |

Vercel deployment ও GitHub-এর ৯টি চেক সফল হয়েছে। লোকাল ৩৪৩টি টেস্ট ও লাইভ ৯টি রিড-অনলি চেক পাস করেছে। sitemap-এর ৪৭টি পেজেই একই ছবির জন্য Open Graph ও Twitter ট্যাগ পাওয়া গেছে। আগের ১৬টি পেজের শেয়ার ছবির ঘাটতি মিটেছে। দৈনিক ব্যাকআপের কোড প্রকাশিত হয়েছে। চালু করতে [সেটআপের ধাপ](docs/CMS_GUIDE_BN.md#phase-12) দেখুন।

### Phase 12 · Recovery checks

- The daily job checks the stored payload, record status, expiry, manifest and checksum before confirming a copy. A failed check preserves the record and returns HTTP 503.
- System Health accounts for the CMS backup export switch. The recovery rehearsal covers daily repeats, missing data, corruption and expiry.
- Use `npm run test:smoke -- --read-only` with SMOKE_BASE_URL to omit the invalid inquiry POST.

### Phase 11 · Social previews and crawler rules

- Public pages share one Open Graph and Twitter image selection rule. Page image, cover, site default and branded JPEG are tried in order. SVG covers remain on the page.
- Named crawler groups inherit the private path exclusions. The sitemap link uses the configured canonical origin.
- Added PostgreSQL checks for published and excluded records, canonical links, social images and sitemap paths.

### Phase 10 · Ask MH

- Use the legacy Gemini secret only when Primary is empty. Deduplicate the backup across Ask MH and CMS suggestions.
- Ask MH respects per-process 429 cooldowns, shares a 12-second provider deadline across attempts and returns generic public error messages.
- Operations shows successful fallback answers over 24 hours. Added simulated provider and disposable PostgreSQL tests. No schema change.

### Phase 09 · Dashboard

- Added process-local median and P95 response times, sample size and 5xx count for completed public API responses. Only administrators receive this snapshot.
- Added tracked sessions with form starts and submissions to dashboard performance. Partial reports omit the rate.
- Added a disposable PostgreSQL dashboard rehearsal and responsive browser checks. No migration required.

### Phase 08 · Client Portal

- Portal Manager-এ ভার্সন অনুযায়ী মন্তব্য, সিদ্ধান্ত, তারিখ ও সর্বশেষ সিদ্ধান্ত দেখা যায়। **Refresh feedback** অসম্পূর্ণ progress edit অক্ষত রাখে। **Export review history** সব ভার্সনের রেকর্ড JSON আকারে দেয়।
- Client Portal-এ ভার্সন বদলালে অসম্পূর্ণ মন্তব্য ও সিদ্ধান্ত আলাদা থাকে। অনুমোদনের আগে ভার্সন নিশ্চিত করতে হয়। মেয়াদ শেষ হলে ফর্ম বন্ধ হয়।
- একই সময়ে ভার্সন যোগ, পুরোনো progress সেভ, লিংক বাতিল ও পোর্টাল বন্ধ করার সময় ডেটাবেসে যাচাই যোগ হয়েছে। Progress API ব্যবহার করলে বর্তমান workspace-এর `updatedAt` মানটি `expectedUpdatedAt` হিসেবে পাঠান।

## 2026-12-20 · Production · Phases 01–07

[0d6e87a](https://github.com/DeveloperMahmud/mahmud_portfolio/commit/0d6e87afcf298b7665b0756d1bf1267e59215a8d) · [CI ও লাইভ যাচাই](https://github.com/DeveloperMahmud/mahmud_portfolio/commit/dec541a) · [ব্যবহার নির্দেশিকা](docs/CMS_GUIDE_BN.md#phase-01)

### Phase 07 · Menu Manager ও অডিটের পরের সংশোধন

- একই মেনু দুই ট্যাব থেকে বদলালে পুরোনো সেভ, প্রকাশ, রিস্টোর ও ডিলিট আটকে যায়। নতুন মেনুকে লোকেশন দিলে আগের মেনুর ইতিহাসেও সেই পরিবর্তন থাকে।
- সাতটি প্রধান পেজে ডিফল্ট শেয়ার ইমেজ যুক্ত হয়েছে। SEO-তে নিজের ছবি দিলে সেটিই প্রাধান্য পায়। প্রজেক্টের পুরোনো আপেক্ষিক কভার লিংকও ঠিক করা হয়েছে।
- আলাদা PostgreSQL ডেটাবেসে মেনু, Creative Tools, Studio ও ব্যাকআপ পরীক্ষা চালানোর জন্য CI-তে আলাদা জব রয়েছে।

### Phase 06 · স্টুডিও ড্রাফট ও রিভিশন

- Page Studio ও Homepage Studio এখন পুরোনো ট্যাব থেকে প্রকাশ, প্রকাশ বন্ধ বা রিভিশন ফিরিয়ে আনার চেষ্টা থামায়। অন্য API ক্লায়েন্ট থাকলে এই অনুরোধগুলোতে সর্বশেষ `expectedUpdatedAt` পাঠাতে হবে।
- Homepage Studio-তে সেভ চলার সময় নতুন এডিট থাকলে তা ড্রাফটে থাকে। সরিয়ে দেওয়া Proof Strip ও Creative Lab পুনরায় যোগ হয় না।
- Page Studio-তে Undo/Redo সর্বশেষ সেভের সংস্করণ ধরে রাখে। রিভিশন থেকে পেজ সেটিংস ও সংরক্ষিত ট্যাগ ফিরিয়ে আনা যায়। Homepage Studio-তেও Restore করার আগের ড্রাফট ইতিহাসে থাকে।

### Phase 05 · প্রজেক্ট ডিটেইলস

- প্রজেক্টের কনটেন্ট অনুযায়ী Compare, Process, Design system, Gallery, Results ও Related work-এর সরাসরি লিংক দেখা যায়।
- Before/After ছবির মাঝের হাতল টেনে বা নিচের স্লাইডারে কিবোর্ড দিয়ে তুলনা করা যায়। লম্বা ছবির উচ্চতা স্ক্রিন অনুযায়ী সীমিত থাকে।
- Results ও Metrics ব্লকে বাছাই করা ফলাফল অগ্রাধিকার পায়। আলাদা ব্লক না থাকলে পাবলিক API থেকে পাওয়া ফলাফল দেখায়। কোটেশনের জন্য প্রজেক্টের লিংকসহ একটি বাটন রাখা হয়েছে।

### Phase 04 · হোমপেজ

- Homepage Project Spotlight-এর সক্রিয় প্রজেক্টে আলাদা Before ও After থাকলে তুলনা করা যায়। ছবিগুলো তুলনা খোলার সময় লোড হয়। একই শিরোনাম বারবার দেখানো এবং resize-এ একাধিক ক্লিক হ্যান্ডলার যোগ হওয়া ঠিক করা হয়েছে।
- Services থেকে কোটেশন চাইলে ফর্মে সার্ভিস বাছাই হয় এবং আগে লেখা মেসেজ অক্ষত থাকে। Hero-তে CMS-এর বুকিং স্ট্যাটাস আরও স্পষ্ট করা হয়েছে।

### Phase 03 · মিডিয়া লাইব্রেরি

- Media Library-তে ফোল্ডার ফিল্টার, একসঙ্গে ফোল্ডার বদল, WebP/JPEG প্রিভিউ এবং আলাদা কপি আপলোড যোগ হয়েছে।
- ১৫টি CMS মডেলের রেফারেন্স যাচাই করে Replace-এর আগে প্রভাব দেখা যায়। পুরোনো ছবি বহাল থাকে এবং ক্লায়েন্টের রিভিউ অপরিবর্তিত থাকে।
- Cleanup-এ পরের ব্যাচে যাওয়ার ব্যবস্থা এবং Check delivery-তে ফাইলের HTTP ও ক্যাশ তথ্য যোগ হয়েছে। [বাংলা নির্দেশনা](docs/CMS_GUIDE_BN.md)।

### Phase 02 · ব্যাকআপ ও রিস্টোর

- CMS ব্যাকআপ একই ডেটাবেস কানেকশনে একই সময়ের তথ্য পড়ে। শুধু export-এর রেকর্ড থাকলে ড্যাশবোর্ড সেটিকে সংরক্ষিত recovery copy ধরে না।
- অ্যাপের PostgreSQL pool-এ আলাদা সীমা নির্ধারিত না থাকলে ডিফল্ট প্রতি অ্যাপ ইনস্ট্যান্সে ৫টি কানেকশন। এটি সব ইনস্ট্যান্সের মিলিত সীমা নয়।
- অ্যাকাউন্ট নিষ্ক্রিয় বা পরিবর্তিত হলে সেশন আবার যাচাই হয়। একই অনুরোধে অ্যাডমিন ও রোল পরীক্ষার জন্য একই অ্যাকাউন্ট তথ্য ব্যবহার হয়। লগের সাধারণ credential ও ইমেইল আড়াল করার নিয়ম যোগ হয়েছে।
- [বাংলা গাইড](docs/CMS_GUIDE_BN.md) অনুযায়ী v2 JSON-এর সঙ্গে মূল মিডিয়া আলাদা করে কপি, যাচাই ও নতুন ফোল্ডারে পুনরুদ্ধার করা যায়। ক্লাউডের মূল ফাইল আগে ডাউনলোড করতে হবে।
- GitHub Actions-এ বিল্ড ও রিগ্রেশন টেস্টের পাশাপাশি আলাদা PostgreSQL-এ রিস্টোর মহড়া যোগ হয়েছে। এটি ডেপ্লয় করে না বা নিজে থেকে branch protection চালু করে না।

### Phase 01 · সাইট অডিট

- হোমপেজের লিংক, ব্যাকআপ, শেয়ার ছবি ও মিডিয়া ডেলিভারি পরীক্ষা করে পরের ধাপগুলোর অগ্রাধিকার নির্ধারণ করা হয়েছে। শেয়ার ছবি ও রিকভারির চূড়ান্ত পরিবর্তন উপরের ১১–১২ নম্বর ফেজে রয়েছে।

## ২০২৬-১২-১৮ — বর্তমান মেনু সম্পাদনা ও অনুপস্থিত ছবির বিকল্প

[কোড 0228316](https://github.com/DeveloperMahmud/mahmud_portfolio/commit/0228316) · [বাংলা ব্যবহারবিধি](docs/CMS_GUIDE_BN.md#existing-menus)

- **Menu Manager → Existing menus** থেকে প্রতিটি পেজের হেডার ও ফুটারের বরাদ্দ দেখা যায়। অন্য কোনো Studio সেট আগে সেভ করা থাকলেও ডিফল্ট হেডার খুঁজে পাওয়া যায়।
- **Import Site Settings** পুরোনো মেনু বন্ধ থাকলেও লিংক, ক্রম, সাবমেনু ও ডিভাইস সেটিংস আলাদা কপিতে আনে। **Edit automatic service links** দিয়ে Services-এর স্বয়ংক্রিয় তালিকা সম্পাদনাযোগ্য করা যায়।
- **Site Settings** থেকে সরাসরি Menu Manager খোলা যায়। আপডেট ইনস্টল করলে বিদ্যমান লাইভ মেনু নিজে থেকে বদলায় না।
- পাবলিক পেজ, Studio ও CMS-এর ছবি অনুপস্থিত থাকলে বা লোড না হলে ডার্ক ও লাইম রঙের [প্লেসহোল্ডার](portfolio/assets/media-placeholder.svg) দেখা যায়। ব্র্যান্ড ও আইকনের নিজস্ব বিকল্প বহাল আছে।
- বিল্ড, পারফরম্যান্স বাজেট, ৩২৬টি Node টেস্ট ও ৫টি মেনু ব্রাউজার টেস্ট পাস করেছে। লাইভে প্রকাশিত ফাইল যাচাই করা হয়েছে। মেনু সেভ ও প্রকাশের পরীক্ষা হয়েছে স্থানীয় পরীক্ষামূলক ডেটায়।

## ২০২৬-১২-১৭ — পুনর্ব্যবহারযোগ্য মেনু ও হোমপেজ কার্ড

- Menu Manager-এ নাম দিয়ে মেনু তৈরি, দুই স্তরের সাবমেনু, লিংক যাচাই, প্রিভিউ, ড্রাফট, পাবলিশ ও সংস্করণ ফেরানোর সুবিধা যোগ হয়েছে।
- Page Studio ও Homepage Studio-তে Menu set উইজেট এবং সাধারণ পেজের হেডার ও ফুটারের আলাদা বরাদ্দ যোগ হয়েছে। পুরোনো NavigationPreset সংরক্ষণ করে নতুন প্রকাশিত কপি তৈরি করতে migration 0029 প্রয়োজন।
- হোমপেজে Selected Work কার্ডে মাউস ও কিবোর্ডের প্রতিক্রিয়া যোগ হয়েছে। Reduced motion ও CMS-এর Still সেটিং বজায় থাকে।

## ২০২৬-১২-১৬ — হোমপেজের ক্রম, Studio ও Batch Import

- প্রথম স্লাইডারের পর Services ও Amazon এসেছে। ডিফল্টে সর্বোচ্চ ছয়টি কাজ, তারপর About, Skills, Tools, Creative Lab, Trust ও Process। দ্বিতীয় স্লাইডার, Journal এবং FAQ পেরিয়ে Contact।
- Homepage ম্যানেজারে ড্র্যাগ ও তীরের বোতাম দিয়ে সাজানো, FAQ সম্পাদনা এবং ফিল্টারভিত্তিক প্রজেক্ট সংখ্যা নির্ধারণ। নতুন ক্রমের জন্য আগের কাস্টম লেআউট মুছতে হবে না।
- Services, Studio, Hire, Work, Creative Lab ও Journal পেজে কাজের নমুনা, পড়ার লিংক ও যোগাযোগের পথ সাজানো হয়েছে। Recruiter Mode-এ যাচাই করা শিক্ষা ও সনদ যোগ করা যায়।
- Homepage Studio-তে Client Conversion প্রিসেট, ডিভাইসভিত্তিক দৃশ্যমানতা, মার্জিন, প্যাডিং, ন্যূনতম উচ্চতা, ডুপ্লিকেট সতর্কতা ও রিভিশন থেকে ড্রাফট ফেরানোর সুবিধা।
- Batch Import-এ Projects ও Content-এর জন্য আলাদা XLSX নমুনা। [বাংলা নির্দেশিকা](docs/CMS_GUIDE_BN.md#journey-20261216)

## ২০২৬-১২-১৬ — হোমপেজ ও CMS সংশোধন (main)

- **Selected Work** — সামনে বা পেছনের কার্ডের দৃশ্যমান ছবি ও শিরোনাম থেকে সরাসরি প্রজেক্ট খুলবে। কিবোর্ডে Tab দিয়ে কার্ড বেছে Enter চাপুন।
- **হোমপেজ** — About ও Skills লিংকের স্ক্রল অবস্থান, CV বাটনের হোভার এবং Contact ফর্মের ব্যাকগ্রাউন্ড ঠিক করা হয়েছে।
- **অ্যাডমিন** — SEO ট্যাব, প্রজেক্টের ড্র্যাগ হ্যান্ডেল ও এডিটরের সুইচের অ্যালাইনমেন্ট ঠিক করা হয়েছে। পাবলিক লিংক না থাকলে Projects তালিকায় কারণ দেখুন।
- **Page Studio ও Homepage Studio** — Soft Future থিমের ডিফল্ট রং বদলেছে। আগে প্রকাশিত পেজেও রং বদলাতে পারে। সংরক্ষিত কনটেন্ট অপরিবর্তিত থাকবে।
- **Client Portal** — ওয়ার্কস্পেস বদলালে আগের শেয়ার লিংক সরে যাবে। মোবাইলে ফর্মের লেবেল ও বাটনের বিন্যাসও বদলেছে।

<a id="preview-2026-12-15"></a>
## ২০২৬-১২-১৫ — প্রিভিউ আপডেট ও ব্যবহার নির্দেশিকা

**ব্রাঞ্চ** `codex/preview-2026-12-04` · **শেষ যাচাইকৃত অ্যাপ কমিট** [0b2f562](https://github.com/DeveloperMahmud/mahmud_portfolio/commit/0b2f56246a5158137c4381131448e6c3f279a208) · [সম্পূর্ণ বাংলা গাইড](docs/CMS_GUIDE_BN.md)

এই সারাংশে ১২–১৫ ডিসেম্বরের পরিবর্তনগুলো একসঙ্গে আছে। নিচের পুরোনো এন্ট্রিতে যেসব সেটিং বা পরীক্ষার অবস্থা আলাদা, সেগুলো ওই সময়ের রেকর্ড। এই সংস্করণটি গাইডসহ [323d04b](https://github.com/DeveloperMahmud/mahmud_portfolio/commit/323d04beeceb7b86c40cdab4997b6c082e203c56) পর্যন্ত main-এ মার্জ করা হয়েছে।

| কোথায় | কী বদলেছে | ব্যবহার |
|---|---|---|
| Homepage | টাইপিং ইন্ট্রো, নিজের পছন্দের ফ্লোটিং প্রজেক্ট কার্ড, মোবাইলে Skills ও Tools-এর ফাঁক, Trust, Process ও Testimonials-এর বিন্যাস | [হিরো ও লেআউট](docs/CMS_GUIDE_BN.md#home) |
| Slider Control ও Journal | আলাদা স্লাইডার, প্রজেক্ট বাছাই, শেষ থেকে প্রথম কার্ডে ফেরার অ্যানিমেশন, সাম্প্রতিক বা নির্বাচিত পোস্টের ক্যারোসেল | [স্লাইডার চালু করুন](docs/CMS_GUIDE_BN.md#sliders) |
| Services | মেনু এখন সরাসরি /services খোলে। ফোন মকআপ, ছবি, আইকন ও ফ্লোটিং কার্ড সম্পাদনা করা যায়। আগের পাবলিক Estimator এখন শুধুই Request a quote | [সার্ভিস ও কোটেশন](docs/CMS_GUIDE_BN.md#services) |
| Work ও Journal | সেভ, বুকমার্ক, গ্যালারি জুম, প্যান, ডিজাইনের সিদ্ধান্ত, রঙ কপি ও সম্পর্কিত কাজ | [কনটেন্ট তৈরি](docs/CMS_GUIDE_BN.md#content) |
| Dashboard ও Studio | কিবোর্ড সার্চ, একই ট্যাবে ড্রাফট ফেরানো, ডিভাইস প্রিভিউ, প্রকাশের আগে সমস্যা খোঁজা | [শুরু করুন](docs/CMS_GUIDE_BN.md#start) |
| Media ও পারফরম্যান্স | পেজ ধরে ব্রাউজ, রেফারেন্স ফিল্টার, একসঙ্গে ফাইল সরানোর আগে যাচাই, কম ডেটাবেস রিকোয়েস্ট, প্রায় ১৫০ KB হিরো WebP, স্ট্যাটিক অ্যাসেট ক্যাশিং | [মিডিয়া ও লোড](docs/CMS_GUIDE_BN.md#media) |
| Gemini | পাবলিক Ask MH-এর মডেল ও উত্তর নিয়ন্ত্রণ। CMS-এ নির্বাচিত লেখার পরামর্শ আলাদাভাবে রিভিউ করার সুবিধা | [AI ব্যবহার](docs/CMS_GUIDE_BN.md#ai) |
| Client Portal | কাজের অগ্রগতি, মাইলস্টোন, ভার্সন, মন্তব্য ও অনুমোদনের মেয়াদযুক্ত লিংক | [প্রথম পোর্টাল](docs/CMS_GUIDE_BN.md#portal) |
| Analytics ও SEO | কোন উৎস ও প্রথম পেজ থেকে ইনকোয়ারি এসেছে, সার্চ কুয়েরি, Google-এ চারটি মূল পেজের ইনডেক্স অবস্থা | [রিপোর্ট পড়ুন](docs/CMS_GUIDE_BN.md#reports) |
| System Health & Recovery | JSONB-তে ব্যাকআপ যাচাইয়ের সংশোধন, ম্যানুয়াল কপি, দৈনিক কপি ও ত্রুটির ইমেইলের ব্যবস্থা | [ব্যাকআপ](docs/CMS_GUIDE_BN.md#backup) · [সেটআপ](docs/CMS_GUIDE_BN.md#setup) |

### যাচাইয়ের রেকর্ড

- **প্রিভিউতে দেখা হয়েছে** — Vercel ডিপ্লয়, লগইন করা ড্যাশবোর্ড, পোর্টাল ম্যানেজার, ইনকোয়ারি রিপোর্ট ও Gemini-এর নমুনা উত্তর। একটি রিকভারি কপি সেভ করে ডাউনলোড অপশন দেখা হয়েছে। কোনো ক্লায়েন্টকে লিংক পাঠানো হয়নি।
- **আলাদা টেস্ট পরিবেশে** — বিল্ড, ৩২২টি Node টেস্ট, PostgreSQL-এ ৫২টি চেক, ব্রাউজারে Admin ৪৭টি, পাবলিক ৮২টি ও পোর্টাল ৪টি চেক পাস। ডেস্কটপ কিবোর্ড টেস্টের দুটি ছোট স্ক্রিন রান বাদ ছিল। দুই Studio-তে প্রকাশ ও ব্যাকআপ রিস্টোরের পরীক্ষা আলাদা ডেটাবেসে হয়েছে।
- **চালু বা যাচাই বাকি** — Google Search Console সংযোগ, ইমেইল ডেলিভারি, প্রোডাকশনে দৈনিক শিডিউল, লাইভ দ্বিতীয় Gemini key-তে স্বয়ংক্রিয় পরিবর্তন এবং CDN cache hit। আলাদা অফসাইট ব্যাকআপ প্রয়োজন।

## 2026-12-15 — CMS operations, insights and client progress

- In Projects and Journal, choose one field, consent to Gemini processing and review its suggestion before applying. Save manually.
- Open Client portal under Client relationships. Set progress and milestones, attach public-safe work and share a revocable review link. Requires migration 0028. Linked media is not confidential storage.
- Analytics now groups inquiry conversion by first observed source and landing page within the period. Earlier referrals are not backfilled. SEO includes top queries, impression-weighted position and Google URL inspection for main public sections when connected.
- Reduced homepage portrait transfer size and added a CDN policy for static assets. System Health reports process measurements, not total server utilization.
- Backup offers a manual CMS recovery copy. Production schedule runs daily at 20:15 UTC with CRON_SECRET (24+ random characters) and backup export enabled. Default retention 30 days. Keep independent off-site database and media backups. Recovery copies exclude uploaded binaries, client review records and inquiries.
- For incident counts by email configure ERROR_MONITORING_ENABLED=true, OPS_ALERT_EMAIL, RESEND_API_KEY, RESEND_FROM_EMAIL and enable email notifications. Preview rejects scheduled jobs.

## 2026-12-15 — Release audit and backup integrity

- Stabilize new v2 backup checksums across JSON object key reordering. Preserve original export validation and detect modified values or gallery order.
- Reject malformed collection rows before database conflict checks. Add an isolated export, skip-existing restore and recovery download test.
- Local checks passed with 312 Node tests and 153 browser checks. Two desktop-only cases skipped at smaller sizes. Live PostgreSQL recovery and authenticated preview checks remain open.

## 2026-12-15 — Phase 08 backend performance

- Use database pagination for ordinary and MIME-filtered media browsing and index known URLs once per request. Preserve full text, tag and reference filters.
- Reuse one reference catalog per bulk action, move eligible files to Trash atomically and report actual counts.
- Combine dashboard storage metrics, request six recent events, avoid duplicate settings and media reads, and debounce media search.
- Build, 309 Node tests, 43 admin checks and two new responsive notice checks passed locally with fixtures.

## 2026-12-15 — Media library pagination

- Browse past the first 40 assets. Select Page affects the current page only. Changing filters or pages clears selections.
- Reference filters search the full matching library. Ordinary browsing checks references only for the returned page.

## 2026-12-14 — CMS workflow and Studio previews

- Open workspace search from the sidebar or dashboard with Ctrl/Command + K. Jump to available pages, actions and editable project or journal records.
- Recover unsaved project and journal edits in the same tab. Save to the CMS explicitly. File inputs and passwords are excluded.
- Filter media by known references, clear bulk selections and avoid retaining hidden selections across filters.
- Show custom script errors in Homepage Studio preview only. Expand responsive widget, reorder and editor tests.

## 2026-12-14 — Work, Services and Journal

- Save projects or bookmark stories from their cards. Use the saved filter or clear filters to see all results. Saves stay in the current browser.
- Fit archive and journal filters into fewer rows on small screens. Improve cover sizing and reading controls.
- Jump to available Services sections, open one FAQ at a time and request a quote without publishing prices.

## 2026-12-14 — Interactive case studies

- Open the design decisions for a project, copy hex colours and browse up to three related public projects by category or service. The current and next projects are excluded.
- In Projects → Edit → Add Block, use DESIGN_DECISIONS with an items array of title and description pairs. DESIGN_SYSTEM uses label and value pairs. Hex values such as #C6FF4C enable copying. Projects without enabled blocks use the existing challenge, approach, process and outcome fields.

## 2026-12-14 — Project gallery

- Add Zoom 2× and Fit controls, panning and keyboard navigation. Keep the next project's thumbnail outside the current gallery and restore focus when the viewer closes.

## 2026-12-14 — Skills and Tools spacing

- Align mobile headings with the card edges, wrap long labels and use a single column on narrow phones.

## 2026-12-14 — Homepage presentation

- Fit the animated introduction to the CMS phrases, preserve mobile spacing and add subtle pointer movement to project prints.
- Refine scroll transitions, Selected Work captions, trust cards, process steps and testimonial controls.
- Remove automatic five-star claims from individual quotes. Show a saved average or the published testimonial count.

## 2026-12-14 — Homepage layout and floating artwork

- Adjust each hero project card’s artwork, corner symbol, size, position and rotation in Homepage. Reset individual cards or leave the image empty to use the project cover.
- Keep disabled homepage modules hidden and position stacked sliders after the featured slider in older Studio layouts. Tools and Skills now target separate sections.

## 2026-12-14 — Hero artwork controls

Adjust each project card's image, icon, horizontal and vertical position, size and rotation with a preview and per-card reset. Invalid settings are rejected. Failed custom images fall back to project thumbnails.

## 2026-12-14 — Choose hero projects

Select the first and second featured card in Homepage settings. The editor shows their thumbnails. Missing and repeated selections fall back to other eligible projects.

## 2026-12-14 — Floating project cards

Homepage hero settings now let editors customise the label, number of cards, motion and mobile visibility. Cards open real homepage projects and respect reduced motion.

## 2026-12-14 — Recovery, media and homepage

- Check backup age, expiry and manifest consistency. Scan media references including Homepage Studio once per request and show active and trash counts separately.
- Suppress invalid WhatsApp destinations beginning with zero. Use a country code in CMS settings.
- Tighten mobile hero spacing and update interactive project cards.

## 2026-12-14 — Slider Control

Stacked slider previews adapt to the space in the editor so both arrow controls stay reachable on narrow screens in all three preview modes.

## 2026-12-14 — Dashboard

Failed readiness checks now describe what needs attention in Homepage, Skills, Navigation, SEO and Projects. Check scores and publication settings stay unchanged.

## 2026-12-14 — Control Center

Ask MH now explains when Gemini credentials are missing and shows the saved preference separately. The editor respects restricted responses and uses a responsive form with a full-width instructions field.

## 2026-12-14 — Quote requests and portfolio refinements

- Replaced public estimates with Request a quote. Contact opens with an editable draft. Existing package notes remain in the CMS and the public settings response omits them.
- Added Ask MH model, pause, tone, editorial guidance and reply length controls. Credentials stay in the deployment environment.
- Added editable font pairing and CSS copying in Creative Lab. Updated the portrait interaction to use the hero area and respect motion preferences.
- Refreshed Hire, Studio and 404, including image priority, responsive layout and client-facing copy.
- Local coverage includes provider fallback simulation and quote privacy. Live access remains pending.

## 2026-12-14 — Portfolio roadmap, Preview

1. Added Chrome checks for the public layouts, including tablet coverage and service package editing.
2. Connected homepage availability and matching client projects to existing data. Applied theme radius, motion controls and gallery transitions.
3. Work supports device-local saved projects, category discovery, case comparisons, zoom and project-specific inquiry drafts.
4. Services → Project estimator supports up to 12 optional packages. Configure via Admin → Homepage → Services landing page → Project estimator. Estimates are indicative and do not submit inquiries automatically.
5. Journal adds bookmarks, article navigation, reading progress recovery, quote copying and a manual email-update request.
6. Creative Lab includes local palette extraction, JPEG quality, layout presets and phone mockups.
7. Ask MH offers a draft for review in Contact. No chat history is automatically forwarded.
8. System Health shows recorded assistant outcomes, large images and public project description gaps. No chatbot message text or provider credentials are logged in the new metrics.
9. Included Services in the sitemap, prioritized prominent imagery and tested for desktop, tablet and mobile regressions.

Checks use local fixtures. Provider billing, live form delivery, database writes, deployment and field performance require separate verification. Bookmarks use browser storage. No external newsletter service was provisioned.

## 2026-12-14 — Browsing work and writing

Added homepage grid/list switching, refreshed homepage sections, corrected archive sorting, and added Journal search, topic filtering, estimated reading time and next-story navigation. Project and article pages now offer a copy link action and progress indicator.

## 2026-12-14 — Homepage hero

The cinematic introduction now previews up to two homepage projects. Theme and Studio phrase updates preserve the animated headline and its caret.

## 2026-12-14 — Services page

Desktop and mobile Services links now open /services, including older Services entries pointing to /studio. The standalone Studio page remains accessible.

The dark and lime hero now supports three Media Library images, editable floating cards and service icons under Homepage → Services landing page. Existing published work remains available as fallback content.

This file records production-facing changes, compatibility notes, verification results, and the Git commit that introduced each release. Newest entries stay at the top.

## 2026-12-12 — অ্যাঙ্কর স্ক্রলের নির্ভুল অবস্থান

Skills, About ও Contact ন্যাভিগেশন এখন fixed header-এর ঠিক নিচে থামে। Anchor runtime-এর অতিরিক্ত ১৬px offset সরানো হয়েছে এবং desktop/mobile viewport-এ loopback Playwright দিয়ে যাচাই করা হয়েছে।

## 2026-12-12 — Homepage trust ও journal polish

হোমপেজে বর্তমান ডার্ক lime থিমের সাথে মিলিয়ে একটি trust section যোগ হয়েছে—clear direction, structured review, practical handoff এবং privacy-first inquiry। এগুলো factual workflow language, কোনো বানানো client সংখ্যা বা award নয়। Published CMS journal article থাকলে নতুন responsive journal cards নিজে থেকে দেখাবে; content না থাকলে section লুকানো থাকবে। Desktop ও mobile loopback preview-তে horizontal overflow ছাড়া যাচাই করা হয়েছে।

## 2026-12-12 — Stacked slider wrap ও Journal carousel

চারটি stacked project card-এ শেষ slide থেকে প্রথম slide-এ ফেরার সময় দূরের rear card jump করার সমস্যা ঠিক হয়েছে। Wrap guard এক ধাপের visual transition বজায় রাখে। Journal module এখন CMS থেকে Recent Published বা Selected Slugs mode-এ ৩–৭টি note নিয়ে auto/manual carousel চালায়। Homepage settings-এর নতুন Journal Module panel থেকে count, interval, pause-on-hover এবং selected slug order বদলানো যায়।

## 2026-12-12 — Dynamic service page system

`/services/:slug` পেজে dark-lime service ribbon, trust panel, process timeline, dynamic packages এবং matching published work যোগ হয়েছে। Content service CMS profile, process settings এবং published projects থেকে আসে; global theme runtime-এর colors, typography, spacing এবং motion controls এই পেজেও প্রযোজ্য। Desktop/mobile loopback checks passed.

## 2026-12-12 — Stacked slider wrap transition correction

Wrap click এখন transition শুরু হওয়ার আগেই শনাক্ত হয়। Forward ও backward direction অনুযায়ী দূরের rear cards সাময়িকভাবে hide থাকে, যাতে ৪→১ বা ১→৪ পরিবর্তনে দুইটি পিছনের ছবি একসাথে jump না করে।

## 2026-12-12 — হোমপেজে কাজ খোঁজা

Selected work-এ প্রজেক্ট আছে এমন ক্যাটাগরি ও সার্ভিসের ফিল্টার, ফলের সংখ্যা এবং পুরো আর্কাইভের লিংক দেখা যায়। Featured projects ও Selected work-এর শিরোনাম আলাদা করা হয়েছে।

## 2026-12-12 — প্রজেক্ট কার্ডের ক্যাপশন

হোমপেজের সক্রিয় স্লাইডার কার্ড এবং CMS প্রিভিউতে কাজের সংক্ষিপ্ত বিবরণ দেখা যায়। Projects-এর Slider Description থেকে ক্যাপশন সম্পাদনা করা যায়। ফিল্ড খালি থাকলে বিদ্যমান সাবটাইটেল, deliverables বা description ব্যবহার হয়।

## 2026-12-11 — CMS, Studio ও প্রজেক্ট স্লাইডার

প্রিভিউ ব্রাঞ্চ `codex/preview-2026-12-04`। [পরিবর্তনের কমিট](https://github.com/DeveloperMahmud/mahmud_portfolio/commit/476b9aa94fc7a69df05b869112cbb60c857e6e31)

### স্লাইডার ও ডিজাইন সেটিংস

- অ্যাডমিন হোমপেজের Edit this slider থেকে নির্দিষ্ট স্লাইডার খুলতে পারেন। এডিটরে ছবি ও ক্যাটাগরি দিয়ে প্রজেক্ট খোঁজা যায় এবং সেভের আগে তিন ধরনের স্ক্রিনে কার্ডের প্রিভিউ দেখা যায়।
- হিরোতে কাজ দেখা ও যোগাযোগকে প্রাধান্য দেওয়া হয়েছে। Services ও hiring profile এখন আলাদা টেক্সট লিংক।

- আগে সেটআপ করা না থাকলে প্রথম স্লাইডার ছবি-যুক্ত প্রকাশিত প্রজেক্ট থেকে সর্বোচ্চ চারটি দেখায়। Slider Control-এর উপরে Use existing projects দিয়ে কনটেন্ট বেছে নেওয়া যায়।

- **Site Settings → Slider Control** থেকে ২–৪টি আলাদা প্রজেক্ট স্লাইডার কনফিগার করা যায়। প্রতিটির জন্য প্রকাশিত পাবলিক প্রজেক্ট, কার্ডের ক্রম, শিরোনাম, লিংক, অটোপ্লের বিরতি, লুপ ও ট্রানজিশন বেছে নেওয়া যায়।
- স্ট্যাকড ভিউতে পরের প্রজেক্ট কার্ডটি সামনে আসে। কিবোর্ড, সোয়াইপ ও ডট দিয়ে স্লাইড বদলানো যায়। স্লাইডার ব্যবহারকারীর reduced-motion সেটিং অনুসরণ করে।
- Background Preview-তে অ্যানিমেশন, লাইনের স্বচ্ছতা ও মাউসের প্রতিক্রিয়া সরাসরি দেখা যায়। গ্লোবাল heading ও body font প্রিভিউ করা যায় এবং সেভের ফল একই প্যানেলে দেখা যায়।

### CMS ও রিকভারি

- CMS থেকে সাইডবারের নাম ও সাবটাইটেল সম্পাদনা করা যায়। Tools ও Core Skills আলাদা করে দেখা যায়। Testimonials-এর খালি অবস্থার লেআউট ঠিক হয়েছে। Activity-তে সার্চ এবং Inquiries-এ ফিল্টার যোগ হয়েছে।
- ইমেইল নোটিফিকেশনের সেটআপ অসম্পূর্ণ থাকলে Control Center প্রয়োজনীয় সেটিংসে যাওয়ার পথ দেখায়।
- System Health-এ ব্যর্থ চেক আবার চালানো যায়। ব্যাকআপ ইতিহাসে মেয়াদোত্তীর্ণ কপি চেনা যায়। Restore-এর জন্য ফাইল বদলালে আগের ফাইলের validation বাতিল হয়।

### Studio ও হোমপেজ যাচাই

- Page Studio-তে ৪৫টি widget এবং Homepage Studio-তে ১২টি module এডিটরে যোগ করে প্রিভিউ পরীক্ষা করা হয়েছে। Page Studio-র প্রিভিউ এখন নির্বাচিত ডিভাইস অনুযায়ী রেন্ডার হয়।
- সাধারণ হোমপেজ ও প্রিভিউ ১৪৪০, ৮২০ ও ৩৯০ পিক্সেলে পরীক্ষা করা হয়েছে। তিন মাপেই পেজ স্ক্রিনের চেয়ে চওড়া হয়ে যায়নি এবং JavaScript runtime error ধরা পড়েনি।
- বিল্ড, ২৮৬টি Node test এবং ৪৭টি Chrome test পাস করেছে। UI পরীক্ষায় টেস্ট ডেটা ব্যবহার করা হয়েছে। লাইভ CMS-এ ডেটা সেভ, ইমেইল ডেলিভারি ও ডেটাবেস restore যাচাই বাকি।

## V2 portfolio and Behance expansion — 2026-11-12

- Added ten owner-published Behance projects as structured, public case studies with locally bundled source media.
- Kept the new records archive-first (`featured`, homepage and slider placement disabled) so production merchandising remains CMS-controlled.
- Authorized the create-only Behance seed and one-time V2 experience activation for production; existing records and later CMS edits remain preserved.
- Added focused release contracts and passed the complete 251-test suite, static smoke checks, performance budget, Prisma validation, TypeScript build and diff checks.
- The release is prepared as one squash commit on `main` so the code change can be reverted as a single unit.

## Studio Foundation v3 — 2026-10-27

- **Implementation commit:** `01f8a6c` (`Future-proof Page Studio foundations`)
- **Branch:** `main`
- **Package compatibility:** existing `8.2.0` application package
- **Database migration:** none
- **New paid service:** none
- **New environment variable:** none

### Added

- A server-owned registry for all 42 Page Studio widget types, including stable labels, groups, descriptions, and per-widget versions.
- Backward-compatible block migration so older saved Page Studio documents receive safe defaults without losing content.
- Version tracking for newly created Homepage Studio blocks while legacy blocks continue to parse normally.
- CMS-managed global design tokens for heading font, body font, content width, section spacing, base radius, and motion scale.
- Separate tablet and mobile column-count controls in addition to the existing desktop column setting.
- Editor-only widget labels and position locks.
- Copy style, paste style, and reset style actions for faster repeatable page building.
- Publish checks for multiple H1 headings, overly large pages, incomplete before/after widgets, missing comparison alt text, missing embed titles, and custom-code review.

### Improved

- Public pages, Page Studio previews, and Homepage Studio output now consume the same global theme tokens.
- Locked widgets cannot be accidentally dragged, moved, or deleted until unlocked.
- Rounded Studio containers clip nested content consistently.
- Updated static asset version parameters prevent browsers from retaining old Studio or theme files after deployment.
- Page Studio documentation now accurately distinguishes normal CMS feature controls from the emergency environment lock.
- Added a no-index `/widget-qa.html` lab that renders all 42 registered widgets with the production renderer, representative local media, dynamic sample content, and zero database or Blob writes.

### Compatibility and safety

- Existing routes, CMS records, published pages, media references, themes, and homepage content are preserved.
- The upgrade stores new settings inside the existing JSON configuration fields; no Prisma migration is required.
- Existing blocks without `widgetVersion` are upgraded in memory when parsed and saved.
- Homepage Studio still uses canonical CMS projects, skills, brands, testimonials, social links, and site settings instead of duplicating those records.

### Verification

The release passed:

- TypeScript production build
- Page Studio and Homepage Studio tests: **47/47**
- Frontend regression tests: **12/12**
- Operations and recovery tests: **7/7**
- Publish-safety tests: **3/3**
- Editorial slider tests: **5/5**
- Static production smoke checks
- JavaScript syntax checks and `git diff --check`

### Rollback reference

If this specific implementation must be reverted, use Git history to revert implementation commit `01f8a6c`. Do not reset or replace the production database; this release has no database migration.

## Maintenance convention

For future releases, add a new section above the previous release containing:

1. Release name and date.
2. Implementation commit.
3. Added, improved, fixed, and removed behavior.
4. Database, environment-variable, storage, and cost impact.
5. Tests completed.
6. Rollback reference.

### Gemini environment check — 2026-12-12

Added /api/public/assistant/status for a safe runtime configuration check. It never returns the API key.

### Gemini model migration — 2026-12-12

Updated the default model to gemini-3.5-flash-lite.

### Gemini primary and secondary key failover — 2026-12-12

Added primary and secondary server-side secrets with safe failover for provider key and quota errors.

### AI chat input — 2026-12-12

Enter sends a message, Shift+Enter creates a new line, and the input scrollbar follows the site theme.

### Journal carousel defaults — 2026-12-12

The homepage Journal module now defaults to six real published recent posts, while CMS controls retain Recent/Selected mode, 3–7 visible notes, auto-slide, pause-on-hover and interval settings. No placeholder entries are created; with fewer than four published notes the module remains static.

### Slider visibility correction — 2026-12-13

The Journal carousel now keeps a bounded viewport and renders the next visible cards before each movement, including the final-to-first wrap. The old homepage Journal renderer no longer overwrites the CMS carousel. The stacked project slider keeps its adjacent cards visible when wrapping to slide 01.

### Journal width alignment — 2026-12-13

The Journal heading and carousel now share the site's 1320px content width cap on wide screens while keeping the existing responsive gutters.

### Editable Services landing page — 2026-12-13

`/services` now serves a responsive landing page with published CMS services, process, scope note, selected public projects and FAQs. Client / Studio Mode edits the source content and actions. A dedicated page presentation panel edits the section headings. The page inherits existing brand typography and colors.




### CMS access, recovery and editing
- Added private entry safeguards, login styling and one-time password recovery via Resend. Deploy Prisma migration 0032 with the server.
- Added public knowledge and answer length controls for Ask MH, explicit child placement in Homepage Studio and protection against invalid tree moves.
- Added recovery instructions and run history for daily backups and incident summaries. Full recovery also needs independent database and media copies.

### Account protection and Ask MH
- Migrations 0033 and 0034 add optional TOTP, one-use recovery codes, durable sessions, login lockouts, AI daily counters and opt-in history.
- Added new-device notices, account session controls, independent encrypted backup workflow and isolated restore rehearsal. See docs/OFFSITE_BACKUP_RUNBOOK_BN.md before enabling.
- Added local document import, curated FAQ entries, daily question caps, per-key observations, review queue and quote handoff. See docs/CMS_GUIDE_BN.md.
