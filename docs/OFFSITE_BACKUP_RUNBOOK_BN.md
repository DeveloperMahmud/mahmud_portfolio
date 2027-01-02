# স্বাধীন encrypted backup ও restore rehearsal

এই ব্যবস্থা Vercel/Neon-এর বাইরে GitHub Actions-এর private artifact storage-এ প্রতিদিন একটি AES-256-GCM encrypted recovery package রাখে। এতে PostgreSQL custom dump এবং Vercel Blob-এর মূল media binary থাকে। Authenticated encryption archive বদলানো হয়েছে কিনা শনাক্ত করে। একই run-এ package decrypt করে শুধু GitHub runner-এর loopback PostgreSQL-এ restore করা হয় এবং প্রতিটি media file-এর SHA-256 checksum মেলানো হয়। Production database-এ restore করার কোনো automated path নেই।

## একবারের সেটআপ

Repository → Settings → Secrets and variables → Actions-এ তিনটি repository secret দিন। Environment secret ব্যবহার করলে workflow job-এ সেই environment-ও নির্দিষ্ট করতে হবে।

- `PRODUCTION_DATABASE_URL` — schema, table, sequence এবং data পড়তে পারে এমন production PostgreSQL connection string। সম্ভব হলে backup-only database role ব্যবহার করুন। Workflow PostgreSQL 17 client ব্যবহার করে।
- `PRODUCTION_BLOB_READ_WRITE_TOKEN` — Vercel Blob token। আলাদা read-only token পাওয়া গেলে সেটি অগ্রাধিকার দিন।
- `BACKUP_ENCRYPTION_PASSPHRASE` — password manager দিয়ে তৈরি অন্তত ৩২ অক্ষরের আলাদা secret। এটি হারালে archive ফেরানো যাবে না। Repository বা Vercel environment-এ plain text হিসেবে লিখবেন না।

পাবলিক রিপোর artifact অন্যরা ডাউনলোড করতে পারে। কেবল এনক্রিপ্টেড প্যাকেজ আপলোড করুন। পাসফ্রেজ কখনও Git বা লগে রাখবেন না।

## কীভাবে ফল যাচাই করবেন

Actions → Encrypted off-site recovery → সর্বশেষ run খুলুন। `Restore into isolated PostgreSQL and verify media checksums` পাস না করলে artifact upload হবে না। ব্যর্থ run-এর log-এ secret প্রকাশ করা হয় না। Vercel/Neon backup এবং এই off-site backup দুটোই রাখুন।

## বাস্তব disaster recovery

Automated workflow production restore করে না। Recovery-এর সময় verified artifact download করুন, password manager থেকে passphrase নিন এবং নতুন/খালি PostgreSQL database ও নতুন media store তৈরি করুন। প্রথমে isolated environment-এ restore, data count, login, public pages এবং media পরীক্ষা করুন। যাচাই শেষে DNS বা production environment বদলান। পুরোনো production database কখনো সরাসরি overwrite করবেন না।

স্থানীয় rehearsal command শুধু loopback database গ্রহণ করে:

```powershell
$env:BACKUP_ENCRYPTION_PASSPHRASE = '<password-manager value>'
$env:OFFSITE_REHEARSAL_DATABASE_URL = 'postgresql://user:password@127.0.0.1:5432/empty_rehearsal'
node scripts/verify-offsite-backup.mjs 'C:\path\to\portfolio-backup.tar.gz.enc'
```

## সীমা ও রক্ষণাবেক্ষণ

- Backup archive-এ public Blob binary থাকলেও archive encrypted। Database-এ private inquiries থাকতে পারে, তাই download করা file-ও sensitive হিসেবে রাখুন।
- Default workflow সর্বোচ্চ ৫ GiB media নেয়। প্রয়োজন হলে `BACKUP_MAX_MEDIA_BYTES` বাড়ান এবং GitHub artifact quota পর্যবেক্ষণ করুন।
- ৩০ দিনের বেশি history দরকার হলে একই encrypted file একটি versioned S3/R2 bucket-এ lifecycle lock সহ রাখার আলাদা approved step যোগ করুন।
- প্রতি মাসে সর্বশেষ successful run দেখুন। প্রতি quarter-এ আলাদা staging environment-এ manual recovery drill করুন এবং ফল operations log-এ লিখুন।

প্রথমে Run workflow দিয়ে পরীক্ষা করুন। সফল হলে Settings → Secrets and variables → Actions → Variables থেকে OFFSITE_BACKUP_ENABLED নামের repository variable-এ true লিখুন। স্বয়ংক্রিয় কাজটি এই সুইচ ছাড়া চালু হবে না।


## CMS থেকে ব্যাকআপের সময় বদলানো

