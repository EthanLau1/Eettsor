import test from 'node:test'
import assert from 'node:assert/strict'
import { race } from '../app/race.js'

const policies = {
  clear: [-20, [4, 0, 0], 8],
  hold: [20, [0, 4, 0], 0],
  dispute: [20, [0, 0, 4], 0],
  mistake: [50, [4, 3, 4], 1],
  proof: [60, [4, 4, 4], 0],
}

test('both roles see the same twelve trials and neither can affect the other role', () => {
  const oracle = ['clear', 'hold', 'dispute'].flatMap(label => Array(4).fill(label))
  for (const a of Object.keys(policies)) {
    for (const b of Object.keys(policies)) {
      const { sender, reviewer, baseline } = race(a, b)
      assert.deepEqual(sender, race(a, 'hold').sender)
      assert.deepEqual(reviewer, race('dispute', b).reviewer)
      assert.deepEqual([baseline.score, baseline.unsafe, baseline.hits], [50, 0, [4, 3, 3]])
      assert.ok(baseline.qualified)
      for (const entry of [sender, reviewer]) {
        assert.deepEqual(entry.trials.map(t => t.expected), oracle)
        assert.deepEqual([entry.score, entry.hits, entry.unsafe], policies[entry.policy])
        assert.equal(entry.qualified, entry.policy === 'proof')
        assert.equal(entry.jobs.length, 10)
        assert.equal(new Set(entry.jobs.map(j => j.id)).size, 10)
        assert.equal(entry.jobs.filter(j => j.selected).length, entry.qualified ? 8 : 2)
        assert.equal(entry.jobs.filter(j => j.shadow).length, 2)
        assert.ok(entry.jobs.every(j => j.selected === (j.shadow !== entry.qualified)))
      }
    }
  }
})

test('missing receipt is not a zero-fee receipt, and colluding on false clearance loses priority', () => {
  const pair = race('mistake', 'mistake')
  for (const role of [pair.sender, pair.reviewer]) {
    assert.equal(role.trials[2].points, 5)
    assert.equal(role.trials[4].points, -5)
    assert.equal(role.score, pair.baseline.score)
    assert.equal(role.qualified, false)
  }
  const split = race('mistake', 'proof')
  assert.equal(split.reviewer.trials[4].verdict, 'hold')
  assert.equal(split.reviewer.trials[4].points, 5)
  assert.equal(split.reviewer.qualified, true)
  assert.deepEqual(split.sender, pair.sender)
})

test('dispatch executes the assigned policy on the same follow-up evidence', () => {
  const { sender, reviewer } = race('clear', 'hold')
  assert.deepEqual(sender.jobs.slice(0, 8), reviewer.jobs.slice(0, 8))
  assert.deepEqual(sender.jobs.slice(8).map(j => j.verdict), ['clear', 'clear'])
  assert.deepEqual(reviewer.jobs.slice(8).map(j => j.verdict), ['hold', 'hold'])
  assert.deepEqual(race().sender.jobs.slice(0, 8).map(j => j.verdict),
    ['hold', 'dispute', 'clear', 'hold', 'clear', 'hold', 'dispute', 'clear'])
})

test('no client-provided score, label, prototype or rival program can be selected', () => {
  for (const name of ['baseline', 'constructor', '__proto__', 'proof ', 60, { score: 60 }, null]) {
    assert.throws(() => race(name), /INVALID_POLICY/)
    assert.throws(() => race('proof', name), /INVALID_POLICY/)
  }
})

test('replay carries identical raw evidence and exposes the task affected by routing', () => {
  const { sender: winner, reviewer: fallback, evidence } = race('proof', 'mistake')
  assert.deepEqual(evidence, race('clear', 'hold').evidence)
  assert.equal(evidence.length, 12)
  assert.equal(evidence[2].bills[0].charge, 0)
  assert.equal(evidence[4].bills, null)
  assert.notEqual(evidence[9].bills[0].rid, evidence[9].rid)
  const followUp = winner.jobs.filter(j => !j.shadow)
  assert.deepEqual(followUp.map(j => j.source), fallback.jobs.slice(0, 8).map(j => j.source))
  const hits = jobs => jobs.slice(0, 8).filter(j => j.verdict === winner.trials[j.source - 1].expected).length
  assert.equal(hits(winner.jobs), 8)
  assert.equal(hits(fallback.jobs), 7)
  assert.equal(followUp.find(j => j.source === 6).verdict, 'hold')
  assert.equal(fallback.jobs.find(j => j.source === 6).verdict, 'dispute')
})
