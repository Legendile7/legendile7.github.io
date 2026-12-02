import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: ({ image }) => z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    category: z.string().trim().min(1).optional(),
    tags: z.array(z.string().trim().min(1)).default([]),
    draft: z.boolean().default(false),
    lead: z.string().optional(),
    cover: image().optional(),
    coverAlt: z.string().optional(),
    youtubeId: z.string().regex(/^[A-Za-z0-9_-]{11}$/).optional(),
    video: z.object({
      src: z.string(), captions: z.string(), still: image().optional(), stillAlt: z.string().optional(),
    }).optional(),
    paperPdf: z.string().optional(),
    paperPreview: z.string().optional(),
  }),
});

export const collections = { blog };
