---
title: "Sweat the Small Stuff: remark-smartypants"
description: "How the remark-smartypants plugin turns straight quotes, double hyphens and three dots into proper typography at build time, with no extra effort."
pubDate: 2026-03-25
tags:
  - "software"
  - "web dev"
---

If you write on the web, you are almost certainly publishing ugly punctuation. Straight quotes instead of curly ones. Two hyphens instead of an em dash. Three dots instead of an ellipsis character. Most people never notice, and the ones who do can't unsee it.

[remark-smartypants](https://github.com/silvenon/remark-smartypants) fixes this automatically. It is a remark plugin, part of the unified ecosystem that powers Markdown processing in tools like Astro, Next.js, and Gatsby. Drop it into your remark pipeline and it transforms "dumb" ASCII punctuation into its typographically correct Unicode equivalent.

Here's what it does:

- `"straight quotes"` become "curly quotes"
- `'single quotes'` become 'single quotes'
- `--` becomes an em dash and `---` an en dash (with the `inverted` option shown below)
- `...` becomes a proper ellipsis

That's the entire pitch. There's one option (`dashes`) if you care which dash `--` produces, and otherwise nothing to decide. It processes your Markdown at build time and outputs the right characters.

## Why bother?

Curly quotes and proper dashes show up in nearly every printed book but rarely on the web. Good defaults in your build pipeline mean better output without having to think about it.

## Using it in Astro

In your Astro config, add it to the `remarkPlugins` array:

```js
import remarkSmartypants from "remark-smartypants";

export default defineConfig({
  markdown: {
    remarkPlugins: [[remarkSmartypants, { dashes: "inverted" }]],
  },
});
```

Every Markdown file Astro processes (blog posts, content collections, standalone pages) gets proper typographic punctuation for free.

Under the hood, remark-smartypants uses [retext-smartypants](https://github.com/retextjs/retext-smartypants), which itself is a port of John Gruber's [SmartyPants](https://daringfireball.net/projects/smartypants/), the same algorithm that's been cleaning up punctuation since 2003. That is a long time to have met edge cases.
