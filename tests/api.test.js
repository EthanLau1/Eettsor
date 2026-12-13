import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { api } from '../app/api.js'
import { localStore } from '../app/local.js'
import * as edge from '../app/edge-proof.js'

function harness(t, path = ':memory:') {
  let store = localStore(path)
  t.after(() => store.close())
  const creates = []
  const proof = {
    ...edge,
    attest(kind, ref) {
      const stamp = edge.attest(kind, ref)
      assert.equal(stamp.verified, true)
      if (kind === 'create') creates.push(ref)
      return stamp
    },
  }
  async function request(route, session, args, key = crypto.randomUUID()) {
    const headers = {}
    if (session) {
      headers.cookie = session.cookie
      headers['X-Handoff'] = session.id
    }
    const options = { headers }
    if (args !== undefined) {
      options.method = 'POST'
      options.body = JSON.stringify(args)
      headers['Content-Type'] = 'application/json'
      headers['Idempotency-Key'] = key
    }
    const response = await api(new Request('https://demo.test/api/' + route, options), store, proof)
    const data = await response.json()
    return { ...data, status: response.status, headers: response.headers }
  }
  async function start() {
    const response = await request('demo/reset', null, {})
    assert.equal(response.status, 201)
    const id = response.state.id
    const session = { id, cookie: response.headers.get('set-cookie').split(';')[0] }
    const base = 'handoffs/' + id
    const post = (op, args = {}, key) => request(base + '/' + op, session, args, key)
    return {
      ...session,
      base,
      post,
      get: () => request(base, session),
      report: () => request(base + '/report', session),
      bill: (scenario) => request('orders/job-1/reconcile', session, { scenario }),
      send: (job, key) => request('requests', session, { job }, key),
      async accept() {
        assert.equal((await post('revoke')).result, 'REVOKED')
        assert.equal((await post('accept')).result, 'ACCEPTED')
      },
    }
  }
  return {
    request,
    start,
    creates,
    reopen() {
      store.close()
      store = localStore(path)
    },
  }
}

test('handoff, permission separation, audit export and SQLite reopen', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'ge-api-'))
  const h = harness(t, join(dir, 'orders.sqlite'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const s = await h.start()
  const initial = (await s.get()).state
  assert.equal(initial.ledger.hold, 2000)
  assert.equal(initial.events.at(-1).event, 'TIMEOUT')
  assert.equal(initial.events.at(-1).proofs[0].verified, true)
  assert.equal((await s.post('accept')).error, 'REVOKE_FIRST')
  assert.equal((await s.post('revoke')).result, 'REVOKED')
  const denied = await s.post('probe-a')
  assert.equal(denied.result, 'A_DENIED')
  assert.equal(denied.state.rejected, 1)
  assert.equal(denied.state.events.at(-1).proofs.length, 0)
  assert.equal((await s.bill('normal')).error, 'ACCEPT_FIRST')
  assert.equal((await s.post('accept')).result, 'ACCEPTED')
  assert.equal((await s.send('job-b-1')).error, 'GRANT_FIRST')
  assert.deepEqual(h.creates, ['job-1'])
  const normal = await s.bill('normal')
  assert.equal(normal.result, 'SETTLED')
  assert.equal(normal.state.ledger.available, 998800)
  assert.equal(normal.state.closed, true)
  assert.equal((await s.post('grant', { amount: 2000 })).result, 'GRANTED')
  const fresh = await s.send('job-b-1')
  assert.equal(fresh.result, 'B_SETTLED')
  assert.equal(fresh.state.capRemaining, 800)
  assert.equal(fresh.state.ledger.charged, 2400)
  assert.equal(fresh.state.ledger.available, 997600)
  h.reopen()
  assert.deepEqual((await s.get()).state, fresh.state)
  const report = await s.report()
  assert.equal(report.status, 200)
  assert.match(report.headers.get('content-disposition'), /attachment/)
  assert.deepEqual(report.events, fresh.state.events)
  assert.deepEqual(report.ledger, fresh.state.ledger)
  assert.equal(report.handler, 'B')
  assert.equal(report.originalAuthorization, 'A')
  assert.equal(report.globallyRevoked, false)
  assert.equal(report.trustedProviderReceipts, false)
  assert.equal(report.externalLiabilityTransferred, false)
  assert.ok(!('operations' in report) && !('signing' in report))
  assert.ok(!JSON.stringify(report).includes(s.cookie.split('=')[1]))
})

