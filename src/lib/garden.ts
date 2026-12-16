/**
The topics that Writing groups posts under, in the order the page shows
them. A post names its bed by slug in its frontmatter (`bed`).
*/
export const BED_SLUGS = ["software", "life", "games", "space"] as const;

export const BEDS: readonly {
  slug: (typeof BED_SLUGS)[number];
  name: string;
}[] = [
  { slug: "software", name: "Software and maps" },
  { slug: "life", name: "Life" },
  { slug: "games", name: "Games, film and sport" },
  { slug: "space", name: "Space and climate" },
];

/**
How settled a piece of writing is. Notes are seedlings; a post is evergreen
unless its frontmatter says otherwise (`stage`).
*/
export const STAGE_SLUGS = ["seedling", "budding", "evergreen"] as const;

export type Stage = (typeof STAGE_SLUGS)[number];

export const STAGES: readonly { slug: Stage; name: string; meaning: string }[] =
  [
    { slug: "seedling", name: "Seedling", meaning: "a rough first thought" },
    { slug: "budding", name: "Budding", meaning: "still growing" },
    {
      slug: "evergreen",
      name: "Evergreen",
      meaning: "finished, though I may still tend it",
    },
  ];

interface Dated {
  data: { pubDate: Date; updatedDate?: Date };
}

/** When a post was last tended: its updated date, or the day it was planted. */
export function lastTended(post: Dated): Date {
  return post.data.updatedDate ?? post.data.pubDate;
}

interface Planted extends Dated {
  data: Dated["data"] & { bed: (typeof BED_SLUGS)[number] };
}

/**
Groups posts into their beds, in `BEDS` order with empty beds left out, and
puts the most recently tended post first in each.
*/
export function getBeds<T extends Planted>(posts: T[]) {
  return BEDS.map((bed) => ({
    ...bed,
    posts: posts
      .filter((post) => post.data.bed === bed.slug)
      .toSorted((a, b) => lastTended(b).valueOf() - lastTended(a).valueOf()),
  })).filter((bed) => bed.posts.length > 0);
}
