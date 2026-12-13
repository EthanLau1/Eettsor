import { initial, reconcile, openOrder, settleNew } from './ledger.js'
import { review } from './review.js'

const options = ['normal', 'duplicate', 'missing', 'conflict', 'corrected', 'pending', 'mismatch']
export const scenes = new Set(options)
export class Refusal extends Error {
  constructor(message, status = 409) {
    super(message)
    this.status = status
  }
}
function requireState(test, reason, status) {
  if (!test) throw new Refusal(reason, status)
}
function log(s, event, actor, ref = null, proofs = []) {
  const { available, hold, charged } = s.ledger
  s.events.push({
    n: s.events.length + 1,
    at: new Date().toISOString(),
    event,
    actor,
    ref,
    epoch: s.epoch,
    available,
    hold,
    charged,
    proofs,
  })
}
export function begin(id) {
  return {
    id,
    epoch: 1,
    revision: 0,
    revoked: false,
    accepted: false,
    declined: false,
    allowance: 0,
    spentByB: 0,
    rejected: 0,
    attempts: 0,
    signedAfter: 0,
    checks: 0,
    replays: 0,
    scores: { sender: 0, reviewer: 0 },
    probe: null,
    ledger: initial(),
    events: [],
    operations: [],
    signing: null,
    risk: false,
  }
}
export const limits = { maxWrites: 128, ttl: 86400000 }
export function view(s) {
  const { operations, signing, ...state } = s
  const prev = s.ledger.orders[0]
  const closed = prev.status === 'settled' && !s.ledger.frozen && !s.risk
  const spendable = s.ledger.frozen || s.risk ? 0 : s.ledger.available
  return {
    ...state,
    busy: Boolean(signing),
    closed,
    spendable,
    capRemaining: Math.min(spendable, Math.max(0, s.allowance - s.spentByB)),
    unassigned: !s.accepted && !closed ? 1 : 0,
    pending: s.ledger.orders.filter((x) => x.status !== 'settled').length,
    network: {
      chain: 'Finney',
      netuid: 34,
      provider: 'Yugos',
      account: 'sim-account',
      block: 9711702,
      hash: '0x3c68372acbf599a3c251e1e5799a1913befacf2e597520bc2307dbd15c2968b8',
      observedAt: '2026-12-13T14:51:24+08:00',
      source: 'historical-registry',
    },
    mode: 'offline-simulation',
    currency: 'microUSD',
    coverage: s.risk ? 'unknown' : 'gateway-only',
  }
}
function reserve(s, action, ref) {
  s.signing = { action, ref, epoch: s.epoch }
}
export function prepare(s, op, args = {}) {
  requireState(!s.signing, 'IN_FLIGHT')
  const item = s.ledger.orders[0]
  switch (op) {
    case 'start':
      requireState(!s.events.length, 'ALREADY_STARTED')
      log(s, 'RESERVED', 'A', item.id)
      reserve(s, 'create', item.id)
      break
    case 'revoke':
      if (s.revoked) return 'ALREADY_REVOKED'
      s.revoked = true
      s.epoch++
      log(s, 'REVOKED', 'owner')
      break
    case 'decline':
    case 'accept':
      requireState(s.revoked, 'REVOKE_FIRST')
      requireState(!s.accepted, 'ALREADY_ACCEPTED')
      s.accepted = op === 'accept'
      s.declined = !s.accepted
      log(s, s.accepted ? 'ACCEPTED' : 'DECLINED', 'B', item.id)
      break
    case 'grant':
      requireState(s.accepted, 'ACCEPT_FIRST')
      requireState(!s.risk && !s.ledger.frozen, 'FROZEN')
      requireState(!s.allowance, 'GRANTED_ALREADY')
      requireState(
        Number.isSafeInteger(args.amount) && args.amount >= 2000 && args.amount <= s.ledger.available,
        'BUDGET',
      )
      s.allowance = args.amount
      log(s, 'GRANTED', 'owner')
      break
    case 'probe-a':
      requireState(s.revoked, 'REVOKE_FIRST')
      ++s.attempts
      // This invokes the same delegation guard as a new B request, with the revoked epoch.
      if (!allowed(s, 'A', 1)) {
        ++s.rejected
        log(s, 'A_DENIED', 'A')
        return 'A_DENIED'
      }
      throw new Refusal('INVARIANT')
    case 'reconcile':
      requireState(s.accepted, 'ACCEPT_FIRST')
      requireState(scenes.has(args.scenario), 'SCENARIO', 400)
      reserve(s, 'lookup', item.id)
      break
    case 'new':
      requireState(allowed(s, 'B', s.epoch), 'GRANT_FIRST', 403)
      requireState(!s.risk && !s.ledger.frozen, 'FROZEN')
      requireState(
        typeof args.job === 'string' && /^job-b-[a-z0-9-]{1,52}$/.test(args.job),
        'JOB_ID',
        400,
      )
      requireState(!s.ledger.orders.some((o) => o.id === args.job), 'DUPLICATE_ORDER')
      // The demo quotes a fixed ceiling before signing. The visitor cannot set a receipt price.
      requireState(view(s).capRemaining >= 2000, 'BUDGET')
      openOrder(s.ledger, args.job, 2000)
      s.spentByB += 2000
      log(s, 'RESERVED', 'B', args.job)
      reserve(s, 'create', args.job)
      break
    case 'probe':
      reserve(s, 'probe', item.id)
      break
    case 'exposure':
      s.risk = true
      log(s, 'KEY_EXPOSED', 'owner')
      break
    case 'review': {
      requireState(
        ['submit', 'verify', 'omit', 'false-clear', 'self'].includes(args.mode),
        'REVIEW_MODE',
        400,
      )
      const result = review(s, args.mode)
      log(s, result, args.mode === 'verify' ? 'reviewer' : 'B', item.id)
      return result
    }
    default:
      throw new Refusal('NOT_FOUND', 404)
  }
  return s.events.at(-1)?.event
}
export function allowed(s, actor, epoch) {
  return (
    epoch === s.epoch &&
    (actor === 'A' ? !s.revoked : actor === 'B' && s.revoked && s.accepted && s.allowance > 0)
  )
}
// Only call after a successful compare-and-set has persisted the reservation.
// No proof or billable request is sent outside this simulation.
export async function complete(s, args, proof) {
  const { action, ref, epoch } = s.signing
  const proofs = []
  async function sign(kind, number) {
    const stamp = await proof.attest(kind, number)
    requireState(stamp.verified === true && /^[0-9a-f]{64}$/.test(stamp.digest), 'VERIFY_FAILED', 503)
    proofs.push(stamp)
  }
  let result
  if (action === 'create') {
    const o = s.ledger.orders.find((x) => x.id === ref)
    requireState(allowed(s, o.owner, epoch), 'AUTH_CHANGED', 403)
    await sign('create', ref)
    o.bodyDigest = proofs[0].body_digest
    o.signedEpoch = epoch
    if (o.owner === 'A') {
      result = 'TIMEOUT'
    } else {
      await sign('receipt', o.rid)
      settleNew(s.ledger, ref, 1200)
      s.spentByB -= 800
      result = 'B_SETTLED'
    }
    log(s, result, o.owner, ref, proofs)
  } else if (action === 'lookup') {
    requireState(s.accepted && s.epoch === epoch, 'AUTH_CHANGED')
    await sign('lookup', ref)
    const order = s.ledger.orders[0],
      before = order.checks
    if (args.scenario !== 'missing') {
      await sign('receipt', order.rid)
      if (args.scenario === 'duplicate') await sign('receipt', order.rid)
      await sign('balance', 'balance')
    }
    result = reconcile(s.ledger, args.scenario)
    s.checks += order.checks - before
    if (result === 'DUPLICATE') ++s.replays
    log(s, result, 'B', ref, proofs)
  } else if (action === 'probe') {
    s.probe = await proof.probe()
    result = 'BOUNDARY'
    log(s, result, 'owner', ref)
  } else throw new Refusal('INVALID_ACTION')
  s.signing = null
  return result
}
export function audit(s) {
  const data = view(s)
  return {
    ...data,
    generatedAt: new Date().toISOString(),
    version: 1,
    originalAuthorization: 'A',
    handler: s.accepted ? 'B' : 'owner',
    providerAccountChanged: false,
    trustedProviderReceipts: false,
    externalLiabilityTransferred: false,
    globallyRevoked: false,
    disclaimer: '合成演练。限本地授权入口。未访问真实账户，未转移外部债务。金额以微美元计。',
  }
}