test('missing, duplicate, conflict, higher revision and stale replay preserve totals', async (t) => {
  const h = harness(t)
  const s = await h.start()
  await s.accept()
  for (const [scenario, status, hold, charged, available] of [
    ['missing', 'missing', 2000, 0, 998000],
    ['duplicate', 'settled', 0, 1200, 998800],
    ['conflict', 'conflict', 800, 1200, 998000],
    ['normal', 'conflict', 800, 1200, 998000],
    ['corrected', 'settled', 0, 1500, 998500],
    ['normal', 'settled', 0, 1500, 998500],
  ]) {
    const r = await s.bill(scenario)
    assert.equal(r.status, 200)
    const l = r.state.ledger
    assert.equal(l.orders[0].status, status)
    assert.deepEqual([l.hold, l.charged, l.available], [hold, charged, available])
    assert.equal(r.state.closed, status === 'settled')
  }
  assert.deepEqual(h.creates, ['job-1'])
})

test('reject forged role fields, repeated business ids and changed token payload', async (t) => {
  const h = harness(t)
  const s = await h.start()
  await s.accept()
  const forged = await h.request('requests', s, { job: 'job-b-1', actor: 'owner' })
  assert.equal(forged.status, 400)
  assert.equal(forged.error, 'FIELDS')
  assert.equal((await s.post('grant', { amount: 6000, role: 'owner' })).error, 'FIELDS')
  await s.post('grant', { amount: 6000 })
  const key = crypto.randomUUID()
  const first = await s.send('job-b-1', key)
  assert.equal(first.result, 'B_SETTLED')
  const replay = await s.send('job-b-1', key)
  assert.equal(replay.replay, true)
  assert.deepEqual(replay.state, first.state)
  assert.equal((await s.send('job-b-2', key)).error, 'OP_CONFLICT')
  assert.equal((await s.send('job-b-1')).error, 'DUPLICATE_ORDER')
  assert.deepEqual((await s.get()).state, first.state)
  assert.deepEqual(h.creates, ['job-1', 'job-b-1'])
})

test('two simultaneous orders competing for one authorization sign only once', async (t) => {
  const h = harness(t)
  const s = await h.start()
  await s.accept()
  await s.post('grant', { amount: 2000 })
  const results = await Promise.all([s.send('job-b-x'), s.send('job-b-y')])
  assert.equal(results.filter((r) => r.result === 'B_SETTLED').length, 1)
  assert.equal(results.filter((r) => ['IN_FLIGHT', 'RETRY', 'BUDGET'].includes(r.error)).length, 1)
  assert.equal(h.creates.length, 2)
  const { state } = await s.get()
  assert.equal(state.ledger.orders.length, 2)
  assert.equal(state.ledger.orders[1].id, h.creates[1])
  assert.equal(state.capRemaining, 800)
  assert.equal(state.ledger.charged, 1200)
  assert.equal(state.ledger.hold, 2000)
})

test('visitor identity is scoped to cookie and handoff, including report and shared routes', async (t) => {
  const h = harness(t)
  const a = await h.start()
  const b = await h.start()
  assert.notEqual(a.id, b.id)
  const before = (await b.get()).state
  await a.accept()
  assert.equal((await h.request(a.base + '/report', b)).status, 404)
  assert.equal((await h.request(a.base + '/report')).status, 401)
  assert.equal((await h.request(a.base + '/revoke', b, {})).status, 404)
  const mixed = { cookie: b.cookie, id: a.id }
  assert.equal((await h.request('requests', mixed, { job: 'job-b-x' })).error, 'STALE_SESSION')
  assert.equal(
    (await h.request('orders/job-1/reconcile', mixed, { scenario: 'normal' })).error,
    'STALE_SESSION',
  )
  assert.deepEqual((await b.get()).state, before)
  assert.equal((await a.get()).state.ledger.hold, 2000)
})

