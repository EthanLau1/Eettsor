import { initial, reconcile, openOrder, settleNew, scenes } from './ledger.js'
import { review } from './review.js'

export { scenes }
export const limits = { maxWrites: 128, ttl: 86400000 }
const ceiling = 2000, charge = 1200

export class Refusal extends Error {
  constructor(message, status = 409) {
    super(message)
    this.status = status
  }
}
function check(ok, reason, status) {
  if (!ok) throw new Refusal(reason, status)
}
function log(s, event, actor, ref = null, proofs = []) {
  const { available, hold, charged } = s.ledger
  s.events.push({
    n: s.events.length + 1, at: new Date().toISOString(), event, actor, ref,
    epoch: s.epoch, available, hold, charged, proofs,
  })
  return event
}

export function begin(id) {
  return {
    id, epoch: 1, revision: 0, revoked: false, accepted: false, declined: false,
    allowance: 0, spentByB: 0, rejected: 0, attempts: 0, signedAfter: 0, checks: 0, replays: 0,
    scores: { sender: 0, reviewer: 0 }, probe: null, ledger: initial(),
    events: [], operations: [], signing: null, risk: false,
  }
}

export function view({ operations, signing, ...s }) {
  const { orders, frozen, available } = s.ledger
  const closed = orders[0].status === 'settled' && !frozen && !s.risk
  const spendable = frozen || s.risk ? 0 : available
  return {
    ...s, busy: Boolean(signing), closed, spendable,
    capRemaining: Math.min(spendable, Math.max(0, s.allowance - s.spentByB)),
    unassigned: Number(!s.accepted && !closed),
    pending: orders.filter(o => o.status !== 'settled').length,
    network: {
      chain: 'Finney', netuid: 34, provider: 'Yugos', account: 'sim-account', block: 9711702,
      hash: '0x3c68372acbf599a3c251e1e5799a1913befacf2e597520bc2307dbd15c2968b8',
      observedAt: '2026-12-13T14:51:24+08:00', source: 'historical-registry',
    },
    mode: 'offline-simulation', currency: 'microUSD', coverage: s.risk ? 'unknown' : 'gateway-only',
  }
}

export function allowed(s, actor, epoch) {
  return epoch === s.epoch &&
    (actor === 'A' ? !s.revoked : actor === 'B' && s.revoked && s.accepted && s.allowance > 0)
}

export function prepare(s, op, { job, amount, scenario, mode } = {}) {
  check(!s.signing, 'IN_FLIGHT')
  const { ledger } = s, id = ledger.orders[0].id
  function reserve(action, ref = id) {
    s.signing = { action, ref, epoch: s.epoch }
    return s.events.at(-1)?.event
  }
  switch (op) {
    case 'start':
      check(!s.events.length, 'ALREADY_STARTED')
      log(s, 'RESERVED', 'A', id)
      return reserve('create')
    case 'revoke':
      if (s.revoked) return 'ALREADY_REVOKED'
      s.revoked = true
      s.epoch++
      return log(s, 'REVOKED', 'owner')
    case 'decline':
    case 'accept':
      check(s.revoked, 'REVOKE_FIRST')
      check(!s.accepted, 'ALREADY_ACCEPTED')
      s.accepted = op === 'accept'
      s.declined = !s.accepted
      return log(s, s.accepted ? 'ACCEPTED' : 'DECLINED', 'B', id)
    case 'grant':
      check(s.accepted, 'ACCEPT_FIRST')
      check(!s.risk && !ledger.frozen, 'FROZEN')
      check(!s.allowance, 'GRANTED_ALREADY')
      check(Number.isSafeInteger(amount) && amount >= ceiling && amount <= ledger.available, 'BUDGET')
      s.allowance = amount
      return log(s, 'GRANTED', 'owner')
    case 'probe-a':
      check(s.revoked, 'REVOKE_FIRST')
      s.attempts++
      check(!allowed(s, 'A', 1), 'INVARIANT')
      s.rejected++
      return log(s, 'A_DENIED', 'A')
    case 'reconcile':
      check(s.accepted, 'ACCEPT_FIRST')
      check(scenes.has(scenario), 'SCENARIO', 400)
      return reserve('lookup')
    case 'new':
      check(allowed(s, 'B', s.epoch), 'GRANT_FIRST', 403)
      check(!s.risk && !ledger.frozen, 'FROZEN')
      check(typeof job === 'string' && /^job-b-[a-z0-9-]{1,52}$/.test(job), 'JOB_ID', 400)
      check(!ledger.orders.some(o => o.id === job), 'DUPLICATE_ORDER')
      check(view(s).capRemaining >= ceiling, 'BUDGET')
      openOrder(ledger, job, ceiling)
      s.spentByB += ceiling
      log(s, 'RESERVED', 'B', job)
      return reserve('create', job)
    case 'probe':
      return reserve('probe')
    case 'exposure':
      s.risk = true
      return log(s, 'KEY_EXPOSED', 'owner')
    case 'review':
      check(['submit', 'verify', 'omit', 'false-clear', 'self'].includes(mode), 'REVIEW_MODE', 400)
      return log(s, review(s, mode), mode === 'verify' ? 'reviewer' : 'B', id)
    default:
      throw new Refusal('NOT_FOUND', 404)
  }
}

// Only sign after compare-and-set persists the reservation. All requests stay offline.
export async function complete(s, args, proof) {
  const { action, ref, epoch } = s.signing
  const proofs = []
  async function sign(kind, number) {
    const stamp = await proof.attest(kind, number)
    check(stamp.verified === true && /^[0-9a-f]{64}$/.test(stamp.digest), 'VERIFY_FAILED', 503)
    proofs.push(stamp)
  }
  let result, actor
  if (action === 'create') {
    const item = s.ledger.orders.find(o => o.id === ref)
    actor = item.owner
    check(allowed(s, actor, epoch), 'AUTH_CHANGED', 403)
    await sign(action, ref)
    item.bodyDigest = proofs[0].body_digest
    item.signedEpoch = epoch
    result = 'TIMEOUT'
    if (actor === 'B') {
      await sign('receipt', item.rid)
      settleNew(s.ledger, ref, charge)
      s.spentByB -= ceiling - charge
      result = 'B_SETTLED'
    }
  } else if (action === 'lookup') {
    actor = 'B'
    check(s.accepted && s.epoch === epoch, 'AUTH_CHANGED')
    await sign(action, ref)
    const order = s.ledger.orders[0], before = order.checks
    if (args.scenario !== 'missing') {
      await sign('receipt', order.rid)
      if (args.scenario === 'duplicate') await sign('receipt', order.rid)
      await sign('balance', 'balance')
    }
    result = reconcile(s.ledger, args.scenario)
    s.checks += order.checks - before
    if (result === 'DUPLICATE') s.replays++
  } else if (action === 'probe') {
    actor = 'owner'
    s.probe = await proof.probe()
    result = 'BOUNDARY'
  } else throw new Refusal('INVALID_ACTION')
  s.signing = null
  return log(s, result, actor, ref, proofs)
}

export function audit(s) {
  return {
    ...view(s), generatedAt: new Date().toISOString(), version: 1,
    originalAuthorization: 'A', handler: s.accepted ? 'B' : 'owner',
    providerAccountChanged: false, trustedProviderReceipts: false,
    externalLiabilityTransferred: false, globallyRevoked: false,
    disclaimer: '合成演练。限本地授权入口。未访问真实账户，未转移外部债务。金额以微美元计。',
  }
}
