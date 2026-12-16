import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "zod";
import { BED_SLUGS, STAGE_SLUGS } from "./lib/garden";

/**
The blog post collection, loaded from `src/content/blog/*.md`. Frontmatter
`draft: true` posts pass this schema but are filtered out everywhere by
`getBlogPosts()` (`src/lib/blog.ts`), not here.
*/
const tagsSchema = z.array(z.string()).optional().default([]);

const blog = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/blog" }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    draft: z.boolean().optional().default(false),
    featured: z.boolean().optional().default(false),
    tags: tagsSchema,
    bed: z.enum(BED_SLUGS),
    stage: z.enum(STAGE_SLUGS).optional().default("evergreen"),
  }),
});

/**
Short notes, loaded from `src/content/notes/*.md`. A note needs only a date;
without a title it is named by its first sentence (`getNoteTitle`).
*/
const notes = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/notes" }),
  schema: z.object({
    pubDate: z.coerce.date(),
    title: z.string().optional(),
    draft: z.boolean().optional().default(false),
  }),
});

export const collections = { blog, notes };
