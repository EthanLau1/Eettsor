// Lab only. Two private Docker bridges; no keys, payment routes or ports on the host.
import { createServer } from 'node:http'
import { createInterface } from 'node:readline'
import { randomBytes, createHash } from 'node:crypto'
import { base58 } from '@scure/base'
import { getPublicKey, secretFromSeed, sign, verify } from '@scure/sr25519'
import { blake2b } from '@noble/hashes/blake2.js'
import { api } from '../../app/api.js'
import { localStore } from '../../app/local.js'

const path = '/v1/chat/completions'
const service = 'http://vendor:8080'
const digest = (body) => createHash('sha256').update(body).digest('hex')
const key = secretFromSeed(randomBytes(32))
const publicKey = getPublicKey(key)
const addr = Buffer.concat([Buffer.of(42), publicKey])
const prefix = Buffer.from('SS58PRE')
const address = base58.encode(
  Buffer.concat([addr, blake2b(Buffer.concat([prefix, addr])).slice(0, 2)]),
)
const payload = (body, nonce, sender, receiver) =>
  Buffer.from(
    ['btauth/1', 'sr25519', 'POST', path, digest(body), nonce, sender, receiver].join('\n'),
  )
const mode = process.argv[2]
const store = localStore(':memory:')
let owner,
  receiver,
  signer,
  last,
  funded = false
const seen = new Set()
let charged = 0
const fail = (code, error) => Response.json({ error }, { status: code })

async function internal(op, data) {
  const res = await api(
    new Request('http://gateway/api/workspace', {
      method: op,
      headers: { 'content-type': 'application/json', cookie: owner || '' },
      body: JSON.stringify(data),
    }),
    store,
  )
  if (!res.ok) throw Error('admin operation rejected')
  if (!owner) owner = res.headers.get('set-cookie').split(';')[0]
  return res.json()
}

// Control plane uses the test harness's stdin only. No HTTP admin interface.
async function control(c) {
  if (mode === 'provider') {
    if (c.signer && !signer) {
      signer = c.signer
      receiver = c.receiver || address
    }
    return { address, charged, last }
  }
  // One disposable development-chain prepayment. Only the trusted, local
  // controller on stdin can supply a prepared payload, never the workflow.
  if (c.localFunding && !funded && !receiver) {
    const bytes = Buffer.from(c.localFunding, 'hex')
    if (!bytes.length || bytes.length > 256) throw Error('Invalid dev payload')
    funded = true
    return { signature: Buffer.from(sign(key, bytes)).toString('hex') }
  }
  if (c.receiver && !receiver) {
    receiver = c.receiver
    await internal('GET')
    return { address }
  }
  return internal('POST', c)
}

function provider(h, body) {
  const sender = h['x-bittensor-hotkey']
  const nonce = h['x-bittensor-nonce']
  if (
    !signer ||
    sender !== signer ||
    h['x-bittensor-receiver'] !== receiver ||
    h['x-bittensor-version'] !== '1' ||
    !/^\d{19}$/.test(nonce)
  )
    return fail(401, 'IDENTITY')
  const sig = Buffer.from(h['x-bittensor-signature'].slice(2), 'hex')
  if (!verify(payload(body, nonce, sender, receiver), sig, base58.decode(sender).slice(1, 33)))
    return fail(401, 'SIGNATURE')
  if (seen.has(nonce) || Math.abs(Date.now() - Number(BigInt(nonce) / 1000000n)) > 5000)
    return fail(409, 'REPLAY_OR_EXPIRED')
  if (charged >= 1) return fail(402, 'EMPTY_TEST_CREDIT')
  seen.add(nonce)
  // This mock charges one test unit per accepted call. It never contacts Yugos.
  last = { headers: h, body }
  return Response.json({ debited: ++charged })
}

async function gateway(req, body) {
  const input = JSON.parse(body)
  // Fixed price and fixed target: client cannot understate cost or choose a signer/URL.
  if (!input || input.units !== 1 || Object.keys(input).sort().join() !== 'order,units')
    return fail(400, 'FIXED_ORDER_ONLY')
  const res = await api(
    new Request('http://gateway/api/gateway', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'X-Agent-Key': req.headers['x-agent-key'] || '',
      },
      body,
    }),
    store,
  )
  const data = await res.json()
  if (data.decision !== 'ALLOW') return Response.json(data, { status: res.status })
  const task = JSON.stringify({
    model: 'yugos',
    messages: [{ role: 'user', content: 'sandbox ' + input.order }],
  })
  const nonce = String(
    BigInt(Date.now()) * 1000000n + BigInt(randomBytes(3).readUIntBE(0, 3) % 1000000),
  )
  const sig = sign(key, payload(task, nonce, address, receiver))
  // Only the gateway has this random private key. Never return signed headers to the caller.
  const receipt = await fetch(service + path, {
    method: 'POST',
    body: task,
    redirect: 'error',
    signal: AbortSignal.timeout(5000),
    headers: {
      'content-type': 'application/json',
      'X-Bittensor-Version': '1',
      'X-Bittensor-Hotkey': address,
      'X-Bittensor-Receiver': receiver,
      'X-Bittensor-Nonce': nonce,
      'X-Bittensor-Signature': '0x' + Buffer.from(sig).toString('hex'),
    },
  })
  if (!receipt.ok) return fail(502, 'HELD_FOR_REVIEW')
  return Response.json({ decision: 'ALLOW', mockReceipt: (await receipt.json()).debited })
}

// Serialize owner revocations and dispatch so no asynchronous signing runs after a revoke ACK.
let tail = Promise.resolve()
function queue(fn) {
  const result = tail.then(fn)
  tail = result.catch(() => {})
  return result
}
const reply = (data) => console.log(JSON.stringify(data))
createInterface({ input: process.stdin }).on('line', (line) =>
  queue(() => control(JSON.parse(line))).then(reply, () => reply({ error: 'CONTROL' })),
)
createServer(async (req, out) => {
  try {
    if (req.method !== 'POST' || req.url !== (mode === 'provider' ? path : '/api/gateway')) {
      out.writeHead(404).end()
      return
    }
    let body = ''
    for await (const chunk of req) {
      body += chunk
      if (body.length > 2048) throw Error()
    }
    const result = await queue(() =>
      mode === 'provider' ? provider(req.headers, body) : gateway(req, body),
    )
    out.writeHead(result.status, { 'content-type': 'application/json' }).end(await result.text())
  } catch {
    out.writeHead(503).end('{"error":"NO_RETRY"}')
  }
}).listen(8080, '0.0.0.0', () => reply({ address }))
