// One account window at a time. Never use a running sum to pick a winning receipt.
// 同一对账窗口整体判定，先校验再入账。
export function reconcileWindow(orders, lookup, total) {
  const rows = orders.map(order => ({...order, receipt:lookup(order.key)}))
  const seen = new Set()
  let sum = 0, complete = true, conflict = false
  for (const {receipt:r, key, limit=2000} of rows) {
    if (!r || !r.finalized) { complete = false; continue }
    if (r.key !== key || !r.rid || seen.has(r.rid) ||
        !Number.isSafeInteger(r.charge) || r.charge < 0 || r.charge > limit) conflict = true
    seen.add(r.rid)
    sum += r.charge
  }
  conflict ||= total !== undefined && (sum > total || (complete && sum !== total))
  return rows.map(o => {
    const status = conflict ? 'conflict' : o.receipt?.finalized ? 'settled' : 'unknown'
    return {...o, status, charge:status==='settled'?o.receipt.charge:0, hold:status==='settled'?0:o.limit??2000}
  })
}
