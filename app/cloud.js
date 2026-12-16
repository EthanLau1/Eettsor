import { api } from './api.js'
import * as proof from './edge-proof.js'
import { assets } from './assets.js'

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
      const r = await stmt('UPDATE sessions SET v=v+1,data=? WHERE k=? AND v=? AND expires>?', data, key, v, Date.now()).run()
      return r.meta.changes === 1
    },
  }
}

const serve = assets(typeof WEB_FILES==='undefined'?{}:WEB_FILES)
export default {
  async fetch(request, env) {
    const p = new URL(request.url).pathname
    if (p.startsWith('/api/')) return api(request, storage(env.DB), proof)
    return serve(request)
  },
}
