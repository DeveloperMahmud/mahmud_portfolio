# Mahmud Portfolio • Documentation hub

[ছবি, সার্চ ও হোস্টিং বদলের গাইড](HOSTING_AND_DISCOVERY_BN.md)

[প্রোডাকশন সেটআপের ৫টি ধাপ](PRODUCTION_SETUP_BN.md) · Google Search Console, ডোমেইন, Resend, ব্যাকআপ, Turnstile ও আসল কনটেন্ট

[Repository home](../README.md) · [Current handoff](../.codex/SESSION_HANDOFF.md) · [Development guide](DEVELOPMENT.md) · [System map](SYSTEM_MAP.md)

**প্রথমবার দেখছেন?** সাইট চালাতে বাংলা CMS গাইড খুলুন। ডেভেলপমেন্টের জন্য প্রথমে বর্তমান হ্যান্ডঅফ, তারপর সিস্টেম ম্যাপ দেখুন। প্রতিটি লিংক এই রিপোর ভেতরেই কাজ করে।

## কী জানতে চান?

| উদ্দেশ্য | সরাসরি লিংক |
|---|---|
| সর্বশেষ কী হয়েছে, কোন কাজ বাকি? | [বর্তমান অবস্থা ও পরবর্তী কাজ](../.codex/SESSION_HANDOFF.md#current-handoff) · [পর্যায়ভিত্তিক চেকলিস্ট](../.codex/IMPLEMENTATION_CHECKLIST.md#current-checklist) |
| নতুন AI বা ডেভেলপারকে কী দেব? | [কপি করার নির্দেশনা](DEVELOPMENT.md#handover) · [এজেন্টের নিয়ম](../AGENTS.md) |
| কোন প্রযুক্তি কোথায় ব্যবহার হচ্ছে? | [প্রযুক্তি ও হোস্টিং](SYSTEM_MAP.md#stack) · [অনুরোধের পথ](SYSTEM_MAP.md#flow) |
| কোন পেজের জন্য কোন ফাইল বদলাব? | [ফিচার থেকে সোর্স কোড](SYSTEM_MAP.md#features) · [API ম্যাপ](SYSTEM_MAP.md#api) |
| ডেটাবেসে কী কী আছে? | [সব মডেলের কাজ](SYSTEM_MAP.md#database) · [আসল Prisma schema](../prisma/schema.prisma) · [মাইগ্রেশন](../prisma/migrations/) |
| AI, ইমেইল, স্টোরেজ, ব্যাকআপ কীভাবে চলে? | [ইন্টিগ্রেশন ও সীমা](SYSTEM_MAP.md#integrations) · [রিকভারি গাইড](OFFSITE_BACKUP_RUNBOOK_BN.md) |
| লোকালি কীভাবে চালাব ও টেস্ট করব? | [নিরাপদ সেটআপ](DEVELOPMENT.md#setup) · [পরীক্ষার তালিকা](DEVELOPMENT.md#testing) |
| ভবিষ্যতে নতুন ফিচার কীভাবে যোগ করব? | [পরিবর্তনের ধাপ](DEVELOPMENT.md#changes) · [Git ও রিলিজ](DEVELOPMENT.md#delivery) |
| সাইট কীভাবে পরিচালনা করব? | [বাংলা CMS গাইড](CMS_GUIDE_BN.md) · [Page Studio](../PAGE_STUDIO_GUIDE.md) · [ক্লায়েন্ট পোর্টাল ও মিডিয়া](CLIENT_PORTAL_AND_MEDIA_BN.md) |
| কী পরিবর্তন হয়েছে? | [চেঞ্জলগ](../CHANGELOG.md) · [ডেভেলপমেন্ট লগ](../.codex/IMPLEMENTATION_LOG.md#current-log) |

## Engineering reference

| Area | Read in this order |
|---|---|
| Agent onboarding | [AGENTS.md](../AGENTS.md) → [V2 master specification](MAHMUD_CODEX_MASTER_IMPLEMENTATION_INSTRUCTIONS_V2.md) → [Four recovery records](DEVELOPMENT.md#recovery) |
| Project history | [Progress and constraints](../.codex/PROJECT_PROGRESS.md#current-progress) · [Original implementation audit](implementation-audit.md) · [Historical verification](verification-report.md) |
| Visual system | [Typography](../.codex/TYPOGRAPHY_GUIDELINES.md) · [Hero controls](../README-HERO-CONTROL.md) · [Media library](../MEDIA-LIBRARY.md) |
| Content architecture | [Route contract](v2-route-domain-contract.md) · [Case study contract](v2-case-study-contract.md) |
| Creative Lab | [Admin guide](creative-lab-admin-guide.md) · [Tool roadmap](creative-lab-roadmap.md) |
| Deployment and incident response | [Release guide](operations-release-guide.md) · [Deployment](../DEPLOYMENT.md) · [Runbook](../OPERATIONS-RUNBOOK.md) · [Production checklist](../PRODUCTION_CHECKLIST.md) |
| Automation | [Quality checks](../.github/workflows/quality.yml) · [Live admin audit](../.github/workflows/live-admin-audit.yml) · [Off-site recovery](../.github/workflows/offsite-recovery.yml) |
| Migration and historical releases | [WordPress migration](wordpress-migration-guide.md) · [Preview notes](release-notes-v2-preview-2026-11-02.md) · [Production notes](release-notes-v2-production-2026-11-12.md) |

Older guides describe the release in which they were written. Check the current handoff and the actual source before following deployment commands. A Git checkout contains code and documentation. Restoring live data, uploaded media and provider access is a separate operation.

## Additional reference and archive

These files provide design history and related plans. Check [current scope](../.codex/SESSION_HANDOFF.md#current-handoff) before treating an older checklist as active.

| Collection | Documents |
|---|---|
| Frontend and CMS background | [Frontend notes](../portfolio/README.md) · [CMS introduction](../portfolio/cms/README.md) · [CMS architecture](../portfolio/cms/architecture.md) · [Templates](../templates/README.md) |
| Previous versions | [V7](../README-V7.md) · [V8](../README-V8.md) · [V8.2](../README-V8.2.md) · [V9](../V9-UPGRADE.md) · [V9.1](../V9.1-UPGRADE.md) · [V10 admin polish](../ADMIN-PANEL-V10-POLISH.md) |
| Historic patches and QA | [Background](../PATCH-V5.1-BACKGROUND.md) · [V6 QA](../portfolio/PATCH-V6-QA.md) · [Natural images](../UPDATE-NATURAL-IMAGES.md) · [Build lock](../BUILD-LOCK.md) · [QA](../FINAL-QA.md) · [Admin QA](../ADMIN-FINAL-QA.md) |
| Standalone Creative Lab proposals | [Overview](../deliverables/creative-lab-standalone-app-blueprint/README.md) · [Master plan](../deliverables/creative-lab-standalone-app-blueprint/MASTER_IMPLEMENTATION_PLAN.md) · [12-app roadmap](../deliverables/creative-lab-standalone-app-blueprint/12_APP_ROADMAP.md) · [Integration](../deliverables/creative-lab-standalone-app-blueprint/APP_INTEGRATION_CONTRACT.md) · [Shared UI](../deliverables/creative-lab-standalone-app-blueprint/SHARED_UI_SYSTEM.md) · [Build checklist](../deliverables/creative-lab-standalone-app-blueprint/BUILD_CHECKLIST.md) |
| Tool-specific startup | [Claude](../CLAUDE.md) · [Shared rules for all tools](../AGENTS.md) |

[Back to repository home](../README.md)
