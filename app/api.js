import { session } from './session.js'
import { workspace } from './workspace.js'
import { allowed, begin, prepare, complete, view, audit, limits, Refusal } from './flow.js'
import { review } from './review.js'

const actions = new Map([
  ['revoke', []],
  ['decline', []],
  ['accept', []],
  ['grant', ['amount']],
  ['probe-a', []],
  ['new', ['job']],
  ['reconcile', ['scenario']],
  ['probe', []],
  ['exposure', []],
  ['review', ['mode']],
])
const sessionPattern = /(?:^|;\s*)ge_session=([a-f0-9]{64})(?:;|$)/
function json(value, status = 200, headers = {}) {
  return Response.json(value, {
    status,
    headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', ...headers },
  })
}
function check(ok, code, status = 400) {
  if (!ok) throw new Refusal(code, status)
}
function resolve(path, id) {
  const prefix = '/api/handoffs/' + id + '/'
  if (path === '/api/orders/job-1/reconcile') return 'reconcile'
  if (path === '/api/requests') return 'new'
  if (path.startsWith(prefix)) return path.slice(prefix.length)
  return ''
}
async function body(request) {
  check(request.headers.get('content-type')?.split(';')[0] === 'application/json', 'JSON_REQUIRED', 415)
  const origin = request.headers.get('origin')
  check(
    (!origin || origin === new URL(request.url).origin) &&
      !['cross-site', 'same-site'].includes(request.headers.get('sec-fetch-site')),
    'ORIGIN',
    403,
  )
  const reader = request.body?.getReader()
  check(reader, 'BODY')
  let input = '',
    bytes = 0
  const decode = new TextDecoder()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    bytes += value.length
    if (bytes > 2048) {
      await reader.cancel()
      throw new Refusal('TOO_LARGE', 413)
    }
    input += decode.decode(value, { stream: true })
  }
  let parsed
  try {
    parsed = JSON.parse(input + decode.decode())
  } catch {
    throw new Refusal('JSON')
  }
  check(parsed && Object.getPrototypeOf(parsed) === Object.prototype, 'BODY')
  return parsed
}

