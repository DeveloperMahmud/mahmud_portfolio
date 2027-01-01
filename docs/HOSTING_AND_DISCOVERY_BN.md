# ছবি, সার্চ ও হোস্টিং বদলের গাইড

[সূচি](INDEX.md) · [সিস্টেম ম্যাপ](SYSTEM_MAP.md) · [সেটআপ](PRODUCTION_SETUP_BN.md)

| কাজ | কোথায় | কী যাচাই করবেন |
|---|---|---|
| ছবি ছোট রাখা | Control Center → Responsive Images | সেভ করে Home, Work ও Journal রিলোড করুন। Network-এ ছোট কার্ডে card.webp, বড় প্রিভিউতে মূল ছবি দেখুন। বন্ধ করে মূল ফাইলের সঙ্গে তুলনা করুন। |
| চাকরির পরিচিতি | Recruiter profile → Work preferences | /hire-এ পছন্দের ভূমিকা ও কাজের ধরন দেখুন। অনুমতি, দেশ ও যোগদানের তারিখ নিশ্চিত হলে লিখুন। |
| সার্চে পরিচিতি | SEO → Entity ও Crawlers | নিজের নাম ও প্রকৃত প্রোফাইল লিংক মিলিয়ে robots.txt, sitemap.xml এবং /hire-এর ProfilePage দেখুন। |
| AI অনুসন্ধান | SEO → AI Referrals এবং Control Center → LLMS.TXT | প্রকাশ্য সারাংশ চাইলে চালু করে /llms.txt দেখুন। রেফারেল দিয়ে সব উল্লেখ মাপা যায় না। |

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
