import { blog, chapters, manual, design, plain, security, webmaster } from '../lib/content'
export async function GET() {
  const { posts } = await blog()
  const docs = await manual()
  const imported = await design()
  return Response.json([
    {
      title: security.title,
      url: security.url,
      section: 'Project',
      text: [security.description, security.email, webmaster, 'security.txt'].join(' '),
    },
    ...posts.map(({ title, url, tags, topic, html, author }) => ({
      title,
      url,
      section: 'Blog',
      tags: tags.length ? tags : undefined,
      topic,
      text: [plain(html), author].join(' '),
    })),
    ...docs.map(({ title, url, html }) => ({
      title,
      url,
      section: 'Documentation',
      text: plain(html),
    })),
    ...(await chapters()).map(({ title, url, description, html }) => ({
      title,
      url,
      section: 'Architecture',
      text: ['Inside Mega-DOS', description, plain(html)].join(' '),
    })),
    ...imported.map(({ title, url, html }) => ({
      title,
      url,
      section: 'Design',
      text: plain(html),
    })),
  ])
}
