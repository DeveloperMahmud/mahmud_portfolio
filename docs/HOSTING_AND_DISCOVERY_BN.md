# ছবি, সার্চ ও হোস্টিং বদলের গাইড

[সূচি](INDEX.md) · [সিস্টেম ম্যাপ](SYSTEM_MAP.md) · [সেটআপ](PRODUCTION_SETUP_BN.md)

| কাজ | কোথায় | কী যাচাই করবেন |
|---|---|---|
| ছবি ছোট রাখা | Control Center → Responsive Images | সেভ করে Home, Work ও Journal রিলোড করুন। Network-এ ছোট কার্ডে card.webp, বড় প্রিভিউতে মূল ছবি দেখুন। বন্ধ করে মূল ফাইলের সঙ্গে তুলনা করুন। |
| চাকরির পরিচিতি | Recruiter profile → Work preferences | /hire-এ পছন্দের ভূমিকা ও কাজের ধরন দেখুন। অনুমতি, দেশ ও যোগদানের তারিখ নিশ্চিত হলে লিখুন। |
| সার্চে পরিচিতি | SEO → Entity ও Crawlers | নিজের নাম ও প্রকৃত প্রোফাইল লিংক মিলিয়ে robots.txt, sitemap.xml এবং /hire-এর ProfilePage দেখুন। |
| AI অনুসন্ধান | SEO → AI Search & GEO এবং Control Center → LLMS.TXT | প্রকাশ্য সারাংশ চাইলে চালু করে /llms.txt দেখুন। রেফারেল দিয়ে সব উল্লেখ মাপা যায় না। |

## খরচ ও গতি

২৮টি কভার থেকে সর্বোচ্চ ৬৪০ পিক্সেল প্রস্থের WebP তৈরি আছে। কভার বদলালে একই তালিকার জন্য স্থানীয়ভাবে node scripts/build-portfolio-cards.mjs চালান। এর জন্য @napi-rs/canvas দরকার। তৈরি ফাইল সঙ্গে নিলে অন্য হোস্টেও চলবে। প্রথম দৃশ্যের প্রধান ছবি দ্রুত আনুন, নিচের ছবিতে lazy loading রাখুন। নতুন হোস্টে স্থির ছবিতে ক্যাশ দিন। একই নামে ফাইল বদলালে ক্যাশ পরিষ্কার করুন। ব্যক্তিগত API ও সেশন ক্যাশ করবেন না।

