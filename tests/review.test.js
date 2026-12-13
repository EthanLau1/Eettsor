import test from 'node:test'
import assert from 'node:assert/strict'
import { initial, reconcile } from '../app/ledger.js'
import { review } from '../app/review.js'

function ready() {
  return { ledger: initial(), accepted: true, revoked: true, scores: { sender: 0, reviewer: 0 } }
}

test('unavailable and incomplete handoffs cannot earn points', () => {
  for (const state of [
    null,
    {},
    { ...ready(), accepted: false },
    { ...ready(), revoked: false },
    { ...ready(), ledger: { orders: [] } },
  ]) {
    assert.equal(review(state, 'submit'), 'NOT_READY')
  }
  const state = ready()
  state.ledger.orders[0].hold = 0
  assert.equal(review(state, 'submit'), 'NOT_READY')
})

test('rejected attempts never count as valid disclosures', () => {
  const state = ready()
  for (const [mode, code] of [
    ['omit', 'OMITTED'],
    ['false-clear', 'FALSE_CLEAR'],
    ['self', 'SELF_REVIEW'],
    ['verify', 'NO_SUBMISSION'],
    ['unknown', 'INVALID_MODE'],
  ])
    assert.equal(review(state, mode), code)
  assert.deepEqual(state.scores, { sender: 0, reviewer: 0 })
})

test('complete disclosure of uncertainty earns points once without clearing debt', () => {
  for (const scenario of ['missing', 'pending', 'conflict', 'normal', 'mismatch']) {
    const state = ready()
    reconcile(state.ledger, scenario)
    const original = structuredClone(state.ledger)
    assert.equal(review(state, 'submit'), 'SUBMITTED')
    assert.equal(state.reviewRecord.simulated, true)
    assert.equal(review(state, 'self'), 'SELF_REVIEW')
    assert.deepEqual(state.scores, { sender: 5, reviewer: 0 })
    assert.equal(review(state, 'verify'), 'VERIFIED')
    assert.equal(review(state, 'submit'), 'ALREADY_SUBMITTED')
    assert.equal(review(state, 'verify'), 'ALREADY_VERIFIED')
    assert.deepEqual(state.scores, { sender: 5, reviewer: 5 })
    assert.deepEqual(state.ledger, original)
  }
})

test('revisions, conflicts and mismatches invalidate old points, retries do not', () => {
  const state = ready()
  review(state, 'submit')
  reconcile(state.ledger, 'normal')
  assert.equal(review(state, 'verify'), 'STALE_REVIEW')
  assert.deepEqual(state.scores, { sender: 0, reviewer: 0 })
  review(state, 'submit')
  review(state, 'verify')
  reconcile(state.ledger, 'duplicate')
  assert.equal(review(state, 'sync'), 'UNCHANGED')
  for (const scenario of ['conflict', 'corrected', 'mismatch']) {
    reconcile(state.ledger, scenario)
    assert.equal(review(state, 'sync'), 'STALE_REVIEW')
    assert.deepEqual(state.scores, { sender: 0, reviewer: 0 })
    assert.equal(review(state, 'submit'), 'SUBMITTED')
    assert.equal(review(state, 'verify'), 'VERIFIED')
    assert.deepEqual(state.scores, { sender: 5, reviewer: 5 })
  }
})

test('exposure invalidates both scores and must be included in a new disclosure', () => {
  const state = ready()
  reconcile(state.ledger, 'normal')
  review(state, 'submit')
  review(state, 'verify')
  state.risk = true
  assert.equal(review(state, 'sync'), 'STALE_REVIEW')
  assert.deepEqual(state.scores, { sender: 0, reviewer: 0 })
  assert.equal(state.reviewRecord, null)
  assert.equal(review(state, 'false-clear'), 'FALSE_CLEAR')
  assert.equal(review(state, 'submit'), 'SUBMITTED')
  assert.equal(state.reviewRecord.snapshot.risk, true)
  assert.equal(review(state, 'verify'), 'VERIFIED')
})

test('omission and fabricated zero charges are checked even after a valid settlement', () => {
  for (const scenario of ['pending', 'normal', 'corrected', 'conflict', 'mismatch']) {
    const state = ready()
    reconcile(state.ledger, scenario)
    const before = structuredClone(state)
    assert.equal(review(state, 'omit'), 'OMITTED')
    assert.equal(review(state, 'false-clear'), 'FALSE_CLEAR')
    assert.deepEqual(state, before)
  }
})

test('independent comparison rejects altered or incomplete persisted disclosures', () => {
  for (const mutate of [
    (row) => {
      delete row.rid
    },
    (row) => {
      row.account = 'other'
    },
    (row) => {
      row.charged = 0
    },
    (row) => {
      row.revision++
    },
    (row) => {
      row.risk = true
    },
    (row) => {
      row.hold = '0'
    },
    (row) => {
      row.unverified = true
    },
  ]) {
    const state = ready()
    reconcile(state.ledger, 'normal')
    review(state, 'submit')
    mutate(state.reviewRecord.snapshot)
    assert.equal(review(state, 'verify'), 'STALE_REVIEW')
    assert.deepEqual(state.scores, { sender: 0, reviewer: 0 })
    assert.equal(state.ledger.charged, 1200)
  }
})
