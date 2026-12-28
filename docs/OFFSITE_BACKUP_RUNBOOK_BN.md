# স্বাধীন encrypted backup ও restore rehearsal

এই ব্যবস্থা Vercel/Neon-এর বাইরে GitHub Actions-এর private artifact storage-এ প্রতিদিন একটি AES-256-GCM encrypted recovery package রাখে। এতে PostgreSQL custom dump এবং Vercel Blob-এর মূল media binary থাকে। Authenticated encryption archive বদলানো হয়েছে কিনা শনাক্ত করে। একই run-এ package decrypt করে শুধু GitHub runner-এর loopback PostgreSQL-এ restore করা হয় এবং প্রতিটি media file-এর SHA-256 checksum মেলানো হয়। Production database-এ restore করার কোনো automated path নেই।

## একবারের সেটআপ

Repository → Settings → Secrets and variables → Actions-এ তিনটি repository secret দিন। Environment secret ব্যবহার করলে workflow job-এ সেই environment-ও নির্দিষ্ট করতে হবে।

- `PRODUCTION_DATABASE_URL` — schema, table, sequence এবং data পড়তে পারে এমন production PostgreSQL connection string। সম্ভব হলে backup-only database role ব্যবহার করুন। Workflow PostgreSQL 17 client ব্যবহার করে।
- `PRODUCTION_BLOB_READ_WRITE_TOKEN` — Vercel Blob token। আলাদা read-only token পাওয়া গেলে সেটি অগ্রাধিকার দিন।
- `BACKUP_ENCRYPTION_PASSPHRASE` — password manager দিয়ে তৈরি অন্তত ৩২ অক্ষরের আলাদা secret। এটি হারালে archive ফেরানো যাবে না। Repository বা Vercel environment-এ plain text হিসেবে লিখবেন না।

Repository private রাখুন এবং Actions artifact পড়ার permission শুধু বিশ্বস্ত administrator-দের দিন। Workflow প্রতিদিন ২০:৪৫ UTC-তে চলে। GitHub verified encrypted artifact ৩০ দিন পরে নিজে মুছে দেয়। `workflow_dispatch` দিয়ে manual run করা যায়।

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

প্রথমে Run workflow দিয়ে পরীক্ষা করুন। সফল হলে Settings → Secrets and variables → Actions → Variables থেকে OFFSITE_BACKUP_ENABLED নামের repository variable-এ true লিখুন। দৈনিক কাজটি এই সুইচ ছাড়া চালু হবে না।