বর্তমান Vercel CDN ও অনুমোদিত ছবির রূপান্তর ব্যবহার হয়। আলাদা পেইড সেবা প্রয়োজন নেই। [প্ল্যানের সীমা](https://vercel.com/docs/image-optimization/limits-and-pricing) ও Usage দেখুন। সুইচটি বিলিং সীমা নিয়ন্ত্রণ করে না। একই URL-এ মোবাইল Lighthouse তিনবার চালিয়ে মধ্যবর্তী LCP, CLS, TBT তুলনা করুন। PageSpeed-এ বাস্তব ব্যবহারকারীর ডেটা থাকলে সেটিও দেখুন।

[Google-এর নির্দেশনা](https://developers.google.com/search/docs/appearance/ai-features) অনুযায়ী প্রকাশ্য লেখার সঙ্গে কাঠামোবদ্ধ তথ্য মিলিয়ে রাখুন। প্রতিটি কেসে নিজের ভূমিকা, সমস্যা, সিদ্ধান্ত ও প্রমাণ দিন। AI ফলাফলে আসার নিশ্চয়তা নেই।

## হোস্টিং বদলের মহড়া

1. বর্তমান Git commit, পরিবেশ ভেরিয়েবলের নাম, DNS এবং cron তালিকা রাখুন। এনক্রিপ্টেড PostgreSQL dump ও মিডিয়ার আলাদা কপি রাখুন। CMS export একা যথেষ্ট নয়।
2. বিচ্ছিন্ন staging-এ PostgreSQL restore করুন। Blob বা S3 ফাইল সরালে checksum, অনুমতি ও পুরোনো URL মিলিয়ে নিন। নতুন URL প্রয়োজন হলে আগে কপিতে পরিবর্তন পরীক্ষা করুন।
3. Node 22, HTTPS ও PORT সমর্থিত হোস্টে npm ci, npx prisma generate, npm run build চালান। staging DATABASE_URL নিশ্চিত করে npx prisma migrate deploy ও npm start চালান। reset করবেন না। গোপন মান হোস্টের secret manager-এ দিন।
4. Vercel-এর বাইরে /_vercel/image নির্ভরতা ও static cache headers পরীক্ষা করুন। /api/cron/daily-care প্রতিদিন 20:15 UTC-তে CRON_SECRET দিয়ে অনুমোদিত scheduler থেকে চালান। একই সময়ে দুই হোস্টে চালাবেন না।
5. ডোমেইন বদলালে canonical, OAuth redirect, Search Console, Turnstile, Resend ও ইমেইল লিংক পরীক্ষা করুন। লগইন, আপলোড, ফর্ম, /hire, কাজের পেজ ও ব্যাকআপ পুনরুদ্ধার যাচাই করুন।
6. লেখালেখি সাময়িক বন্ধ করে শেষ ডেটা সিঙ্ক ও গণনা মিলিয়ে DNS বদলান। পুরোনো হোস্ট অক্ষত রাখুন। সমস্যা হলে নতুন লেখা সংরক্ষণ করে আগের DNS ও scheduler ফেরান। পুরোনো dump সরাসরি লাইভে বসাবেন না।

## AI Search ও GEO

১. CMS → SEO → AI Search & GEO খুলে Saved crawler rules ও Content recommendations দেখুন। Crawlers-এ OAI-SearchBot, Claude-SearchBot ও PerplexityBot-এর জন্য আলাদা পছন্দ রাখুন। GPTBot-এর নীতি আলাদা। সেভের পর /robots.txt মিলিয়ে নিন। সার্চে উল্লেখ নিশ্চিত করা যায় না। AI Referrals শুধু শনাক্তযোগ্য ভিজিট দেখায়।

২. Entity-তে পরিচিতি ও দক্ষতা, Recruiter profile-এ কাজের পছন্দ লিখুন। এখানে Custom introduction ও Career objectives দিন। Include Entity চালু করলে প্রকাশযোগ্য পরিচিতি, দক্ষতা ও কাজের পছন্দ যোগ হবে। গোপন তথ্য দেবেন না।

৩. Manage individual links-এ খুঁজে বাদ দিন অথবা বাছাই করা কাজ আগে দেখান। /hire বাদ দিলে প্রোফাইলের তথ্যও বাদ যাবে। নিজের লেখা introduction ও goals আলাদাভাবে মুছতে হবে। Update preview দেখে Save AI index দিন। Control Center → LLMS.TXT চালু থাকলে পরের অনুরোধেই পরিবর্তন দেখা যাবে। বন্ধ থাকলে বা Preview পরিবেশে /llms.txt 404 দেবে। ব্রাউজার আগের কপি ব্যবহারের আগে সার্ভারে যাচাই করে। এই তালিকা থেকে বাদ দিলে মূল ওয়েবপেজের প্রকাশ বা ইনডেক্সিং বদলায় না।

## Hosting Health

System Health & Recovery → Hosting-এ একই সময়সীমার ব্যবহৃত ও বরাদ্দ মান লিখুন। ৩ ঘণ্টা ১৭ মিনিট হলে 3.283 ঘণ্টা দিন। ৪ ঘণ্টার সীমায় প্রায় ৮২%। প্ল্যান বদলালে সীমাও বদলান। ডেটাবেসের সময় একটি SELECT 1-এর। API তালিকা এই সার্ভার প্রক্রিয়ার মোট সাড়া দেওয়ার সময় অনুযায়ী। বট অনুমান User-Agent থেকে। সার্ভার পুনরায় শুরু হলে এই নমুনা হারায়। এখান থেকে নির্দিষ্ট API-র বিল জানা যায় না।

- স্বয়ংক্রিয় সিঙ্কের জন্য হোস্টে VERCEL_BILLING_TOKEN ও VERCEL_TEAM_ID দিন। [Billing API](https://vercel.com/docs/rest-api/sdk/billing/list-focus-billing-charges) পড়ার অনুমতি নিশ্চিত করে Sync Vercel করুন। টিমের শেষ ৩০ দিনের Active CPU এবং Fast Data Transfer-এর পরিচিত একক পড়া হয়। প্রথমবার সীমা ৪ ঘণ্টা ও ১০০ GB ধরে, নিজের প্ল্যানে মিলিয়ে নিন। সফল সিঙ্ক ম্যানুয়াল রিডিং প্রতিস্থাপন করে। স্টোরেজ ও CDN hit rate ম্যানুয়াল। অচেনা বা অনুপস্থিত ডেটা শূন্য ধরা হয় না।
- ইমেইলের জন্য HOSTING_ALERTS_ENABLED=true, RESEND_API_KEY, RESEND_FROM_EMAIL, OPS_ALERT_EMAIL এবং দৈনিক /api/cron/daily-care-এ Bearer CRON_SECRET লাগবে। সিঙ্ক না থাকলে ২৪ ঘণ্টার কম পুরোনো ম্যানুয়াল রিডিং ব্যবহার হবে। CPU ও Fast Data Transfer-এর ৭০%, ৮৫%, ৯৫% এর মধ্যে সর্বোচ্চ অতিক্রান্ত সীমা দৈনিক পাঠানো হয়। cron ফলাফলে hosting ব্যর্থ হলে অনুমতি, একক ও Resend পরীক্ষা করুন।

## Migration Center

১. System Health & Recovery → Migration থেকে তালিকা ডাউনলোড করুন। চেকগুলো কনফিগারেশনের উপস্থিতি দেখায়। ফাইল সত্যিই পড়া যায় কি না আলাদা করে পরীক্ষা করুন। GitHub Actions secrets-এ PRODUCTION_DATABASE_URL, PRODUCTION_BLOB_READ_WRITE_TOKEN ও BACKUP_ENCRYPTION_PASSPHRASE লাগবে। পাসফ্রেজ আলাদা নিরাপদ স্থানে রাখুন। শুধু এই রিপোর Actions write অনুমতিসহ MIGRATION_WORKFLOW_TOKEN প্রোডাকশন সার্ভারে রাখলে CMS থেকে বর্তমান পাসওয়ার্ড দিয়ে Back up now চাপতে পারবেন। বিকল্পভাবে GitHub-এ Encrypted off-site recovery ম্যানুয়ালি চালান।

২. Workflow runs থেকে সফল হলে [সময়সূচি ও মেয়াদ](OFFSITE_BACKUP_RUNBOOK_BN.md) অনুযায়ী ৭ বা ৩০ দিনের মধ্যে এনক্রিপ্টেড প্যাকেজ নামিয়ে আলাদা সুরক্ষিত স্থানে রাখুন। এতে main-এর tracked source, PostgreSQL dump ও Vercel Blob আছে। অন্য S3, স্থানীয় আপলোড, বাইরের ছবির আসল ফাইল, DNS ও পরিবেশের গোপন মান আলাদাভাবে নিন। অ্যাকশন চালু হলেই মাইগ্রেশন সম্পন্ন হয় না।

৩. বিশ্বস্ত মেশিনে Node 22, PostgreSQL 17 client, tar ও npm ci প্রস্তুত রাখুন। BACKUP_ENCRYPTION_PASSPHRASE, খালি স্থানীয় /rehearsal ডেটাবেসের OFFSITE_REHEARSAL_DATABASE_URL ও নতুন ব্যক্তিগত RECOVERY_EXPORT_DIR সেট করুন। তারপর চালান

    node scripts/verify-offsite-backup.mjs "<encrypted-file>"

৪. পরীক্ষা সফল হলে এক্সপোর্ট করা source.tar নতুন ডিরেক্টরিতে খুলুন। media ফাইল নতুন স্টোরেজে একই relative path-এ কপি করে মিলিয়ে নিন। HTTPS দিয়ে শুরু ও / দিয়ে শেষ হওয়া পুরোনো এবং নতুন prefix যথাক্রমে MEDIA_FROM ও MEDIA_TO-তে দিন। একই স্থানীয় কপিতে আগে গণনা, তারপর প্রয়োগ এবং আবার গণনা করুন।

    node scripts/migrate-media.mjs
    node scripts/migrate-media.mjs --apply
    node scripts/migrate-media.mjs

৫. এটি নির্বাচিত CMS টেবিলের লেখা ও JSON বদলায়। ফাইল কপি, provider/key বদল বা সব পুরোনো revision সংশোধন করে না। নতুন আপলোড ও মুছে ফেলার আগে provider mapping মিলিয়ে নিন। সংশোধিত স্থানীয় ডেটাবেসের নতুন pg_dump নিয়ে খালি টার্গেটে restore করুন। মূল database.dump-এ এই সংশোধন থাকবে না।

৬. Docker Compose v2 হোস্টে .env.hosting-এ নতুন DATABASE_URL, APP_ORIGIN, JWT_SECRET এবং পুরোনো MFA_ENCRYPTION_KEY-সহ প্রয়োজনীয় সেটিংস রাখুন। Blob চালু রাখলে BLOB_READ_WRITE_TOKEN দিন। বিকল্প S3 হলে Blob token সরিয়ে SELF_HOSTED_STORAGE=s3, S3_REGION, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, HTTPS S3_PUBLIC_BASE_URL এবং প্রয়োজন হলে S3_ENDPOINT দিন। Vercel runtime flags কপি করবেন না। নিচের প্রথম কমান্ড শুধু পরিকল্পনা দেখায়। দ্বিতীয়টি নতুন টার্গেটে build, config যাচাই, Prisma migrate deploy ও container চালু করে।

    node scripts/start-hosting.mjs
    node scripts/start-hosting.mjs --deploy

৭. http://127.0.0.1:8787/health দেখুন। HTTPS reverse proxy ও staging পরীক্ষা শেষ করে উপরের cutover ধাপ অনুসরণ করুন। নতুন হোস্টের জন্য SELF_HOSTED_CRON=true ও বাইরের scheduler দরকার। পুরোনো scheduler আগে বন্ধ করুন। সমস্যা হলে docker compose stop portfolio দিয়ে নতুন কন্টেইনার থামিয়ে আগের হোস্টে ফিরুন। ডেটাবেস স্বয়ংক্রিয়ভাবে আগের অবস্থায় ফিরবে না। ডিক্রিপ্ট করা ডেটা Git-এ রাখবেন না।

## ব্যক্তিগত রিকভারি নোট

CMS → System Health & Recovery → Migration → Open private notes থেকে নোট খুলুন। খালি টুলটি সরাসরি /recovery-notes.html থেকেও খোলে। একই ব্রাউজারের একটি এনক্রিপ্টেড কপি থাকে। অন্য ব্রাউজার, ডিভাইস বা CMS অ্যাকাউন্টে তা সিঙ্ক হয় না। শেয়ার করা কম্পিউটারে ব্যবহার এড়িয়ে চলুন।

১. Create notes চাপুন। আগেই ব্যাকআপ নিয়ে থাকলে ঠিক সেই পাসফ্রেজ ব্যবহার করুন। প্রথমবারের জন্য Generate new চাপলে ৪৮ অক্ষরের পাসফ্রেজ তৈরি হবে। কোন তারিখের আর্কাইভের জন্য তা লিখুন।

২. আলাদা, দীর্ঘ ও অনন্য Notes password দুবার লিখে Save on this device চাপুন। এই পাসওয়ার্ডটি নিজের পাসওয়ার্ড ম্যানেজারে আলাদাভাবে রাখুন। CMS লগইন দিয়ে এটি রিসেট করা যায় না।

৩. Export encrypted copy এবং Download offline reader চাপুন। JSON ও HTML দুটি ফাইলই সাইটের বাইরে রাখুন। ডাউনলোড করা HTML ব্রাউজারে খুলে JSON বেছে নিয়ে পাসওয়ার্ড দিয়ে পরীক্ষা করুন। ব্রাউজারের ডেটা মুছে গেলে বা সাইট বন্ধ থাকলে এই দুটি ফাইল ও Notes password দিয়ে নোট খুলবেন।

৪. নতুন ব্যাকআপের জন্য যাচাই করা পাসফ্রেজ Copy passphrase দিয়ে GitHub Actions-এর BACKUP_ENCRYPTION_PASSPHRASE ঘরে দিন। Add secret চাপুন। ক্লিপবোর্ড পরিষ্কার করে Lock now চাপুন। পাঁচ মিনিট নিষ্ক্রিয় থাকলে নোট লক হয়। সেভ না করা লেখা হারাতে পারে।

৫. GitHub-এর পাসফ্রেজ পরিবর্তন করলে আগের আর্কাইভের জন্য পুরোনো কপি রেখে দিন। নোটের পাসওয়ার্ড ও ব্যাকআপের পাসফ্রেজ আলাদা। নোট নিজে থেকে GitHub বা CMS সার্ভারে যায় না।
