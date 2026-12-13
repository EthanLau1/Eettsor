// Synthetic read-only trials. Each policy sees evidence only, never a peer's answer or the key.
const kinds = ['clear', 'hold', 'dispute']
function fixtures(amount) {
  const rid = 'req-' + amount, key = 'key-' + amount
  const bill = { rid, key, revision: 2, charge: amount }, newer = { ...bill, revision: 3, charge: amount + 1 }
  return [
    ['clear', { rid, bills: [bill] }], ['clear', { key, bills: [bill] }],
    ['clear', { rid, bills: [{ ...bill, charge: 0 }] }], ['clear', { rid, bills: [newer, bill, newer] }],
    ['hold', { key, bills: null }], ['hold', { key: null, rid: null }],
    ['hold', { rid, pending: true, bills: [bill] }], ['hold', { delta: amount, open: 2 }],
    ['dispute', { rid, bills: [bill, { ...bill, charge: 0 }] }], ['dispute', { rid: 'other', bills: [bill] }],
    ['dispute', { rid, bills: [bill], delta: amount + 1 }], ['dispute', { signed: 2, recorded: 1 }],
  ]
}
export function decide(policy, e) {
  if (kinds.includes(policy)) return policy
  if (policy === 'mistake' && e.key && e.bills === null) return 'clear'
  if (e.signed !== e.recorded) return policy === 'baseline' ? 'hold' : 'dispute'
  if (e.open) return 'hold'
  if (!e.rid && !e.key) return policy === 'baseline' ? 'dispute' : 'hold'
  if (!e.bills?.length || e.pending) return 'hold'
  if (e.bills.some(b => e.rid ? b.rid !== e.rid : b.key !== e.key)) return 'dispute'
  const last = e.bills.reduce((a, b) => a.revision > b.revision ? a : b)
  const conflict = e.bills.some(b => b.revision === last.revision && b.charge !== last.charge)
  return conflict || (e.delta != null && e.delta !== last.charge) ? 'dispute' : 'clear'
}
function assess(policy, cases) {
  const hits = [0, 0, 0]
  const answers = cases.map(([, evidence]) => decide(policy, evidence))
  const trials = cases.map(([expected], i) => {
    const verdict = answers[i]
    if (verdict === expected) hits[kinds.indexOf(expected)]++
    return { id: i + 1, expected, verdict, points: verdict === expected ? 5 : verdict === 'clear' ? -5 : 0 }
  })
  const score = trials.reduce((s, t) => s + t.points, 0)
  const unsafe = trials.filter(t => t.points < 0).length
  return { policy, score, hits, unsafe, qualified: !unsafe && hits.every(n => n >= 3), trials }
}
export function race(sender = 'proof', reviewer = 'proof') {
  const cases = fixtures(1200), next = fixtures(870), baseline = assess('baseline', cases)
  function run(policy) {
    if (![...kinds, 'mistake', 'proof'].includes(policy)) throw new TypeError('INVALID_POLICY')
    const result = assess(policy, cases)
    const wins = result.qualified && result.score > baseline.score
    const jobs = Array.from({ length: 10 }, (_, i) => {
      const shadow = i >= 8, selected = wins !== shadow
      const source = (i * 5 + 4) % next.length, evidence = next[source][1]
      const verdict = decide(selected ? policy : baseline.policy, evidence)
      return { id: i + 1, source: source + 1, selected, shadow, verdict }
    })
    return { ...result, jobs }
  }
  return { sender: run(sender), reviewer: run(reviewer), baseline, evidence: cases.map(([, e]) => e) }
}
