// Offline fixture: amounts are integer microUSD, only this module produces receipts.
const account = 'sim-account', service = 'SN34/Yugos'
const valid = (value, limit) => Number.isSafeInteger(value) && value >= 0 && value <= limit

function order(id, seq, owner, limit) {
  return {
    account, service, id, rid: 'sim-' + seq, owner, limit,
    status: 'pending', hold: limit, charged: 0, revision: 0,
    disputedRevision: 0, checks: 0, lastIssue: null,
  }
}

export function initial() {
  const ledger = { total: 1000000, balanceMismatch: false, orders: [order('job-1', 1, 'A', 2000)] }
  update(ledger)
  return ledger
}

function update(ledger) {
  ledger.hold = ledger.charged = 0
  for (const row of ledger.orders) {
    ledger.hold += row.hold
    ledger.charged += row.charged
  }
  // A correction may arrive after released funds were reused.
  const net = ledger.total - ledger.hold - ledger.charged
  ledger.shortfall = Math.max(0, -net)
  ledger.available = Math.max(0, net)
  ledger.frozen = ledger.balanceMismatch || ledger.shortfall > 0
}

function apply(ledger, item, seq, revision, amount, competing = amount) {
  item.checks++
  const issue = code => (item.lastIssue = code)
  function quarantine(code, disputed = item.revision) {
    item.status = 'conflict'
    item.disputedRevision = Math.max(item.disputedRevision, disputed)
    item.hold = item.limit - item.charged
    update(ledger)
    return issue(code)
  }
  if (item.account !== account || item.service !== service || item.rid !== 'sim-' + seq)
    return quarantine('UNBOUND_RECEIPT')
  if (!valid(amount, item.limit)) return quarantine('INVALID_RECEIPT')
  if (revision < Math.max(item.revision, item.disputedRevision)) return issue('STALE')
  if (competing !== amount) return quarantine('CONFLICT', revision)
  if (revision === item.disputedRevision) return issue('CONFLICT')
  if (revision === item.revision && amount !== item.charged) return quarantine('CONFLICT', revision)
  if (revision === item.revision) return 'DUPLICATE'
  // Higher revisions replace the cumulative charge.
  Object.assign(item, { revision, disputedRevision: 0, status: 'settled', hold: 0, charged: amount })
  update(ledger)
  return revision > 2 ? 'CORRECTED' : 'SETTLED'
}

export const scenes = new Set(['normal', 'duplicate', 'missing', 'conflict', 'corrected', 'pending', 'mismatch'])

export function reconcile(ledger, scenario) {
  const item = ledger.orders.find(row => row.id === 'job-1')
  if (item?.owner !== 'A') throw new Error('UNKNOWN_ORDER')
  if (!scenes.has(scenario)) throw new Error('INVALID_SCENARIO')
  if (['missing', 'pending', 'mismatch'].includes(scenario)) {
    item.checks++
    if (scenario === 'mismatch') {
      ledger.balanceMismatch = true
      update(ledger)
    } else if (['pending', 'missing'].includes(item.status)) item.status = scenario
    item.lastIssue = scenario.toUpperCase()
    return item.lastIssue
  }
  if (scenario === 'corrected') return apply(ledger, item, 1, 3, 1500)
  if (scenario === 'duplicate') apply(ledger, item, 1, 2, 1200)
  return apply(ledger, item, 1, 2, 1200, scenario === 'conflict' ? 1500 : 1200)
}

export function openOrder(ledger, id, amount) {
  if (ledger.frozen) throw new Error('FROZEN')
  if (typeof id !== 'string' || !id.trim()) throw new Error('INVALID_ORDER_ID')
  if (ledger.orders.some(row => row.id === id)) throw new Error('DUPLICATE_ORDER')
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error('INVALID_AMOUNT')
  if (amount > ledger.available) throw new Error('INSUFFICIENT_FUNDS')
  ledger.orders.push(order(id, ledger.orders.length + 1, 'B', amount))
  update(ledger)
  return 'RESERVED'
}

export function settleNew(ledger, id, amount) {
  const index = ledger.orders.findIndex(row => row.id === id && row.owner === 'B')
  if (index < 0) throw new Error('UNKNOWN_ORDER')
  const item = ledger.orders[index]
  if (!valid(amount, item.limit)) throw new Error('INVALID_AMOUNT')
  return apply(ledger, item, index + 1, 1, amount)
}
