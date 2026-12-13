import test from 'node:test'
import assert from 'node:assert/strict'
import { initial, openOrder, reconcile, settleNew } from '../app/ledger.js'

function balances(l, hold, charged, available, shortfall = 0) {
  assert.deepEqual([l.hold, l.charged, l.available, l.shortfall], [hold, charged, available, shortfall])
  assert.equal(l.total + shortfall, hold + charged + available)
  for (const k of ['hold', 'charged']) {
    assert.equal(
      l[k],
      l.orders.reduce((sum, row) => sum + row[k], 0),
    )
  }
}

test('same revision is booked once, even across reloads', () => {
  const l = initial()
  balances(l, 2000, 0, 998000)
  assert.equal(reconcile(l, 'duplicate'), 'DUPLICATE')
  assert.equal(l.orders[0].checks, 2)
  const copy = JSON.parse(JSON.stringify(l))
  for (const s of ['normal', 'pending', 'missing']) reconcile(copy, s)
  assert.equal(copy.orders[0].status, 'settled')
  balances(copy, 0, 1200, 998800)
})

test('a conflict before or after posting stays open until a higher revision', () => {
  for (const posted of [0, 1200]) {
    const l = initial()
    if (posted) reconcile(l, 'normal')
    for (const s of ['conflict', 'missing', 'pending', 'normal', 'duplicate']) {
      reconcile(l, s)
      balances(l, 2000 - posted, posted, 998000)
      assert.equal(l.orders[0].status, 'conflict')
    }
    assert.equal(reconcile(l, 'corrected'), 'CORRECTED')
    for (const s of ['normal', 'conflict', 'duplicate']) {
      assert.equal(reconcile(l, s), 'STALE')
    }
    assert.equal(l.orders[0].revision, 3)
    assert.equal(l.orders[0].status, 'settled')
    balances(l, 0, 1500, 998500)
  }
})

test('missing and pending preserve exposure; unknown input rejected', () => {
  const l = initial()
  for (const s of ['pending', 'missing']) {
    reconcile(l, s)
    assert.equal(l.orders[0].status, s)
    balances(l, 2000, 0, 998000)
  }
  assert.throws(() => reconcile(l, 'clear'), /INVALID_SCENARIO/)
})

test('simulated receipt is bound to the original order', () => {
  for (const key of ['account', 'service', 'rid']) {
    const l = initial()
    l.orders[0][key] = 'unrelated'
    assert.equal(reconcile(l, 'normal'), 'UNBOUND_RECEIPT')
    balances(l, 2000, 0, 998000)
  }
  const l = initial()
  l.orders[0].id = 'other'
  assert.throws(() => reconcile(l, 'normal'), /UNKNOWN_ORDER/)
})

test('reservation limits and immutable business ids', () => {
  const l = initial()
  for (const amount of [-1, 0, 0.01, '100', Infinity, NaN, 2 ** 53]) {
    assert.throws(() => openOrder(l, 'bad', amount), /INVALID_AMOUNT/)
  }
  openOrder(l, 'job-2', 600000)
  assert.throws(() => openOrder(l, 'job-3', 600000), /INSUFFICIENT_FUNDS/)
  assert.throws(() => openOrder(l, 'job-2', 1), /DUPLICATE_ORDER/)
  assert.throws(() => settleNew(l, 'job-1', 50), /UNKNOWN_ORDER/)
  assert.throws(() => settleNew(l, 'job-2', 600001), /INVALID_AMOUNT/)
  balances(l, 602000, 0, 398000)
  assert.equal(settleNew(l, 'job-2', 200000), 'SETTLED')
  assert.equal(settleNew(l, 'job-2', 200000), 'DUPLICATE')
  balances(l, 2000, 200000, 798000)
  assert.equal(settleNew(l, 'job-2', 300000), 'CONFLICT')
  balances(l, 402000, 200000, 398000)
})

test('account discrepancy is not cleared by any individual receipt', () => {
  const l = initial()
  reconcile(l, 'mismatch')
  reconcile(l, 'corrected')
  assert.throws(() => openOrder(l, 'job-2', 1), /FROZEN/)
  balances(l, 0, 1500, 998500)
})

test('late dispute after full reallocation exposes a shortfall', () => {
  const l = initial()
  reconcile(l, 'normal')
  openOrder(l, 'job-2', 998800)
  reconcile(l, 'conflict')
  balances(l, 999600, 1200, 0, 800)
  assert.throws(() => openOrder(l, 'job-3', 1), /FROZEN/)
  reconcile(l, 'corrected')
  balances(l, 998800, 1500, 0, 300)
  settleNew(l, 'job-2', 998000)
  balances(l, 0, 999500, 500)
  assert.equal(l.frozen, false)
})
