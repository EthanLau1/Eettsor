// Offline demonstration only. The two identities are deliberately public,
// deterministic fixtures. Never assign them funds or service permissions.
import { base58 } from '@scure/base'
import { getPublicKey, secretFromSeed, sign, verify } from '@scure/sr25519'
import { sha256 } from '@noble/hashes/sha2.js'
import { blake2b } from '@noble/hashes/blake2.js'
import { bytesToHex, concatBytes, hexToBytes, utf8ToBytes } from '@noble/hashes/utils.js'

const hash = (bytes) => bytesToHex(sha256(bytes))
const fixture = (role) => secretFromSeed(sha256(utf8ToBytes('Gamma Exit offline fixture/' + role)))

function ss58(publicKey) {
  const address = concatBytes(Uint8Array.of(42), publicKey)
  const checksum = blake2b(concatBytes(utf8ToBytes('SS58PRE'), address)).slice(0, 2)
  return base58.encode(concatBytes(address, checksum))
}

const account = fixture('account')
const publicKey = getPublicKey(account)
const sender = ss58(publicKey)
const receiver = ss58(getPublicKey(fixture('receiver')))
const chat = utf8ToBytes('{"model":"yugos","messages":[{"role":"user","content":"offline"}]}')
const empty = new Uint8Array()

// JS numbers cannot represent epoch nanoseconds exactly. Add a randomized
// fractional millisecond and avoid collisions within one simulator instance.
let last = 0n
function nextNonce() {
  const random = crypto.getRandomValues(new Uint32Array(1))[0]
  const candidate = BigInt(Date.now()) * 1000000n + BigInt(random % 1000000)
  last = candidate > last ? candidate : last + 1n
  return last
}

function request(action, ref) {
  if (typeof ref !== 'string' || !/^[a-z0-9-]{1,128}$/.test(ref)) throw new Error('INVALID_REF')
  const keyed = { 'idempotency-key': ref }
  switch (action) {
    case 'create':
      return ['POST', '/v1/chat/completions', chat, keyed]
    case 'lookup':
      return ['GET', '/v1/receipts/lookup?protocol=chat_completions', empty, keyed]
    case 'receipt':
      return ['GET', '/v1/requests/' + ref + '/receipt', empty, {}]
    case 'balance':
      return ['GET', '/v1/gamma/balance', empty, {}]
    default:
      throw new Error('INVALID_OPERATION')
  }
}

function payload(method, path, body, nonce) {
  return utf8ToBytes(
    ['btauth/1', 'sr25519', method, path, hash(body), String(nonce), sender, receiver].join('\n'),
  )
}

// Keep raw wire data entirely inside this module.
function signedRequest(action, ref, nonce = nextNonce(), key = account) {
  const [method, path, body, extra] = request(action, ref)
  const bytes = payload(method, path, body, nonce)
  const headers = {
    ...extra,
    'X-Bittensor-Version': '1',
    'X-Bittensor-Hotkey': sender,
    'X-Bittensor-Receiver': receiver,
    'X-Bittensor-Nonce': String(nonce),
    'X-Bittensor-Signature': '0x' + bytesToHex(sign(key, bytes)),
  }
  return { method, path, body, headers, digest: hash(bytes) }
}

// This models first delivery to a fixed receiver, not a shared replay cache.
function firstDelivery({ method, path, body, headers }, now) {
  const nonce = BigInt(headers['X-Bittensor-Nonce'])
  if (
    headers['X-Bittensor-Version'] !== '1' ||
    headers['X-Bittensor-Hotkey'] !== sender ||
    headers['X-Bittensor-Receiver'] !== receiver ||
    now - nonce > 10000000000n ||
    nonce - now > 2000000000n
  )
    return false
  const signature = hexToBytes(headers['X-Bittensor-Signature'].slice(2))
  return verify(payload(method, path, body, nonce), signature, publicKey)
}

export function attest(action, ref) {
  const wire = signedRequest(action, ref)
  if (!firstDelivery(wire, BigInt(Date.now()) * 1000000n)) throw new Error('INVALID_PROOF')
  return {
    engine: 'JS / btauth/1 / sr25519',
    verified: true,
    method: wire.method,
    path: wire.path,
    digest: wire.digest,
    body_digest: hash(wire.body),
    bound_key: wire.headers['idempotency-key'] ? 'local' : 'none',
  }
}

export function probe() {
  const t = nextNonce()
  const second = 1000000000n
  // Simulated local delegation ends at t + 0.5 seconds.
  const late = signedRequest('create', 'job-1', t)
  const copy = signedRequest('create', 'job-1', t + 2n * second, fixture('account'))
  const changed = signedRequest('create', 'job-1', t + 3n * second)
  changed.headers['idempotency-key'] = 'job-2'
  return {
    late_valid: firstDelivery(late, t + second),
    copy_valid: firstDelivery(copy, t + 2n * second + 1n),
    header_not_signed: firstDelivery(changed, t + 3n * second + 1n),
  }
}
