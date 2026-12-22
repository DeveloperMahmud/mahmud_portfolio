-- One-time copy for the six audited public records. Do not repopulate fields
-- cleared by editors on later deployments or affect similarly named projects.
UPDATE "Project" AS p
SET "seoDescription" = copy.summary, "updatedAt" = CURRENT_TIMESTAMP AT TIME ZONE 'UTC'
FROM (VALUES
  ('cmuzhmtj90007cxkclmgdf65e', 'asf',
    'An Amazon storefront test project in Mahmudul Hassan’s e-commerce portfolio.'),
  ('cmurdd0de0006cxe4z8i7wmde', 'brand-identity-northline',
    'Explore the Northline brand identity concept, from logo direction and typography to supporting graphics and brand applications.'),
  ('cmurdd1cz0008cxe4r2tzljxl', 'product-motion-launch-film',
    'See how a social-first product launch film uses motion, editing and visual rhythm to highlight product benefits.'),
  ('cmurdd2050009cxe4h75rcbpi', 'landing-page-product-launch',
    'Explore a landing page concept designed around a single product launch, with a focused layout for the digital campaign.'),
  ('cmurdd2mp000acxe46gf35i62', 'electrical-sld-commercial-building',
    'Review a commercial building electrical single-line diagram sample with a clear visual hierarchy and structured technical documentation.'),
  ('cmurdd36o000bcxe427whr43x', 'packaging-system-everyday-goods',
    'Explore a packaging design concept for Everyday Goods that keeps multiple products visually connected across the range.')
) AS copy(id, slug, summary)
WHERE p.id = copy.id AND p.slug = copy.slug
  AND p."deletedAt" IS NULL AND p.status = 'PUBLISHED'
  AND p.visibility = 'PUBLIC' AND p."clientOnly" = FALSE
  AND (p."scheduledAt" IS NULL OR p."scheduledAt" <= CURRENT_TIMESTAMP AT TIME ZONE 'UTC')
  AND (p."seoDescription" IS NULL OR p."seoDescription" = '')
  AND p."updatedAt" = TIMESTAMP '2026-12-17 17:34:39.152';
