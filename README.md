# Mega-DOS website

[mega-dos.dev](https://mega-dos.dev/) · [Blog](https://mega-dos.dev/blog/) · [Manual](https://mega-dos.dev/docs/) · [Inside Mega-DOS](https://mega-dos.dev/architecture/) · [Design](https://mega-dos.dev/design/) · [Feeds](https://mega-dos.dev/feeds/)

Write in Markdown. The [Pages workflow](.github/workflows/site.yml) builds
the site with Astro, checks links and metadata, renders social previews
and deploys a successful build of `main`. Pull requests run the same checks
without publishing. Keep specifications in [Design](https://github.com/Mega-DOS/Design)
and implementation details in [Core](https://github.com/Mega-DOS/Core).

*Website, blog, manual and publishing guide co-authored by Mega-DOS contributors and OpenAI Codex.*

## Preview a change

Use Node 24 or newer, the pnpm version in [package.json](package.json)
and a full Git checkout of Design
alongside this repository or at `~/Developer/Design`. For another location,
set `MD_DESIGN` to the checkout path. Set `MD_CORE` to a clean [Core](https://github.com/Mega-DOS/Core)
checkout to check the manual against the guest. The output is static HTML, CSS,
images, local fonts and a small search script.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost:4321](http://localhost:4321/). Edits rebuild automatically.
Use `MD_DRAFTS=1 pnpm dev` to preview unpublished posts in `_drafts/`
and posts marked `draft: true`. Production omits drafts and future posts.
This is a public repository. Keep private drafts outside Git.

## Publish a spec or architecture decision

Edit only the numbered Markdown files in [docs/specs](https://github.com/Mega-DOS/Design/tree/main/docs/specs)
or [docs/adr](https://github.com/Mega-DOS/Design/tree/main/docs/adr) in Design.
Keep the number at the beginning of the filename and the title in the first
level-one heading. Use regular relative Markdown links. No front matter is
needed. A spec such as `02-reference-machine.md` lives at `/design/specs/02/`.
An ADR such as `0006-first-reference-machine.md` lives at `/design/adr/0006/`.

The [Astro content loader](src/lib/design-loader.ts) reads the checkout’s committed HEAD.
Restart the preview after committing in Design. The importer uses
questions from the spec table in Design’s README when available.
It resolves links among design pages locally. Links to the glossary,
research and other files open on GitHub at the same revision. Preserve
existing heading IDs when revising a document. The deployed [design URL list](https://mega-dos.dev/design/urls.txt)
includes its headings and is generated on each build.

At minute 23 of each hour, the workflow reads `main` in Design and
Core. It skips the build if both revisions match the deployed site
and the published security contact has more than 30 days left.
Pushes to the website’s `main` and manual runs of
[Build and publish website](https://github.com/Mega-DOS/Website/actions/workflows/site.yml)
on that branch rebuild immediately. Each build uses the exact commits
selected at the start. Check [the published design](https://mega-dos.dev/design/revision.txt)
and [the implementation checked against the manual](https://mega-dos.dev/docs/revision.txt).
Keep the Pages publishing source set to GitHub Actions so the importer and image renderer can run.

GitHub Pages serves `mega-dos.dev` through the repository’s custom domain
setting. The [Astro site URL](astro.config.mjs) supplies the canonical
links, sitemap, feeds and hostname printed on share cards.

## Write a post

Start in `_drafts/my-post.md` or create `_posts/YYYY-MM-DD-my-post.md`.
The filename sets the publication day in UTC and the permanent address
`/blog/my-post/`. Give every post a unique slug, starting with a letter or
digit. The directories `topics` and `tags` are reserved. A new title can keep the
same filename. Use the following front matter and replace the sample credits
with the contributors to the post.

```markdown
---
title: "A second look at the boot image"
description: "What changed when we rebuilt the monitor?"
topic: Stage 0
tags: [Boot process, Monitor]
author: Mega-DOS contributors, co-authored with OpenAI Codex
---

Start with the first paragraph. The layout supplies the title.

## A section

Link to the [manual](/docs/) or the relevant design issue.
```

Use `topic` for one broad category beside the date. Add `tags` as a YAML
list for subjects that cross topics. Both are optional. Reuse the spelling
in the [topic directory](https://mega-dos.dev/blog/topics/) and
[tag directory](https://mega-dos.dev/blog/tags/). Each directory lists
post counts and links to newest-first archives, such as `/blog/topics/stage-0/`
and `/blog/tags/boot-process/`. Search by topic or tag name, or type
`#Monitor`. Tags appear in both feeds and the page metadata. The build
rejects distinct names that would produce the same URL.

Without a description the post list uses the first paragraph. Put media
under `public/assets/blog/my-post/` with attribution and useful alt text.
Set `image` for a share preview and feed thumbnail. If that image appears
in the article, the share card uses its first nonempty alt text. Add `hero_alt` to
show the illustration above the article and fill the share card with it.
Use a wide image with the subject toward the right so the title stays legible.

```yaml
image: /assets/blog/my-post/living-room.webp
hero_alt: A home PC connected to a wall of mainframe tape drives at sunset.
```

Move large media to object storage if it begins to dominate the repository.

To publish a draft, move it to `_posts/` with the date prefix. Check the
homepage, archive and post. The homepage shows the latest three entries.
The [Atom feed](https://mega-dos.dev/feed.xml) carries full posts.
[RSS](https://mega-dos.dev/rss.xml) carries summaries.
Every topic and tag automatically gets the same two formats. Append
`feed.xml` or `rss.xml` to an archive URL, such as
[`/blog/topics/stage-0/feed.xml`](https://mega-dos.dev/blog/topics/stage-0/feed.xml).
Each feed includes the ten newest matching posts. The archive and
[feed directory](https://mega-dos.dev/feeds/) link to both formats.

Feed readers use Atom IDs and RSS GUIDs to recognise articles they’ve already
seen. The [feed writer](src/lib/feeds.ts) preserves IDs issued on the original
domain. New posts, manual pages and feeds get IDs on `mega-dos.dev` automatically.

## Add a manual page

Create `_manual/my-guide.md` for `/docs/my-guide/`. Keep the filename stable.
Set `date` to the most recent substantial revision so the
[manual feed](https://mega-dos.dev/docs/feed.xml) picks it up.
Use a unique numeric order and keep pages of a group together. The index,
sidebar and previous and next links follow this order.

```markdown
---
title: "Read a buffer"
description: "Find the last byte of a transfer."
group: Guides
order: 35
date: 2026-12-25
author: Mega-DOS contributors, co-authored with OpenAI Codex
---

State the result and link to any prerequisites.

## Read the last byte

Use [`peek`](/docs/commands/#peek) with a hexadecimal offset.
```

Use **Quick start** for the shortest working session, **Learn** for concepts,
**Guides** for tasks and **Reference** for command syntax. A featured page
adds `featured: true` and one of `icon: monitor`, `chip`, `disk` or `folder`.
Reserve these for homepage links. Put PC setup commands in `sh` fences and
accepted monitor examples in `text` fences and deliberate refusals in
`monitor-refusal` fences. Try both in a disposable guest.

## Security contacts

Send suspected vulnerabilities privately using the [reporting policy](https://mega-dos.dev/security/).
Use [webmaster@mega-dos.dev](mailto:webmaster@mega-dos.dev) for other website problems.
Keep the page aligned with the [organization policy](https://github.com/Mega-DOS/.github/blob/main/SECURITY.md).

Every build publishes [security.txt](https://mega-dos.dev/.well-known/security.txt)
with a 180-day expiry and a matching copy at `/security.txt`. The scheduled
check renews it even if the source revisions stay the same. The Pages upload
includes hidden files so the build rejects any other hidden path under `dist/`.

## Link previews and search

Each public page derives its share card, Open Graph and X tags, canonical
link and JSON-LD from the same title and description. Use `seo_description`
when the list summary needs more context in search results. For a post by
an individual, set `author_name` to the person's name as it appears in
`author`. Keep the full byline and editing credits in `author`.
For a post written by a coding agent, set `software_author: true` and
put the agent’s byline in `author`. Omit `author_name`. The page and feeds
carry the byline and the structured data uses `creditText`.

[robots.txt](https://mega-dos.dev/robots.txt) allows crawling and points
to the [sitemap](https://mega-dos.dev/sitemap.xml). Use that same URL in
Google Search Console and Bing Webmaster Tools. Each build covers the
public HTML pages, including all specifications and ADRs. Article modification
dates come from the content or the source document’s Git history. Leave them
alone for routine rebuilds.

A post or manual page can set `image` to put artwork on its share card.
The sitemap and structured data use the illustrations readers see on the
page. Keep them under `/assets/` and write descriptive alt text. The build
checks those images, the breadcrumb links and whether visitors can reach
each page by following links from the homepage with JavaScript off.

### Notify search engines

Each production build compares [page versions](https://mega-dos.dev/page-versions.json)
with the previous deployment. A version covers a page’s main content and
structured data. The importer ignores changes to the design revision alone.
The first deployment after migration announces the whole site. Later builds
send only new, changed and removed page URLs. The sitemap remains the full
inventory for Google and other crawlers.

The [IndexNow job](.github/workflows/site.yml) runs after Pages publishes
the site. It checks the live inventory and verification file before sending
one batch to the [shared endpoint](https://www.indexnow.org/documentation).
Preview builds and pull requests never send notifications. No reader requests
or search terms go to IndexNow.

The site serves its own scripts, fonts and images. Opening search downloads
`/search.json` and the browser filters the entries locally. Search Console
and Bing Webmaster Tools report impressions and clicks in search results.
They cannot tell us how many people visited directly or followed a link
on another site. [GitHub Pages logs visitor IP addresses for security](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection).

To rotate the proof, set the repository’s `INDEXNOW_KEY` Actions secret to
32 random lowercase hexadecimal digits and run the website workflow on
`main`. The build places the required public text file at the site root.
Keep the value out of Git and logs. Check the job summary for receipt.
HTTP 202 means the service still needs to verify the key. Neither HTTP
200 nor 202 promises indexing. If the notification fails after publication,
check the failed step and retry that job while its deployment is current.

### Preview link cards

The preview server renders the HTML metadata. To generate the actual
1200 × 630 PNGs in `dist/assets/cards/`, run a production build.
The build uses headless Chromium to typeset [the card template](scripts/card.html).

```sh
pnpm exec playwright-core install chromium --only-shell
pnpm build
pnpm preview
```

## Check and publish

```sh
pnpm check
pnpm test
```

The type check includes the Markdown schemas in [content.config.ts](src/content.config.ts).
For production builds install Clang with C23, Objective-C and AArch64 assembly
support. The [Design example checks](scripts/design-examples.mjs) read the
rendered code, check C and Objective-C syntax and assemble the Arm example.
The proposed `.md.calls` directive is checked against the example’s branch
target separately. Shell blocks get a syntax check. Mark transcripts and
pseudocode as `text` in Design.
The test run exercises archive and feed handling, builds `dist/`, checks
links, fragments, canonical addresses, the search index, sitemap and feeds,
then opens the built site in headless Chromium.
Commit the updated [URL list](scripts/urls.txt) with new website pages
and headings. Keep the [Design inventory](scripts/design-urls.txt) from
the same build. CI also checks the last published [Design URLs](https://mega-dos.dev/design/urls.txt)
so an hourly import cannot drop a heading added between Website commits.
Keep old heading IDs reachable with an HTML alias such as `<a id="old-id"></a>`.
Leave a forwarding page at any retired address. CI compares the command and host
references with the help reply, controls and requests recorded in
`docs/test/monitor.json` at the selected Core commit. It also
checks links into Core, shell syntax, Make targets and monitor examples. To include the
source checks locally, run `MD_CORE=/path/to/Core pnpm test`. Otherwise
the local manual revision reads `unchecked`. Replay changed examples in
a disposable guest before publishing. The site build never runs the examples.
For [Build COPY from C](_manual/native-copy.md), [Core's four-boot test](https://github.com/Mega-DOS/Core/blob/main/docs/test/native-copy.md#repeat-the-four-boots)
replays the lesson with pinned Buildchain inputs. Also check the relative
paths by following the manual in a clean set of sibling checkouts.

Preview narrow and wide screens. Try the search button or press `/`.
Search loads `/search.json` on demand. Every article is reachable with
JavaScript disabled. After publishing, check the Pages deployment, the
new page and its feed on the live site.

## License and credits

Original website code and text are licensed under the [MIT License](LICENSE).
Copyright © 2026 Mega-DOS contributors. Third-party materials retain their
own licenses and attribution notices.

- Design specifications and architecture decision records by Mega-DOS
  contributors and OpenAI Codex come from [Design](https://github.com/Mega-DOS/Design)
  under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The site
  adapts their layout, internal links and summaries.
- The [logo](public/assets/mega-dos-logo.svg) and [disk mark](public/assets/mega-dos-mark.svg)
  come unchanged from [Design](https://github.com/Mega-DOS/Design).
  Offered under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
  to the extent rights exist. Credit Mega-DOS contributors and indicate
  changes when sharing adaptations.
- Mega-DOS contributors and OpenAI Codex created the pixel lettering and icons.
  The [living room illustration](public/assets/blog/but-why-tho/living-room.webp)
  for “But why tho” was generated with OpenAI image generation and encoded as WebP.
  The [workstation illustration](public/assets/workstation.webp) was generated with
  OpenAI image generation and encoded as WebP. The [Inside Mega-DOS cover](public/assets/inside-mega-dos.webp)
  was generated with OpenAI image generation and encoded as WebP.
  The [monitor screenshot](public/assets/blog/dos-mode/exam.png)
  is guest output from [Core](https://github.com/Mega-DOS/Core/tree/4ae102f3ac9f2381da4f5d666606a1975fb0475f)
  by Mega-DOS contributors, under the [MIT License](https://github.com/Mega-DOS/Core/blob/main/LICENSE).
- The [reference](public/assets/manual/ovmf/reference.png) and
  [UTM](public/assets/manual/ovmf/utm.png) screens are QMP captures from
  [Core on Q35](https://github.com/Mega-DOS/Core/tree/f9b1cba5dadfb940a2746b9db963f6b3e91937ac)
  by Mega-DOS contributors and OpenAI Codex, under the [MIT License](https://github.com/Mega-DOS/Core/blob/main/LICENSE).
- The [native build screenshot](public/assets/blog/the-program-returned-29/run.png)
  is a QMP capture by OpenAI Codex from
  [Core on Q35](https://github.com/Mega-DOS/Core/tree/2cf7331558bb7003aedf11d48ccb455953cff5d5)
  by Mega-DOS contributors and OpenAI Codex, under the [MIT License](https://github.com/Mega-DOS/Core/blob/main/LICENSE).
- The [COPY screenshot](public/assets/blog/i-broke-copy/copy.png) is a QMP
  capture by OpenAI Codex from [Core on Q35](https://github.com/Mega-DOS/Core/tree/e81f81aaa96cdacd413554c1565f638d987ece0d)
  with [Buildchain's stream compiler, assembler and linker](https://github.com/Mega-DOS/Buildchain/tree/629a3e7497f09ce7750b04c66dd0ea613ddfbdc8)
  by Mega-DOS contributors and OpenAI Codex, under the MIT License.
- The [compiler handoff](public/assets/blog/i-deleted-the-compiler/first.png),
  [signed variant](public/assets/blog/i-deleted-the-compiler/signed.png) and
  [source limit](public/assets/blog/i-deleted-the-compiler/limit.png) are QMP
  captures by OpenAI Codex from [Core on Q35](https://github.com/Mega-DOS/Core/tree/eb324e30039bfddfb7d7194b389435084feb5703)
  with the [Stage 0 tools](https://github.com/Mega-DOS/Buildchain/tree/9ab82c03c4db6270562156b416c1a30329f31939)
  and [native compiler](https://github.com/Mega-DOS/Buildchain/tree/a87cdeaa5b301383b87073e792b1603e64d77258/compiler)
  by Mega-DOS contributors and OpenAI Codex, under the MIT License.
- Self-hosted Latin WOFF2 files from Fontsource 6.0.0 include
  [Space Grotesk](public/assets/fonts/space-grotesk-license.txt) and
  [IBM Plex Mono](public/assets/fonts/ibm-plex-mono-license.txt), both under SIL OFL 1.1.
- OpenAI Codex co-authored the [agent instructions](AGENTS.md) and
  [GitHub issue workflow](docs/agents/issue-tracker.md).
