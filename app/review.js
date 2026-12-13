// Simulated roles only. These points attest to disclosure, never to settlement.
function snapshot(state) {
  const ledger = state?.ledger
  if (!state?.accepted || !state.revoked || !Array.isArray(ledger?.orders)) return null
  const old = ledger.orders.filter((row) => row?.owner === 'A')
  const item = old[0]
  if (
    old.length !== 1 ||
    item.id !== 'job-1' ||
    !item.account ||
    !item.service ||
    !['pending', 'missing', 'conflict', 'settled'].includes(item.status) ||
    ![item.hold, item.charged, item.revision, item.disputedRevision, item.limit].every(
      (value) => Number.isSafeInteger(value) && value >= 0,
    ) ||
    item.charged + item.hold > item.limit ||
    (item.status === 'settled'
      ? item.hold !== 0 || !item.revision
      : item.hold + item.charged !== item.limit)
  )
    return null

  // Retry counters do not change the financial assertion being reviewed.
  return {
    account: item.account,
    service: item.service,
    owner: item.owner,
    id: item.id,
    rid: item.rid ?? null,
    status: item.status,
    hold: item.hold,
    charged: item.charged,
    limit: item.limit,
    revision: item.revision,
    disputedRevision: item.disputedRevision,
    frozen: ledger.frozen,
    balanceMismatch: ledger.balanceMismatch,
    shortfall: ledger.shortfall,
    risk: Boolean(state.risk),
  }
}

// The simulator can remove a row or assert a zero-cost close. The checker never
// sees which scenario produced the disclosure. It also checks persisted claims.
function disclosure(mode, row) {
  if (mode === 'omit') return []
  if (mode === 'false-clear')
    return [
      {
        ...row,
        status: 'settled',
        hold: 0,
        charged: 0,
        disputedRevision: 0,
        frozen: false,
        balanceMismatch: false,
        shortfall: 0,
        risk: false,
      },
    ]
  return [{ ...row }]
}

function checkDisclosure(rows, expected) {
  if (rows.length !== 1 || !rows[0]) return 'OMITTED'
  const row = rows[0]
  const fields = Object.keys(expected)
  if (fields.some((key) => !Object.hasOwn(row, key))) return 'OMITTED'
  if (Object.keys(row).length !== fields.length || fields.some((key) => row[key] !== expected[key]))
    return 'FALSE_CLEAR'
  return null
}

export function review(state, mode) {
  const scores = state?.scores
  if (!scores || typeof scores !== 'object') return 'NOT_READY'
  const current = snapshot(state)
  const record = state.reviewRecord
  const stale = record && (!current || checkDisclosure([record.snapshot], current) !== null)
  if (stale) {
    state.reviewRecord = null
    scores.sender = 0
    scores.reviewer = 0
  }
  if (mode === 'sync') return stale ? 'STALE_REVIEW' : 'UNCHANGED'
  if (!current) return 'NOT_READY'

  switch (mode) {
    case 'self':
      return 'SELF_REVIEW'
    case 'omit':
    case 'false-clear':
    case 'submit': {
      const rows = disclosure(mode, current)
      const failure = checkDisclosure(rows, current)
      if (failure) return failure
      if (state.reviewRecord) return 'ALREADY_SUBMITTED'
      state.reviewRecord = {
        simulated: true,
        sender: 'sim-sender',
        reviewer: 'sim-reviewer',
        snapshot: rows[0],
        verified: false,
      }
      scores.sender = 5
      scores.reviewer = 0
      return 'SUBMITTED'
    }
    case 'verify':
      if (stale) return 'STALE_REVIEW'
      if (!record) return 'NO_SUBMISSION'
      if (record.sender === record.reviewer) return 'SELF_REVIEW'
      if (record.verified) return 'ALREADY_VERIFIED'
      record.verified = true
      scores.reviewer = 5
      return 'VERIFIED'
    default:
      return 'INVALID_MODE'
  }
}