test('read-only n8n check follows A, never grants owner access, expires on reset', async t => {
  const h = harness(t)
  const a = await h.start()
  const link = await h.request('demo/connect', a, {})
  assert.equal(link.status, 200)
  const check = () => h.request(link.path.slice(5))
  assert.equal((await check()).decision, 'ALLOW')
  assert.equal((await check()).charged, false)
  assert.equal((await h.request('session')).status, 401)
  assert.equal(h.creates.length, 1)
  await a.post('revoke')
  assert.equal((await check()).decision, 'DENY')
  await h.request('demo/reset', a, {})
  assert.equal((await check()).status, 410)
})

test('independent workspace gates tools, holds old orders and delegates follow-up without giving away funds', async t => {
  const store = localStore(':memory:')
  t.after(()=>store.close())
  async function send(path, headers, body) {
    const options = body ? {method:'POST', headers:{...headers,'content-type':'application/json'},body:JSON.stringify(body)} : {headers}
    const res = await api(new Request('https://demo.test/api/'+path,options),store,edge)
    return {...await res.json(), cookie:res.headers.get('set-cookie')?.split(';')[0]}
  }
  const {cookie}=await send('workspace')
  const owner=body=>send('workspace',{cookie},body)
  const a=await owner({action:'create',name:'first',units:10})
  const tool=(order,units)=>send('gateway',{'X-Agent-Key':a.secret},{order,units})
  assert.equal((await tool('one',8)).decision,'ALLOW')
  assert.equal((await tool('one',8)).decision,'REPLAY')
  assert.equal((await tool('two',3)).decision,'DENY_LIMIT')
  assert.equal((await owner()).agents[0].secret,undefined)
  assert.equal((await send('workspace')).agents.length,0)
  assert.equal((await send('workspace',{'X-Agent-Key':a.secret},{action:'revoke',agent:a.agents[0].id})).error,'SESSION_EXPIRED')
  const b=await owner({action:'create',name:'second',units:2})
  const transfer={action:'transfer',order:'one',agent:b.agents[1].id}
  assert.equal((await owner(transfer)).error,'REVOKE_FIRST')
  await owner({action:'revoke',agent:a.agents[0].id})
  assert.equal((await tool('three',1)).decision,'DENY_REVOKED')
  assert.equal((await owner(transfer)).orders[0].handler,transfer.agent)
  assert.equal((await owner({...transfer,action:'released'})).error,'RECEIPT_REQUIRED')
  assert.equal((await owner({...transfer,action:'settled'})).error,'RECEIPT_REQUIRED')
  assert.equal((await owner({...transfer,action:'receipt',charged:3})).error,'INVALID_RECEIPT')
  const {receipt}= (await owner({...transfer,action:'receipt',charged:0})).orders[0]
  assert.equal((await owner({...transfer,action:'receipt',charged:8})).error,'INVALID_RECEIPT')
  assert.equal((await owner({...transfer,action:'settled',receipt:receipt.id})).error,'RECEIPT_REQUIRED')
  const final=await owner({...transfer,action:'released',receipt:receipt.id})
  assert.equal(final.agents[0].left,10)
  assert.equal(final.agents[1].left,2)
  assert.equal((await owner({...transfer,action:'settled'})).error,'NOT_PENDING')
  for (let i=2;i<12;i++) await owner({action:'create',name:'agent'+i,units:10})
  const paid = await send('gateway',{'X-Agent-Key':b.secret},{order:'paid',units:2})
  assert.equal(paid.decision,'ALLOW')
  for (const a of (await owner()).agents) if (!a.revoked) await owner({action:'revoke',agent:a.id})
  const stuck = await owner()
  assert.equal(stuck.agents.length,12)
  assert.ok(stuck.agents.every(a=>a.revoked))
  assert.equal(stuck.orders[0].handler,'owner')
  const claim={agent:'owner',order:'paid',action:'settled'}
  assert.equal((await owner({...claim,receipt:receipt.id})).error,'RECEIPT_REQUIRED')
  const r=(await owner({...claim,action:'receipt',charged:2})).orders[0].receipt
  assert.equal((await owner({...claim,receipt:receipt.id})).error,'RECEIPT_REQUIRED')
  assert.equal((await owner({...claim,receipt:r.id})).orders[0].status,'settled')
  assert.equal((await owner({...claim,receipt:r.id})).error,'NOT_PENDING')
})
