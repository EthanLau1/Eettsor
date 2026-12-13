import { api } from './api.js'
import * as proof from './edge-proof.js'
import { page, script, style } from 'virtual:web'

export function storage(db) {
  const stmt = (sql, ...params) => db.prepare(sql).bind(...params)
  return {
    load: (key) => stmt('SELECT v,data,expires FROM sessions WHERE k=?', key).first(),
    async create(key, data, expires) {
      const [, added] = await db.batch([
        stmt(
          'DELETE FROM sessions WHERE k IN (SELECT k FROM sessions WHERE expires < ? LIMIT 32)',
          Date.now(),
        ),
        stmt('INSERT OR IGNORE INTO sessions(k,v,data,expires) VALUES(?,0,?,?)', key, data, expires),
      ])
      return added.meta.changes === 1
    },
    async cas(key, v, data) {
      const r = await stmt('UPDATE sessions SET v=v+1,data=? WHERE k=? AND v=?', data, key, v).run()
      return r.meta.changes === 1
    },
  }
}

export default {
  async fetch(request, env) {
    const p = new URL(request.url).pathname
    if (p.startsWith('/api/')) return api(request, storage(env.DB), proof)
    if (DECK_HTML && (p === '/deck' || p === '/deck/'))
      return new Response(DECK_HTML, {
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'X-Content-Type-Options': 'nosniff',
          'Referrer-Policy': 'no-referrer',
          'Cache-Control': 'no-cache',
        },
      })
    const entry = new Map([
      ['/', [page, 'text/html']],
      ['/index.html', [page, 'text/html']],
      ['/styles.css', [style, 'text/css']],
      ['/app.js', [script, 'text/javascript']],
    ]).get(p)
    if (!entry) return new Response('Not found', { status: 404 })
    // Allow the hosting platform to apply the response nonce to its own scripts.
    const nonce = crypto.randomUUID().replaceAll('-', '')
    const content =
      entry[1] === 'text/html'
        ? entry[0].replace('<script defer', '<script nonce="' + nonce + '" defer')
        : entry[0]
    return new Response(content, {
      headers: {
        'Content-Type': entry[1] + '; charset=utf-8',
        'Content-Security-Policy':
          "default-src 'self'; script-src 'self' 'nonce-" +
          nonce +
          "'; style-src 'self'; img-src 'self' data:; base-uri 'none'; object-src 'none'",
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
      },
    })
  },
}
