// RFC 9116. Mega-DOS contributors and OpenAI Codex.
import type { APIRoute } from 'astro'
import { security } from '../lib/content'

const paths = ['.well-known/security', 'security']
export function getStaticPaths() {
  return paths.map((security) => ({ params: { security } }))
}

export const GET: APIRoute = ({ site }) => {
  const expires = new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10)
  const lines = [
    'Contact: mailto:' + security.email,
    'Expires: ' + expires + 'T00:00:00Z',
    ...paths.map((path) => 'Canonical: ' + new URL('/' + path + '.txt', site).href),
    'Policy: ' + new URL(security.url, site).href,
    'Preferred-Languages: en',
  ]
  return new Response(lines.join('\n') + '\n', {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
