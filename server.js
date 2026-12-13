import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { api } from './app/api.js'
import { localProof, localStore } from './app/local.js'

const port = Number(process.env.PORT || 4178)
const store = localStore()
const proof = process.env.GE_ENGINE === 'edge' ? await import('./app/edge-proof.js') : localProof()
const assets = new Map([
  ...['/', '/deck', '/deck/', '/audit', '/workspace'].map(p=>[p,['index.html','text/html']]),
  ['/legacy.js',['legacy.js','text/javascript']],
  ['/legacy.css',['legacy.css','text/css']],
  ['/index.html', ['index.html', 'text/html']],
  ['/app.js', ['app.js', 'text/javascript']],
  ['/styles.css', ['styles.css', 'text/css']],
])
const limit = 5 * 1024
const tooLarge = () =>
  new Response('Payload too large', { status: 413, headers: { Connection: 'close' } })

async function route(req) {
  const { method, url, headers } = req
  const boundPort = req.socket.localPort
  const hosts = ['127.0.0.1', 'localhost'].map((name) =>
    boundPort === 80 ? name : name + ':' + boundPort,
  )
  if (!hosts.includes(headers.host)) return new Response('Invalid host', { status: 400 })
  const origin = 'http://' + headers.host
  if (headers.origin && headers.origin !== origin) return new Response('Forbidden', { status: 403 })
  if (!url.startsWith('/') || url.startsWith('//')) return new Response('Invalid URL', { status: 400 })
  const target = new URL(origin + url)
  if (Number(headers['content-length']) > limit) return tooLarge()
  const chunks = []
  let size = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > limit) return tooLarge()
    chunks.push(chunk)
  }
  if (size && (method === 'GET' || method === 'HEAD')) return new Response('Bad request', { status: 400 })
  if (target.pathname.startsWith('/api/')) {
    const request = new Request(target, {
      method,
      headers,
      body: size ? Buffer.concat(chunks) : undefined,
    })
    return api(request, store, proof)
  }
  const asset = assets.get(target.pathname)
  if (!asset) return new Response('Not found', { status: 404 })
  if (method !== 'GET' && method !== 'HEAD') return new Response('Method not allowed', { status: 405 })
  const [file, type] = asset
  const body = await readFile(new URL('./dist/web/' + file, import.meta.url))
  const legacy=['/audit','/workspace'].includes(target.pathname)
  const content=legacy ? body.toString().replace('/app.js','/legacy.js').replace('/styles.css','/legacy.css') : body
  return new Response(content, { headers: { 'Content-Type': type + '; charset=utf-8' } })
}

const server = createServer(async (req, res) => {
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  )
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Cache-Control', 'no-store')
  try {
    const response = await route(req)
    const body = Buffer.from(await response.arrayBuffer())
    for (const [key, value] of response.headers) {
      if (key !== 'set-cookie') res.setHeader(key, value)
    }
    const cookies = response.headers.getSetCookie()
    if (cookies.length) res.setHeader('Set-Cookie', cookies)
    res.writeHead(response.status)
    res.end(req.method === 'HEAD' ? undefined : body)
  } catch (error) {
    console.error('Local request failed:', error.code || error.name)
    if (!res.headersSent) res.writeHead(500)
    res.end('Local request failed')
  }
})
server.requestTimeout = 15_000
server.listen(port, '127.0.0.1', () =>
  console.log('Gamma Exit: http://127.0.0.1:' + server.address().port),
)
function shutdown() {
  server.close(() => store.close())
  proof.close?.()
}
process.once('SIGINT', shutdown)
process.once('SIGTERM', shutdown)
