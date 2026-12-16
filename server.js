import { createServer } from 'node:http'
import { join } from 'node:path'
import { existsSync, readFileSync } from 'node:fs'
import { brotliDecompressSync } from 'node:zlib'
import { assets, webFiles } from './app/assets.js'
import { api } from './app/api.js'
import { localProof, localStore } from './app/local.js'

const port = Number(process.env.PORT || 4198)
// Keep the database beside the server even when app/local.js is bundled into mvp.mjs.
const bundled = typeof EMBEDDED_WEB !== 'undefined'
const ledger = join(import.meta.dirname, 'gamma-exit.sqlite')
const previous = join(import.meta.dirname, 'mvp.sqlite')
const db = process.env.GE_DB || (!existsSync(ledger) && existsSync(previous) ? previous : ledger)
const store = localStore(db, db===previous)
const proof = process.env.GE_ENGINE === 'sdk' ? localProof() : await import('./app/edge-proof.js')
const serve = assets(bundled
  ? JSON.parse(brotliDecompressSync(Buffer.from(EMBEDDED_WEB,'base64')))
  : Object.fromEntries(webFiles.map(file=>['/'+file,
      readFileSync(new URL('./dist/web/'+file,import.meta.url),file.endsWith('.jpg')?null:'utf8')])))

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
  const limit=target.pathname==='/api/workspace'?49152:5*1024
  if (Number(headers['content-length']) > limit) return tooLarge()
  const chunks = []
  let size = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > limit) return tooLarge()
    chunks.push(chunk)
  }
  if (size && (method === 'GET' || method === 'HEAD')) return new Response('Bad request', { status: 400 })
  const request = new Request(target,{method,headers,body:size?Buffer.concat(chunks):undefined})
  return target.pathname.startsWith('/api/') ? api(request,store,proof) : serve(request)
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
