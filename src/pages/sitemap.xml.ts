import type { APIRoute } from 'astro'
import { articleImages, blog, bookCover, chapters, manual, design, homeArtwork, iso, security } from '../lib/content'
import { xml } from '../lib/feeds'

export const GET: APIRoute = async ({ site }) => {
  const { posts, archives } = await blog()
  const absolute = (path: string) => xml(new URL(path, site).href)
  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
  ]
  function add(path: string, modified?: Date | string, images: string[] = []) {
    const fields = ['<loc>' + absolute(path) + '</loc>']
    if (modified) fields.push('<lastmod>' + iso(modified) + '</lastmod>')
    for (const image of images)
      fields.push('<image:image><image:loc>' + absolute(image) + '</image:loc></image:image>')
    body.push('<url>' + fields.join('') + '</url>')
  }
  add('/', undefined, [homeArtwork])
  add('/architecture/', undefined, [bookCover])
  add(security.url)
  for (const path of ['/blog/', '/blog/topics/', '/blog/tags/', '/docs/', '/design/', '/feeds/'])
    add(path)
  for (const group of archives) add(group.url)
  for (const doc of [...posts, ...(await manual()), ...(await chapters())])
    add(doc.url, doc.last_modified_at ?? doc.date, [...articleImages(doc).keys()])
  for (const doc of await design()) add(doc.url, doc.modified)
  return new Response(body.join('\n') + '\n</urlset>\n', {
    headers: { 'Content-Type': 'application/xml' },
  })
}
