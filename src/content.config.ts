import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: ({ image }) => z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    tags: z.array(z.string().trim().min(1)).default([]),
    draft: z.boolean().default(false),
    lead: z.string().optional(),
    cover: image().optional(),
    coverAlt: z.string().optional(),
  }),
});

export const collections = { blog };
