# Bored Ape's Ledger

My portfolio and notes, built with [SvelteKit](https://svelte.dev/docs/kit). Every page is built ahead of time into `build/`, so
it can sit on any static host.

```bash
npm install
npm run dev      # local site that updates as you edit
npm run check    # types
npm run lint     # formatting and lint
npm run build    # the finished site, in build/
npm run preview  # look at the finished site
```

## Publishing

Every change to `main` is published to GitHub Pages by `.github/workflows/site.yml`. It works out whether the site sits at
`/svelte-portfolio` or on its own domain. To build for the folder by hand, run `BASE_PATH=/svelte-portfolio npm run build`.

## Add a project

Add an entry to `src/lib/projects.ts` and a 1440 × 900 screenshot to `src/lib/assets/`.

## Add a note

Add a Markdown file to `src/notes/`. Its file name becomes its address, and it needs this header:

```
---
title: The title
kind: book
date: 2026-01-31
takeaway: The point in a sentence.
---
```

`kind` is `book`, `lecture` or `other`. The build stops and names the file if something in the header is missing or wrong.