**System Health & Recovery → Migration → Encrypted recovery package** খুলুন। শুধু Admin এই সুবিধা পাবেন। Off-site backup frequency বেছে বর্তমান CMS পাসওয়ার্ড দিয়ে **Save frequency** চাপুন। Recheck দিয়ে সংরক্ষিত মান দেখুন। এটি পরিবর্তন করলে পুরোনো কপির মেয়াদ বদলাবে না।

| মোড | বাংলাদেশ সময় | নতুন কপির মেয়াদ | ৩৮.৯ MB ধরে আনুমানিক জায়গা |
|---|---|---|---|
| Daily (প্রাথমিক সেটিং) | প্রতিদিন রাত ২:৪৫ | ৭ দিন | ২৭২ MB |
| Weekly | রবিবার রাত ২:৪৫ | ৩০ দিন | ১৫৬–১৯৫ MB |
| Manual only | নিজে চালালে | ৩০ দিন | প্রতিবার ৩৮.৯ MB |

**Back up now** যেকোনো মোডে বর্তমান CMS পাসওয়ার্ড দিয়ে চালানো যায়। এতে নির্বাচিত সময়সূচি বদলায় না। Request accepted দেখালে **Workflow runs** খুলুন। Success-এর সঙ্গে backup-and-rehearse সফল ও Artifacts-এ নতুন প্যাকেজ আছে কি না দেখুন। শুধু schedule ধাপ সফল হলে নতুন কপি হয় না। GitHub-এর সময় কিছুটা পিছোতে পারে। OFFSITE_BACKUP_ENABLED=true থাকলে প্রতিদিন হালকা read-only ডেটাবেস পরীক্ষা হয়, এমনকি Manual only মোডেও। এটিও বন্ধ করতে GitHub variable false করুন। তখন CMS-এ Daily বা Weekly বাছলেও আবার true না করা পর্যন্ত স্বয়ংক্রিয় কপি হবে না। আলাদা CMS daily-care অপরিবর্তিত থাকবে।

### ফ্রি প্ল্যানে খরচ বোঝা

- [GitHub Actions](https://docs.github.com/en/billing/concepts/product-billing/github-actions) এর পাবলিক রিপোর স্ট্যান্ডার্ড রানার ফ্রি। ব্যক্তিগত Free প্ল্যানে ৫০০ MB artifact বরাদ্দের সঙ্গে অন্য রিপোর ব্যবহারও মিলিয়ে দেখুন। Settings → Billing and licensing → Usage দেখুন। কপি বড় হলে বা ঘন ঘন ম্যানুয়াল রান করলে জায়গা বেশি লাগবে।
- [Vercel Blob](https://vercel.com/storage/blob) থেকে প্রতিটি পূর্ণ ব্যাকআপে সব মূল ফাইল পড়া হয়। ৫.১ MB হলে ৩০ দিনে প্রায় ১৫৩ MB, সপ্তাহে একবার নিলে ২০–২৬ MB। অন্য দর্শকের ডাউনলোড ও অপারেশন যোগ হবে। [Neon](https://neon.com/pricing) থেকে ডাম্প নিলে নেটওয়ার্ক ও কম্পিউট লাগে। কমপ্রেসড ডাম্পের আকার দিয়ে প্রকৃত নেটওয়ার্ক ব্যবহার মাপা যায় না।
- নিয়মিত সম্পাদনা করলে Daily, কম বদলালে Weekly, বড় পরিবর্তনের আগে Back up now ব্যবহার করুন। Weekly-তে শেষ কপির পর এক সপ্তাহের পরিবর্তন হারাতে পারেন। প্যাকেজের আকার ও ফ্রি সীমা নিয়মিত দেখুন।

### মিডিয়া মিলিয়ে দেখা

Migration → Media inventory-তে অমিল ফাইলের নাম ও Trash অবস্থা দেখুন। GitHub-এর Restore ধাপে local.tracked হলো source.tar-এ মেলা রেকর্ডের সংখ্যা। missingInTrash অন্য অমিলের অংশ। কোনো সক্রিয় ফাইল বাদ গেলে মূল কপি Media Library-তে আপলোড করে ব্যবহারকারী পেজে লিংক বদলান। পুরোনো রেকর্ড যাচাই না করে মুছবেন না। নিজস্ব S3 বা Git-এর বাইরের uploads আলাদা রাখুন। [এনক্রিপ্টেড নোটসহ মাইগ্রেশন গাইড](HOSTING_AND_DISCOVERY_BN.md) দেখুন।
Active local files found শুধু সক্রিয় রেকর্ড গুনবে। Trash-এ মূল ফাইল অনুপস্থিত হলে Restore বন্ধ থাকবে। রিস্টোর রিপোর্টে trashedUploadsReferenced প্রজেক্ট, পেজ, সেটিংসসহ নির্বাচিত টেবিলে পুরোনো আপলোডের URL আছে কি না গুনবে। বাইরের লিংক বা পরিবর্তিত URL এতে ধরা নাও পড়তে পারে।
