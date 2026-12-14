import { z } from 'zod';

const safeHeroAssetUrl = z.string().trim().max(2000).refine(value => {
  if (!value) return true;
  if (/[\\\s]/.test(value)) return false;
  try {
    if (value.startsWith('/')) {
      return !value.startsWith('//')
        && new URL(value, 'https://portfolio.invalid').origin === 'https://portfolio.invalid';
    }
    const parsed = new URL(value);
    return /^https:\/\//i.test(value) && parsed.protocol === 'https:' && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}, 'Image must be an empty value, a same-site path or an HTTPS URL without credentials.');

export const heroFloatingCardSchema = z.object({
  x: z.number().finite().min(-16).max(16).optional(),
  y: z.number().finite().min(-18).max(18).optional(),
  scale: z.number().finite().min(75).max(110).optional(),
  rotation: z.number().finite().min(-15).max(15).optional(),
  image: safeHeroAssetUrl.optional(),
  icon: z.enum(['NONE', 'STAR', 'ARROW', 'LAYERS']).optional()
}).strict();

/**
 * Hero configuration is intentionally additive. Existing and future hero fields
 * are preserved, while the interactive card payload receives bounded validation.
 */
export const heroConfigSchema = z.object({
  printCards: z.array(heroFloatingCardSchema).max(2).optional()
}).passthrough();
