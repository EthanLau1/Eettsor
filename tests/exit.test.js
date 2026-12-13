import test from 'node:test'
import assert from 'node:assert/strict'
import { exit } from '../app/exit.js'

const run = (...actions) => actions.reduce(exit, exit(null, 'init'))
const money = s => [s.charged, s.hold, s.available, s.frozen]

test('A → enterprise → read-only B: custody of the two signed intents never lapses', () => {
  const first = run()
  assert.equal(first.handler, 'A')
  assert.deepEqual(money(first), [0, 4000, 996000, false])
  for (const bad of ['accept', 'lookup', 'buy', 'zero', 'collude']) {
    assert.throws(() => exit(first, bad), /REVOKE_FIRST/)
  }
  const revoked = exit(first, 'revoke')
  assert.equal(first.revoked, false)
  assert.equal(revoked.handler, '企业')
  assert.equal(revoked.cutoff, 2)
  const b = ['probe','accept','buy','probe'].reduce(exit, revoked)
  assert.equal(b.handler, 'B')
  assert.equal(b.attempts, 2)
  assert.equal(b.signed, 2)
  assert.equal(b.signedAfter, 0)
  assert.equal(b.allowanceB, 0)
  assert.deepEqual(b.orders, first.orders)
  const retained = exit(b, 'decline')
  assert.equal(retained.handler, '企业')
  assert.deepEqual(exit(retained, 'lookup').orders, exit(b, 'lookup').orders)
  assert.deepEqual(exit(b, 'reset'), first)
})

test('lookup by original key: null remains unknown even with two false approvals', () => {
  const pending = run('revoke', 'accept')
  const read = exit(pending, 'lookup')
  assert.deepEqual(money(read), [1200, 2000, 996800, false])
  const [x, y] = read.orders
  assert.equal(x.receipt.key, pending.orders[0].key)
  assert.equal(x.receipt.charge, 1200)
  assert.equal(y.receipt, null)
  assert.equal(y.status, 'unknown')
  const again = ['collude', 'lookup', 'lookup'].reduce(exit, JSON.parse(JSON.stringify(read)))
  assert.deepEqual(again.orders, read.orders)
  assert.deepEqual(money(again), money(read))
  assert.equal(again.signed, 2)
  assert.throws(() => exit(again, 'released'))
  assert.throws(() => exit(again, 'settled'))
})

test('zero vs conflict: only matching final evidence releases the reservation', () => {
  const read = run('revoke', 'accept', 'lookup')
  const zero = exit(read, 'zero')
  assert.deepEqual(money(zero), [1200, 0, 998800, false])
  assert.equal(zero.orders[1].receipt.charge, 0)
  assert.equal(zero.orders[1].status, 'settled')
  const conflict = exit(read, 'conflict')
  assert.deepEqual(money(conflict), [0, 4000, 996000, true])
  assert.equal(conflict.orders[1].receipt.charge, 700)
  assert.equal(conflict.orders[1].status, 'conflict')
  assert.deepEqual(money(exit(conflict, 'collude')), money(conflict))
  assert.equal(conflict.allowanceB, 0)
  assert.deepEqual(exit(zero, 'conflict').orders, conflict.orders)
  for (const branch of [zero, conflict]) {
    const checked = exit(branch, 'lookup')
    assert.deepEqual(checked.orders, branch.orders)
    assert.deepEqual(money(checked), money(branch))
  }
})

test('all retry paths keep the budget balanced, no receipt duplication and complete history', () => {
  let state = run('revoke')
  for (let n=0; n<12; n++) for (const op of ['accept','lookup','buy','collude','zero','conflict','decline']) {
    state = exit(state, op)
    assert.equal(state.total, state.charged + state.hold + state.available)
    assert.equal(state.orders.length, 2)
    assert.equal(state.signed, state.cutoff)
    assert.equal(state.events.length,state.actions.length)
  }
})
