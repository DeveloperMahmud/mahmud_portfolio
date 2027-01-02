# মাহমুদ পোর্টফোলিও চালু করার গাইড

[ডকুমেন্ট সূচি](INDEX.md) · [CMS ব্যবহারের গাইড](CMS_GUIDE_BN.md) · [সিস্টেম ম্যাপ](SYSTEM_MAP.md) · [পরিবেশের নমুনা](../.env.example)

| কোথায় যাবেন | কেন করবেন | কী প্রস্তুত আছে | কী লাগবে |
|---|---|---|---|
| [১ · Google Search Console](#search) | কোন সার্চ থেকে ভিজিটর আসেন তা CMS-এ দেখতে | Google সাইটম্যাপ গ্রহণ করেছে, রিপোর্টের API আছে | অনুমোদিত Google Cloud প্রজেক্ট ও OAuth |
| [২ · ডোমেইন ও ইমেইল](#domain) | স্থায়ী ব্র্যান্ড ঠিকানা, ইনকোয়ারি ও পাসওয়ার্ড রিসেট ইমেইল | Vercel URL ও Resend সংযোগ | নিজের ডোমেইন এবং DNS নিয়ন্ত্রণ |
| [৩ · অফসাইট ব্যাকআপ](#backup) | মূল ডেটাবেস বা মিডিয়া হারালেও ফেরাতে | এনক্রিপ্টেড প্যাকেজ ও আলাদা ডেটাবেসে পরীক্ষার workflow | প্রাইভেট রিপো, তিনটি secret এবং সফল পরীক্ষামূলক রান |
| [৪ · Cloudflare Turnstile](#turnstile) | স্বয়ংক্রিয় ফর্ম স্প্যাম কমাতে | হোমপেজ ও Page Studio ফর্ম, সার্ভার যাচাই | অনুমোদিত hostname এবং একই widget-এর দুই key |
| [৫ · ডেমো বদলানো](#content) | ক্লায়েন্টকে সত্যিকারের কাজ ও দক্ষতার প্রমাণ দেখাতে | CMS, ড্রাফট, প্রিভিউ ও মিডিয়া লাইব্রেরি | নিজের লেখা, কাজ এবং প্রকাশের অনুমতি |

**প্রথমে যা করবেন** — CMS থেকে ব্যাকআপ ডাউনলোড করুন। Google-এর সংযোগ ও আসল কনটেন্টের কাজ বর্তমান Vercel ঠিকানাতেই শুরু করা যায়। ডোমেইন কিনলে তারপর DNS, ইমেইল ও নতুন hostname পরীক্ষা করুন। সব একসঙ্গে বদলাবেন না।

**কোথায় মান বসাবেন** — Vercel → প্রকল্প → Settings → Environment Variables → Production। প্রতি গ্রুপের পরিবর্তনের পর নতুন Production deployment দিন। Preview-তে আলাদা পরীক্ষার মান রাখুন। গোপন মান Sensitive হিসেবে সংরক্ষণ করুন। GitHub Actions-এর secret আলাদা জায়গায় দিতে হয়। আসল কী, টোকেন, ব্যাকআপ বা পাসওয়ার্ড Git, চ্যাট বা স্ক্রিনশটে রাখবেন না।

<a id="search"></a>
## ১. Google Search Console থেকে CMS-এ রিপোর্ট

Google-এ পেজ খুঁজে পাওয়া, ইনডেক্স হওয়া এবং CMS-এ রিপোর্ট দেখা তিনটি আলাদা বিষয়। আগের যাচাইয়ে [Sitemaps](https://search.google.com/search-console/sitemaps?resource_id=https%3A%2F%2Fmahmudportfolio-azure.vercel.app%2F)-এ ৪৭টি পেজ আবিষ্কৃত হয়েছিল। এটি ইনডেক্স হওয়া পেজের সংখ্যা নয়। Google-এর রিপোর্ট তখন প্রসেস হচ্ছিল। শুধু Google-এর নিজস্ব রিপোর্ট দেখলে নিচের OAuth সংযোগ ঐচ্ছিক।

1. সাইটের প্রপার্টি পড়ার অনুমতিযুক্ত Google অ্যাকাউন্ট বেছে নিন। [Google Cloud](https://console.cloud.google.com/apis/library/searchconsole.googleapis.com)-এ নিজের নির্বাচিত প্রজেক্টে Google Search Console API চালু করুন।
2. Google Auth Platform → Branding, Audience ও Data Access পূরণ করুন। প্রয়োজনীয় scope শুধু `https://www.googleapis.com/auth/webmasters.readonly`। External অ্যাপ Testing-এ থাকলে নিজের অ্যাকাউন্ট Test users-এ রাখুন। এই scope-এর Testing refresh token সাধারণত ৭ দিনে শেষ হয়। নিয়মিত রিপোর্টের জন্য Google-এর প্রকাশ ও যাচাইয়ের শর্ত পূরণ করুন।
3. Clients → Create client → Web application। নিচের Playground পদ্ধতি ব্যবহার করলে Authorized redirect URI হিসেবে ঠিক `https://developers.google.com/oauthplayground` দিন। Client ID ও secret নিরাপদে রাখুন।
4. [Google OAuth Playground](https://developers.google.com/oauthplayground/)-এর সেটিংসে **Use your own OAuth credentials** চালু করে নিজের client দিন। Offline access এবং consent বেছে নিন। ধাপ ১-এ উপরের read-only scope দিয়ে অনুমোদন করুন। ধাপ ২-এ **Exchange authorization code for tokens** চাপুন। Refresh token নিরাপদে সংরক্ষণ করুন। স্বল্পমেয়াদি access token বসাবেন না। কাজ শেষে Playground-এর সেশন পরিষ্কার করুন এবং আর প্রয়োজন না হলে ওই redirect URI সরান।

| Vercel-এ নাম | কোন মান |
|---|---|
| `GOOGLE_SEARCH_CONSOLE_CLIENT_ID` | তৈরি করা Web client-এর ID |
| `GOOGLE_SEARCH_CONSOLE_CLIENT_SECRET` | একই client-এর secret |
| `GOOGLE_SEARCH_CONSOLE_REFRESH_TOKEN` | ওই client ও অনুমোদিত Google অ্যাকাউন্টের refresh token |
| `GOOGLE_SEARCH_CONSOLE_PROPERTY` | বর্তমান URL-prefix প্রপার্টি হলে `https://mahmudportfolio-azure.vercel.app/`। শেষের স্ল্যাশ রাখুন। Domain property হলে ঠিক তার `sc-domain:example.com` মানটি দিন। |

**যাচাই** — CMS → SEO & Visibility → Performance খুলুন। সংযোগ সক্রিয় হলেও নতুন ডেটা আসতে সময় লাগতে পারে। ভুল প্রপার্টি বা অনুমতি হলে একাউন্ট ও URL মিলিয়ে নিন। Token বাতিল বা মেয়াদোত্তীর্ণ হলে একই client দিয়ে আবার অনুমোদন নিন। সংযোগ সরাতে চারটি মান সরিয়ে পুনরায় ডেপ্লয় করুন। Google-এর verification tag রাখুন।

[Google অনুমতির নির্দেশনা](https://developers.google.com/webmaster-tools/v1/how-tos/authorizing) · [Offline access](https://developers.google.com/identity/protocols/oauth2/web-server) · [টোকেনের মেয়াদ](https://developers.google.com/identity/protocols/oauth2#expiration)

<a id="domain"></a>
## ২. নিজের ওয়েব ঠিকানা ও Resend ইমেইল

1. ডোমেইন হাতে এলে পুরোনো DNS রেকর্ডের কপি রাখুন। [Vercel Domains](https://vercel.com/docs/domains/working-with-domains/add-a-domain)-এ মূল ডোমেইন ও `www` যোগ করুন। একটি প্রধান ঠিকানা রাখুন। অন্যটি সেখানে redirect করুন। DNS সরবরাহকারীর কাছে Vercel যে A, CNAME বা যাচাইকরণ রেকর্ড দেখায় ঠিক সেটিই বসান। পুরোনো ইমেইলের MX মুছবেন না।
2. HTTPS কাজ করলে `APP_ORIGIN`-এ প্রধান ঠিকানা দিন, যেমন `https://example.com`। CMS → SEO & Visibility → Global SEO-তে canonical origin সেট থাকলে মিলিয়ে নিন। পুরোনো ডোমেইনের absolute link, CV, সামাজিক প্রিভিউ, sitemap, লগইন এবং reset link যাচাই করুন। নতুন Google property যাচাই করে তার sitemap জমা দিন এবং রিপোর্টের property বদলান। পুরোনো ঠিকানা যাচাই শেষ না হওয়া পর্যন্ত রাখুন।
3. [Resend Domains](https://resend.com/domains)-এ নিজের ডোমেইন বা পাঠানোর সাবডোমেইন যোগ করুন। Resend-এর দেওয়া SPF, DKIM এবং প্রয়োজনীয় MX রেকর্ড নির্দিষ্ট host-এ বসান। **Verified** হলে sending key ব্যবহার করুন। একই host-এ পরস্পরবিরোধী SPF রেকর্ড তৈরি করবেন না।

| Vercel-এ নাম | উদাহরণ বা উৎস |
|---|---|
| `RESEND_API_KEY` | অনুমোদিত sending key, আগেরটি উপযুক্ত হলে রাখুন |
| `RESEND_FROM_EMAIL` | যাচাই করা ডোমেইনের ঠিকানা, যেমন `hello@notify.example.com` |
| `RESEND_FROM_NAME` | Mahmudul Hassan |
| `INQUIRY_NOTIFICATION_EMAIL` | আপনার সচল ইনবক্স। এটি CMS-এর প্রাপক সেটিংকে অগ্রাধিকার দিয়ে প্রতিস্থাপন করে। |

**যাচাই** — Control Center-এ Contact form ও Email notifications চালু রেখে নিজের ঠিকানায় একটি পরীক্ষামূলক ইনকোয়ারি করুন। CMS-এ রেকর্ড, Resend-এ Delivered এবং ইনবক্স আলাদা করে মিলিয়ে দেখুন। শুধু ইনকোয়ারি সেভ হওয়া ইমেইল পৌঁছানোর প্রমাণ নয়। Resend দিয়ে পাঠানোর ঠিকানা যাচাই করলেও ইনবক্স তৈরি হয় না। উত্তর গ্রহণের জন্য ইমেইল হোস্টিং বা ফরওয়ার্ডিং লাগবে। ব্যর্থ হলে আগের যাচাইকৃত sender ও origin ফিরিয়ে দিন।

[Resend ডোমেইন যাচাই](https://resend.com/docs/dashboard/domains/introduction) · [প্রাপকের অগ্রাধিকার](../src/lib/email.ts)

<a id="backup"></a>
## ৩. আলাদা ব্যাকআপ ও ফেরানোর পরীক্ষা

| কপি | কী ফেরাতে পারবেন | সীমা |
|---|---|---|
| CMS → System Health & Recovery → Backup → Export portable backup | সমর্থিত CMS কনটেন্ট ও মিডিয়া রেফারেন্স | মূল মিডিয়া ফাইল বা পুরো PostgreSQL নয় |
| [Encrypted off-site recovery](../.github/workflows/offsite-recovery.yml) | PostgreSQL dump ও Vercel Blob-এর মূল ফাইল | GitHub artifact দৈনিক ৭ দিন, সাপ্তাহিক বা ম্যানুয়াল ৩০ দিন থাকে। অন্য মিডিয়া স্টোরেজ আলাদাভাবে কপি করতে হবে। |
| Git ও Vercel deployment | কোড ও আগের বিল্ড | ডেটাবেস ও পরিবেশের গোপন মান আলাদা রাখতে হবে |

**S3 ছাড়াই চালানোর ধাপ**

1. রিপোর গোপনীয়তা ও Actions access যাচাই করুন। প্রাইভেট রিপো এবং সীমিত অ্যাক্সেস ছাড়া সংবেদনশীল ব্যাকআপ আপলোড করবেন না। GitHub → Settings → Secrets and variables → Actions → Secrets-এ `PRODUCTION_DATABASE_URL` (সরাসরি PostgreSQL সংযোগ), `PRODUCTION_BLOB_READ_WRITE_TOKEN` এবং `BACKUP_ENCRYPTION_PASSPHRASE` রাখুন। আলাদা শক্তিশালী passphrase অন্তত ৩২ অক্ষরের রাখুন। সেটির দ্বিতীয় কপি নিরাপদ password manager-এ রাখুন।
2. Actions → Encrypted off-site recovery → Run workflow → main। Dump, আলাদা PostgreSQL-এ restore, checksum এবং artifact upload সব সফল হতে হবে। এই workflow-তে মিডিয়ার সীমা ৫ GiB। রান ব্যর্থ হলে আগের ভালো কপি ধরে রাখুন।
3. সফল হলে Actions → Variables-এ `OFFSITE_BACKUP_ENABLED` = `true` দিন। সময় ২০:৪৫ UTC, বাংলাদেশে পরদিন রাত ২:৪৫। পরের নির্ধারিত রান যাচাই করুন। বন্ধ করতে মানটি `false` করুন। **Skipped** মানে নতুন কপি হয়নি।
4. দীর্ঘমেয়াদি কপির জন্য এনক্রিপ্টেড artifact ডাউনলোড করে আলাদা private S3 bucket-এ রাখতে পারেন। Block Public Access, versioning ও retention চালু করুন। অ্যাপের সাধারণ `S3_*` মিডিয়া সেটিংস দিয়ে এই workflow S3-তে কপি করে না। এখানে S3 আপলোড ম্যানুয়াল।

**ফেরানোর আগে** — নতুন বিচ্ছিন্ন ডেটাবেসে পরীক্ষা করুন। কনটেন্ট, মিডিয়া এবং সাইন-ইন মিলিয়ে নিয়ে তবেই প্রোডাকশন বদলানোর সিদ্ধান্ত নিন। শুধু পরীক্ষা করতে প্রোডাকশনে Replace চাপবেন না। [সম্পূর্ণ রিকভারি নির্দেশনা](OFFSITE_BACKUP_RUNBOOK_BN.md) · [S3 public access বন্ধ রাখা](https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-control-block-public-access.html)

<a id="turnstile"></a>
## ৪. ফর্মে Cloudflare Turnstile

এটি হোমপেজ ও Page Studio-এর প্রকাশিত Contact Form-এর স্বয়ংক্রিয় স্প্যাম কমাতে সাহায্য করে। CMS লগইন বা Ask MH-এর জন্য এই পরিবর্তন প্রযোজ্য নয়। বর্তমান Vercel hostname দিয়েও শুরু করা যায়।

1. Cloudflare → Turnstile → Add widget → Managed। Hostname হিসেবে `mahmudportfolio-azure.vercel.app` দিন। পরে নতুন ডোমেইন চালু করলে সেটিও অনুমোদন করুন। এখানে প্রোটোকল বা পাথ দেবেন না।
2. Vercel-এ একই widget-এর **দুটি মান একসঙ্গে** বসান। `TURNSTILE_SITE_KEY` ব্রাউজারে দেখা যাবে। `TURNSTILE_SECRET_KEY` শুধু সার্ভারের জন্য। Production ও Preview আলাদা রাখুন। এই সংস্করণের কোড ডেপ্লয় হওয়ার পরেই সক্রিয় করুন।
3. CMS → Control Center-এ Turnstile চেক করুন। [পাবলিক কনফিগ](https://mahmudportfolio-azure.vercel.app/api/public/inquiry-verification)-এ শুধু `siteKey` আসবে। `null` মানে বন্ধ। শুধুমাত্র secret থাকলে ফর্ম সাময়িকভাবে আটকে যাবে।
4. দুই ফর্মেই নিজের নমুনা ইনকোয়ারি দিয়ে পরীক্ষা করুন। Submit-এর সময় যাচাই চালু হয়। সফল হলে CMS-এ একবার সেভ হওয়ার কথা। যাচাই ব্যর্থ হলে লেখা রেখে আবার চেষ্টা করুন। সাইটে অন্য পেজ খুললেই Cloudflare স্ক্রিপ্ট লোড হওয়ার কথা নয়।

**বন্ধ করতে** — দুটি মান একসঙ্গে সরিয়ে পুনরায় ডেপ্লয় করুন। কোনো অবস্থাতেই secret HTML বা CMS কনটেন্টে দেবেন না। [Cloudflare widget](https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/) · [সার্ভার যাচাই](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/)

<a id="content"></a>
## ৫. ডেমো থেকে বাস্তব পোর্টফোলিও

প্রথমে ব্যাকআপ নিন। একবারে একটি অংশ বদলে Draft → Preview → Publish অনুসরণ করুন। সব নমুনা একযোগে মুছবেন না।

| ক্রম | CMS-এ কোথায় | কী দেবেন ও কী দেখবেন |
|---|---|---|
| ১ | Site Settings, Media Library | সঠিক নাম, পদবি, ছবি, favicon, ইমেইল, WhatsApp, LinkedIn, CV। ছবি ও PDF খুলে দেখুন। |
| ২ | Projects | নিজের সেরা ৩–৬টি কাজ। ভূমিকা, সমস্যা, সমাধান, অনুমোদিত ছবি, alt text ও প্রমাণযোগ্য ফলাফল। পুরোনো slug বদলালে redirect দিন। |
| ৩ | Homepage Studio, Slider Control | Hero-এর লেখা ও ছবি, floating cards, Selected Work, দুই স্লাইডারের উৎস। ডেমো সরানোর আগে আসল প্রকাশিত কাজ নির্বাচন করুন। |
| ৪ | Services, Skills & Tools, Brands | আসল সেবা ও দক্ষতা, ব্যবহারযোগ্য সফটওয়্যার, অনুমতি পাওয়া লোগো। নমুনা লোগোকে ক্লায়েন্টের প্রমাণ হিসেবে দেখাবেন না। |
| ৫ | Testimonials, Journal, Ask MH | অনুমোদিত মতামত, নিজের লেখা, যাচাইকৃত তথ্য। প্রমাণ না থাকলে অংশ লুকিয়ে রাখুন। |
| ৬ | Menu Manager, Page Studio, SEO & Visibility | Header, footer, nested menu, CTA, title, description, social image ও পুরোনো লিংক যাচাই করুন। |

**শেষ পরীক্ষা** — লগআউট করে ফোন, ট্যাবলেট ও ডেস্কটপে হোম, Work, Journal, Services, Hire, বিস্তারিত পেজ ও যোগাযোগ ফর্ম দেখুন। CV, WhatsApp ও ইমেইলের গন্তব্য মিলিয়ে নিন। ভুল হলে আগের revision বা ড্রাফট ফিরিয়ে আনুন। নতুন কনটেন্ট ঠিক হলে আবার ব্যাকআপ নিন।
