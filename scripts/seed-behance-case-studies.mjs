import { publishGuides } from './studio-guides.mjs';
import { publishCollection } from './studio-collection.mjs';
import { stories } from './studio-journal.mjs';
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { behanceCaseStudies } from './behance-case-studies.mjs';

const db = new PrismaClient();
const isPreviewDeployment = process.env.VERCEL_ENV === 'preview';
const isProductionDeployment = process.env.VERCEL_ENV === 'production';
const publish = process.env.PUBLISH_BEHANCE_CASE_STUDIES === 'true' || isPreviewDeployment || isProductionDeployment;

let created = 0;
let skipped = 0;

try {
  if (isProductionDeployment) console.log('production Behance release authorized by the owner on 2026-11-12; create-only safeguards remain active');

  for (const entry of behanceCaseStudies) {
    if (isProductionDeployment && stories.some(s=>s.projectSlug===entry.project.slug)) continue;
    const { resultMetrics, ...project } = entry.project;
    const existing = await db.project.findUnique({ where: { slug: project.slug } });

    if (existing) {
      skipped += 1;
      console.log(`skip ${project.slug}: an existing CMS record was preserved`);
      continue;
    }

    const status = publish ? 'PUBLISHED' : 'DRAFT';
    await db.project.create({
      data: {
        ...project,
        status,
        publicModifiedAt: status === 'PUBLISHED' ? new Date() : null,
        gallery: project.gallery,
        credits: project.credits,
        projectBlocks: project.projectBlocks,
        resultMetrics: { create: resultMetrics },
      },
    });
    created += 1;
    console.log(`create ${project.slug}: ${status}`);
  }

  if (isProductionDeployment) {
    await publishCollection(db, behanceCaseStudies, process.env.APP_ORIGIN?.trim() || 'https://mahmudportfolio-azure.vercel.app');
    await publishGuides(db, process.env.APP_ORIGIN?.trim() || 'https://mahmudportfolio-azure.vercel.app');
  }
  console.log(`Behance case studies complete: ${created} created, ${skipped} preserved`);
} finally {
  await db.$disconnect();
}
