// All money is integer microUSD. Only the synthetic service supplies receipts.
const account = 'sim-account'
const service = 'SN34/Yugos'

function order(id, rid, owner, limit) {
  return {
    account,
    service,
    id,
    rid,
    owner,
    limit,
    status: 'pending',
    hold: limit,
    charged: 0,
    revision: 0,
    disputedRevision: 0,
    checks: 0,
    lastIssue: null,
  }
}

export function initial() {
  return {
    total: 1000000,
    hold: 2000,
    charged: 0,
    available: 998000,
    frozen: false,
    shortfall: 0,
    balanceMismatch: false,
    orders: [order('job-1', 'sim-1', 'A', 2000)],
  }
}

function update(ledger) {
  let hold = 0
  let charged = 0
  for (const item of ledger.orders) {
    hold += item.hold
    charged += item.charged
  }
  // An upward correction may arrive after the released budget was reused.
  const net = ledger.total - hold - charged
  ledger.hold = hold
  ledger.charged = charged
  ledger.shortfall = Math.max(0, -net)
  ledger.available = Math.max(0, net)
  ledger.frozen = ledger.balanceMismatch || ledger.shortfall > 0
}

function issue(item, code) {
  item.lastIssue = code
  return code
}

function quarantine(ledger, item, revision, code) {
  item.status = 'conflict'
  item.disputedRevision = Math.max(item.disputedRevision, revision)
  item.hold = item.limit - item.charged
  update(ledger)
  return issue(item, code)
}

// Internal simulation boundary. No receipt fields come from the browser.
function apply(ledger, item, receipt, competingAmount) {
  item.checks++
  const { revision, amount } = receipt
  if (
    receipt.account !== item.account ||
    receipt.service !== item.service ||
    receipt.id !== item.id ||
    !item.rid ||
    receipt.rid !== item.rid ||
    receipt.unit !== 'microUSD'
  ) {
    return quarantine(ledger, item, item.revision, 'UNBOUND_RECEIPT')
  }
  if (
    !Number.isSafeInteger(revision) ||
    revision < 1 ||
    !Number.isSafeInteger(amount) ||
    amount < 0 ||
    amount > item.limit
  ) {
    return quarantine(ledger, item, item.revision, 'INVALID_RECEIPT')
  }
  if (revision < Math.max(item.revision, item.disputedRevision)) {
    return issue(item, 'STALE')
  }
  if (competingAmount !== undefined && competingAmount !== amount) {
    return quarantine(ledger, item, revision, 'CONFLICT')
  }
  if (revision === item.disputedRevision) return issue(item, 'CONFLICT')
  if (revision === item.revision) {
    if (amount !== item.charged) return quarantine(ledger, item, revision, 'CONFLICT')
    return 'DUPLICATE'
  }
  item.revision = revision
  item.disputedRevision = 0
  item.status = 'settled'
  item.hold = 0
  // Revisions quote the cumulative charge, not an incremental debit.
  item.charged = amount
  update(ledger)
  return revision > 2 ? 'CORRECTED' : 'SETTLED'
}

export function reconcile(ledger, scenario) {
  const item = ledger.orders.find((row) => row.id === 'job-1')
  if (!item || item.owner !== 'A') throw new Error('UNKNOWN_ORDER')
  const normal = {
    id: 'job-1',
    rid: 'sim-1',
    account,
    service,
    unit: 'microUSD',
    revision: 2,
    amount: 1200,
  }
  switch (scenario) {
    case 'normal':
      return apply(ledger, item, normal)
    case 'duplicate': {
      apply(ledger, item, normal)
      return apply(ledger, item, normal)
    }
    case 'corrected':
      return apply(ledger, item, { ...normal, revision: 3, amount: 1500 })
    case 'conflict': {
      // Two incompatible quotes in one response. Neither is authoritative.
      return apply(ledger, item, normal, 1500)
    }
    case 'missing':
    case 'pending':
      item.checks++
      if (item.status === 'pending' || item.status === 'missing') item.status = scenario
      return issue(item, scenario.toUpperCase())
    case 'mismatch':
      item.checks++
      ledger.balanceMismatch = true
      update(ledger)
      return issue(item, 'MISMATCH')
    default:
      throw new Error('INVALID_SCENARIO')
  }
}

export function openOrder(ledger, id, amount) {
  if (ledger.frozen) throw new Error('FROZEN')
  if (typeof id !== 'string' || !id.trim()) throw new Error('INVALID_ORDER_ID')
  if (ledger.orders.some((row) => row.id === id)) throw new Error('DUPLICATE_ORDER')
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error('INVALID_AMOUNT')
  if (amount > ledger.available) throw new Error('INSUFFICIENT_FUNDS')
  ledger.orders.push(order(id, 'sim-' + (ledger.orders.length + 1), 'B', amount))
  update(ledger)
  return 'RESERVED'
}

export function settleNew(ledger, id, amount) {
  const item = ledger.orders.find((row) => row.id === id && row.owner === 'B')
  if (!item) throw new Error('UNKNOWN_ORDER')
  if (!Number.isSafeInteger(amount) || amount < 0 || amount > item.limit) {
    throw new Error('INVALID_AMOUNT')
  }
  return apply(ledger, item, {
    id,
    rid: 'sim-' + (ledger.orders.indexOf(item) + 1),
    account,
    service,
    unit: 'microUSD',
    revision: 1,
    amount,
  })
}