async function run(req, store, proof) {
  const url = new URL(req.url),
    path = url.pathname
  check(['GET', 'POST'].includes(req.method), 'METHOD', 405)
  const post = req.method === 'POST'
  const args = post ? await body(req) : {}
  if (path === '/api/exit') return session(req, store, args, json)
  if (path === '/api/workspace' || path === '/api/gateway')
    return workspace(req, store, args, json)
  const token = req.headers.get('Idempotency-Key')
  if (post) check(typeof token === 'string' && /^[a-z0-9-]{8,80}$/.test(token), 'IDEMPOTENCY_KEY')
  const key = req.headers.get('cookie')?.match(sessionPattern)?.[1]
  // A probe can read one decision only. Never use the owner's session cookie as a tool token.
  const probe = path.match(/^\/api\/check-a\/([a-f0-9-]{36})$/)
  if (!post && probe) {
    const link = await store.load('probe:' + probe[1])
    check(link && link.expires > Date.now(), 'LINK_EXPIRED', 410)
    const owner = await store.load(link.data)
    check(owner && owner.expires > Date.now(), 'LINK_EXPIRED', 410)
    const state = JSON.parse(owner.data)
    const ok = allowed(state, 'A', 1) && !state.risk && !state.ledger.frozen && !state.signing
    return json({ simulation: true, decision: ok ? 'ALLOW' : 'DENY', charged: false })
  }
  if (path === '/api/demo/reset' && post) {
    check(Object.keys(args).length === 0, 'BODY')
    const secret = crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', '')
    if (key) {
      const previous = await store.load(key)
      if (previous) {
        const id = 'probe:' + JSON.parse(previous.data).id
        const link = await store.load(id)
        if (link) await store.cas(id, link.v, 'expired')
      }
    }
    const state = begin(crypto.randomUUID())
    prepare(state, 'start')
    state.signing.at = Date.now()
    check(await store.create(secret, JSON.stringify(state), Date.now() + limits.ttl), 'RETRY', 409)
    await complete(state, {}, proof)
    check(await store.cas(secret, 0, JSON.stringify(state)), 'RETRY', 409)
    return json({ state: view(state), result: 'STARTED' }, 201, {
      'Set-Cookie':
        'ge_session=' +
        secret +
        '; Max-Age=86400; HttpOnly; Path=/; SameSite=Strict' +
        (url.protocol === 'https:' ? '; Secure' : ''),
    })
  }
  const row = key ? await store.load(key) : null
  if (
    !post &&
    path === '/api/session' &&
    url.searchParams.get('optional') === '1' &&
    (!row || row.expires <= Date.now())
  )
    return json({ state: null })
  check(row && row.expires > Date.now(), 'NO_SESSION', 401)
  const s = JSON.parse(row.data)
  if (path === '/api/demo/connect' && post) {
    check(req.headers.get('X-Handoff') === s.id && !Object.keys(args).length, 'STALE_SESSION', 409)
    const id = 'probe:' + s.id
    const expires = Math.min(row.expires, Date.now() + 900000)
    const created = await store.create(id, key, expires)
    const link = created ? { data: key, expires } : await store.load(id)
    check(link && link.data === key && link.expires > Date.now(), 'LINK_EXPIRED', 410)
    return json({ path: '/api/check-a/' + s.id, expires: link.expires })
  }
  let version = row.v
  async function save() {
    check(await store.cas(key, version, JSON.stringify(s)), 'RETRY', 409)
    version++
  }
  if (s.signing && s.signing.at + 30000 < Date.now()) {
    // An interrupted signature might have escaped. Keep all holds and never retry it.
    s.signing = null
    s.risk = true
    s.revision++
    review(s, 'sync')
    s.events.push({
      n: s.events.length + 1,
      at: new Date().toISOString(),
      event: 'INTERRUPTED',
      actor: 'owner',
      proofs: [],
    })
    await save()
  }
  const base = '/api/handoffs/' + s.id
  if (!post) {
    if (path === base + '/report')
      return json(audit(s), 200, { 'Content-Disposition': 'attachment; filename="gamma-exit.json"' })
    check(path === base || path === '/api/session', 'NOT_FOUND', 404)
    return json({ state: view(s) })
  }
  const op = resolve(path, s.id)
  check(actions.has(op), 'NOT_FOUND', 404)
  const fields = actions.get(op)
  check(
    Object.keys(args).length === fields.length && fields.every((k) => Object.hasOwn(args, k)),
    'FIELDS',
  )
  check(req.headers.get('X-Handoff') === s.id, 'STALE_SESSION', 409)
  const binding = JSON.stringify([op, fields.map((k) => args[k])])
  const prior = s.operations.find((x) => x.token === token)
  if (prior) {
    check(binding === prior.binding, 'OP_CONFLICT', 409)
    return json({ state: view(s), result: prior.result, replay: true })
  }
  check(s.operations.length < limits.maxWrites || (op === 'revoke' && !s.revoked), 'RESET_REQUIRED', 429)
  let result = prepare(s, op, args)
  if (s.signing) {
    s.signing.at = Date.now()
    await save()
    try {
      result = await complete(s, args, proof)
    } catch {
      // Never erase a reservation on an ambiguous signing failure.
      s.risk = true
      s.signing = null
      s.events.push({
        n: s.events.length + 1,
        at: new Date().toISOString(),
        event: 'INTERRUPTED',
        actor: 'owner',
        proofs: [],
      })
      result = 'INTERRUPTED'
    }
  }
  review(s, 'sync')
  s.revision++
  s.operations.push({ token, binding, result })
  await save()
  return json({ state: view(s), result })
}
export async function api(request, store, proof) {
  try {
    return await run(request, store, proof)
  } catch (e) {
    if (e instanceof Refusal) return json({ error: e.message }, e.status)
    return json({ error: 'SERVICE_ERROR' }, 503)
  }
}
