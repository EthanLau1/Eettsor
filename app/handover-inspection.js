// Pure projection. No gateway, ledger mutations, timers or wall clock.
// 只读投影。检查时刻由调用方提供，不触发签发、查单或记账。
import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js'
import { describe } from './handover-text.js'
import { serviceFor } from './services.js'

function requireInput(ok, code='INVALID_INPUT') {
  if (!ok) throw new Error(code)
}
const record = x => x !== null && typeof x === 'object' && !Array.isArray(x)
const validId = x => typeof x === 'string' && /^[a-zA-Z0-9_.:-]{1,160}$/.test(x)
const natural = x => Number.isSafeInteger(x) && x >= 0
const digest = value => bytesToHex(sha256(utf8ToBytes(JSON.stringify(value))))
const alias = x => x == null ? null : digest(['actor',x]).slice(0,16)
export const actorReference = alias
const iso = milliseconds => new Date(milliseconds).toISOString()
const compare = (a,b) => a < b ? -1 : a > b ? 1 : 0
function instant(s) {
  requireInput(typeof s === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(s),'UTC_REQUIRED')
  const time=Date.parse(s)
  requireInput(Number.isFinite(time) && iso(time).slice(0,19)===s.slice(0,19),'UTC_REQUIRED')
  return time
}

// Reject private payloads even inside objects that are not projected.
const sensitive = /secret|token|privatekey|apikey|agentkey|toolkey|walletkey|mnemonic|seedphrase|session|cookie|prompt|requestbody|rawbody|idempotency|password|^seed$|^authorization$|^issued$|^email$|^phone$/
function validateTree(value,depth=0) {
  requireInput(depth<40)
  if (!value || typeof value!=='object') return
  for (const [key,child] of Object.entries(value)) {
    requireInput(!sensitive.test(key.toLowerCase().replace(/[^a-z]/g,'')), 'SENSITIVE_INPUT')
    validateTree(child,depth+1)
  }
}

const priorities=[
  ['stop_external',['residual']],
  ['isolate',['identity_mismatch','disputed','authority_conflict','acceptance_conflict','remote_conflict']],
  ['identify',['legacy']],
  ['reassign',['unassigned','declined','handler_inactive']],
  ['confirm_acceptance',['acceptance_unknown']],
  ['check_authority',['denied','expired','lookup_unknown']],
  ['inspect_original',['no_match','timeout','missing_amount','pending','billing_unknown']],
  ['review',[]]
]

function entry(identity,origin,handler) {
  return {
    ref:digest(identity), netuid:identity[3], origin:alias(origin),handler:alias(handler),
    owner:null, requester:null, signer:null, evidence:[], lastObserved:null,
    assignment:handler?'assigned':'unassigned',acceptance:'unknown',lookup:'unknown',
    billing:'unknown',remote:'unknown',amount:null,unit:null,reasons:[]
  }
}

function finish(item) {
  const reasons = new Set(item.reasons)
  if (!item.origin) reasons.add('missing_origin')
  if (!item.lastObserved) reasons.add('undated')
  if (item.assignment==='unassigned') reasons.add('unassigned')
  else if (item.acceptance!=='accepted') reasons.add(item.acceptance==='declined'?'declined':'acceptance_unknown')
  if (item.lookup!=='observed') reasons.add(item.lookup==='unknown'?'lookup_unknown':item.lookup)
  if (item.remote!=='observed_revoked') reasons.add(item.remote==='residual'?'residual':'remote_unknown')
  if (['pending','disputed','unknown'].includes(item.billing)) reasons.add(item.billing==='unknown'?'billing_unknown':item.billing)
  item.reasons=[...reasons].sort()
  item.next=priorities.find(([,codes])=>!codes.length || codes.some(code=>reasons.has(code)))[0]
  item.gaps=item.reasons.filter(code=>!['simulated','declined','denied','expired'].includes(code))
  item.coverage=item.gaps.length?'partial':'provided_records_only'
  return item
}

function workspace(snapshot,now) {
  requireInput(Array.isArray(snapshot.orders) && Array.isArray(snapshot.agents) &&
    !('version' in snapshot || 'cases' in snapshot || 'observations' in snapshot))
  const actors=new Map()
  for (const a of snapshot.agents) {
    requireInput(record(a) && validId(a.id) && !actors.has(a.id) && a.id!=='owner')
    requireInput(a.until==null || natural(a.until))
    requireInput(a.scope==null || natural(a.scope))
    for (const k of ['revoked','paused']) requireInput(a[k]==null || typeof a[k]==='boolean')
    actors.set(a.id,a)
  }
  return snapshot.orders.map(o=>{
    requireInput(record(o) && validId(o.order) && validId(o.origin) && (o.handler==null || validId(o.handler)))
    requireInput(['pending','conflict','settled','released'].includes(o.status) && natural(o.units))
    requireInput(o.at==null || natural(o.at))
    requireInput(o.netuid==null || natural(o.netuid))
    for (const k of ['provider','serviceHotkey']) requireInput(o[k]==null || validId(o[k]))
    const key=['workspace-v16',null,null,o.netuid??null,o.serviceHotkey??null,null,o.order,o.provider??null]
    const item=entry(key,o.origin,o.handler)
    item.reasons.push('simulated','no_provider_evidence')
    if (o.netuid==null) item.reasons.push('legacy')
    else if (!o.serviceHotkey || !o.provider || !serviceFor(o)) item.reasons.push('identity_mismatch')
    const history=o.history??[]
    requireInput(Array.isArray(history) && history.every(h=>record(h)&&natural(h.at)&&validId(h.handler)))
    const times=[o.at,...history.map(h=>h.at)].filter(natural)
    const a=actors.get(o.handler)
    const future=times.some(time=>time>now)
    // A snapshot cannot reconstruct prior balances or permissions.
    if (future) {
      item.reasons.push('future')
      item.handler=null
      item.assignment='unassigned'
    } else {
      item.lastObserved=times.length?iso(times.reduce((a,b)=>Math.max(a,b))):null
      if (o.handler && o.handler!=='owner' && !a) item.reasons.push('missing_actor')
      if (a && (a.revoked || a.paused || (a.until!=null && a.until<=now) || (a.scope!=null && a.scope!==o.netuid))) {
        item.reasons.push('handler_inactive')
      }
      item.billing=o.status==='conflict'?'disputed':o.status==='pending'?'pending':'unknown'
      item.simulation={status:o.status,credits:o.units}
      item.evidence=[{source:'workspace-v16',at:item.lastObserved,result:o.status}]
    }
    const fingerprint=digest([key,o.origin,o.handler,o.status,o.units,o.at,o.charged,o.revision,
      o.receipt?.id,o.receipt?.charged,history.map(h=>[h.at,h.handler]),a?.id,a?.role,a?.scope,a?.until,a?.revoked,a?.paused])
    return {key,order:o.order,item,fingerprint}
  })
}

const results=['accepted','declined','observed','denied','revoked','observed_revoked','residual',
  'no_match','timeout','pending','final','disputed']
function observation(e) {
  requireInput(record(e) && validId(e.source) && results.includes(e.result))
  const time=instant(e.at)
  for (const k of ['actor','requester','signer','evidence']) requireInput(e[k]==null || validId(e[k]))
  if (['accepted','declined','observed','denied','revoked'].includes(e.result)) requireInput(validId(e.actor))
  if (['observed','denied','revoked'].includes(e.result)) requireInput(e.action==='lookup')
  const until=e.until==null?null:iso(instant(e.until))
  requireInput(e.scope==null || natural(e.scope))
  if (e.amount!=null) requireInput(typeof e.amount==='string' && /^(0|[1-9][0-9]{0,95})$/.test(e.amount))
  if (e.unit!=null) requireInput(typeof e.unit==='string' && /^[a-zA-Z][a-zA-Z0-9_-]{0,30}$/.test(e.unit))
  for (const k of ['revision','grant']) requireInput(e[k]==null || natural(e[k]))
  return {time,source:e.source,result:e.result,actor:e.actor,grant:e.grant,until,scope:e.scope,
    requester:e.requester,signer:e.signer,revision:e.revision,amount:e.amount??null,unit:e.unit,evidence:e.evidence}
}

function latest(events,item,conflict) {
  if (!events.length) return null
  const time=events.reduce((max,e)=>Math.max(max,e.time),-Infinity)
  const last=events.filter(e=>e.time===time)
  if (new Set(last.map(e=>e.result)).size>1) {
    item.reasons.push(conflict)
    return null
  }
  return last[0]
}

function authority(item,events,handler,now) {
  const actorEvents=events.filter(e=>handler && e.actor===handler)
  item.acceptance=latest(actorEvents.filter(e=>['accepted','declined'].includes(e.result)),
    item,'acceptance_conflict')?.result??'unknown'
  const remote=events.filter(e=>['observed_revoked','residual'].includes(e.result))
  item.remote=latest(remote,item,'remote_conflict')?.result??'unknown'
  const lookups=actorEvents.filter(e=>['observed','denied','revoked'].includes(e.result))
  if (!lookups.length) return
  if (lookups.some(e=>e.grant==null) || new Set(lookups.map(e=>e.source)).size>1) {
    item.reasons.push('authority_conflict')
    return
  }
  const grant=lookups.reduce((max,e)=>Math.max(max,e.grant),0)
  const current=lookups.filter(e=>e.grant===grant)
  const last=current.findLast(e=>e.result!=='observed')??current.at(-1)
  const previousDenial=lookups.some(e=>e.grant<grant && e.result!=='observed' && e.time>=last.time)
  if (previousDenial || new Set(current.map(e=>e.until).filter(Boolean)).size>1) {
    item.reasons.push('authority_conflict')
    return
  }
  const until=current.find(e=>e.until)?.until
  if (current.some(e=>e.time===last.time && e.result===last.result &&
      (e.signer!==last.signer || e.requester!==last.requester))) {
    item.reasons.push('authority_conflict')
    return
  }
  item.lookup=until && instant(until)<=now?'expired':current.some(e=>e.result!=='observed')?'denied':'observed'
  item.requester=alias(last.requester)
  item.signer=alias(last.signer)
  item.lookupAt=iso(last.time)
  item.until=until??null
}

function billing(item,events) {
  for (const e of events) if (['no_match','timeout'].includes(e.result)) item.reasons.push(e.result)
  const bills=events.filter(e=>['pending','final','disputed'].includes(e.result))
  if (!bills.length) return
  if (bills.some(e=>e.revision==null) || new Set(bills.map(e=>e.source)).size>1 ||
      new Set(bills.map(e=>e.unit).filter(Boolean)).size>1) {
    item.billing='disputed'
    return
  }
  const max=bills.reduce((n,e)=>Math.max(n,e.revision),0)
  const newest=bills.filter(e=>e.revision===max)
  const bill=newest.at(-1)
  item.revision=max
  if (newest.some(e=>e.result!==bill.result || e.amount!==bill.amount || e.unit!==bill.unit)) item.billing='disputed'
  else if (bill.result!=='final') item.billing=bill.result
  else if (bill.amount==null || !bill.unit) item.reasons.push('missing_amount')
  else {
    item.amount=bill.amount
    item.unit=bill.unit
    item.billing=bill.amount==='0'?'reported_zero':'reported_charge'
  }
}

function history(snapshot,now) {
  requireInput(snapshot.version==='history-v1' && Array.isArray(snapshot.cases) &&
    !('orders' in snapshot || 'agents' in snapshot))
  return snapshot.cases.map(c=>{
    requireInput(record(c) && [c.caseId,c.network,c.payer,c.publisher,c.protocol].every(validId) &&
      natural(c.netuid) && typeof c.orderDigest==='string' && /^[a-f0-9]{64}$/.test(c.orderDigest))
    for (const k of ['origin','handler']) requireInput(c[k]==null || validId(c[k]))
    requireInput(Array.isArray(c.observations) && c.observations.length)
    const key=['history-v1',c.network,c.payer,c.netuid,c.publisher,c.protocol,c.orderDigest]
    const item=entry(key,c.origin,c.handler)
    item.owner=alias(c.payer)
    const unique=new Map()
    const fingerprints=new Set()
    for (const raw of c.observations) {
      const event=observation(raw)
      // Nested evidence inherits its case only if it does not contradict the binding.
      const mismatch=['caseId','network','payer','netuid','publisher','protocol','orderDigest']
        .some(field=>Object.hasOwn(raw,field) && raw[field]!==c[field]) ||
        (event.scope!=null && event.scope!==c.netuid) ||
        (event.result==='observed_revoked' && event.actor!=null && event.actor!==c.origin)
      fingerprints.add(digest([event,mismatch]))
      if (event.time>now) {
        item.reasons.push('future')
        continue
      }
      if (mismatch) {
        item.reasons.push('identity_mismatch')
        continue
      }
      unique.set(JSON.stringify(event),event)
    }
    const events=[...unique.entries()].sort(([ka,a],[kb,b])=>a.time-b.time || compare(ka,kb)).map(([,e])=>e)
    item.evidence=events.map(e=>({
      source:alias(e.source),ref:alias(e.evidence),at:iso(e.time),result:e.result,
      actor:alias(e.actor),grant:e.grant??null,revision:e.revision??null,
      requester:alias(e.requester),signer:alias(e.signer),until:e.until,scope:e.scope??null
    }))
    item.lastObserved=item.evidence.at(-1)?.at??null
    authority(item,events,c.handler,now)
    // A stop recorded for the origin cannot clear another actor's residual access.
    if (events.some(e=>e.result==='residual' && e.actor!=null && e.actor!==c.origin)) {
      item.remote='residual'
    }
    billing(item,events)
    const fingerprint=digest([key,c.caseId,c.origin,c.handler,[...fingerprints].sort()])
    return {key,order:c.caseId,item,fingerprint}
  })
}

function byIdentity(a,b) {
  for (const [i,x] of a.key.entries()) {
    const y=b.key[i]
    if (x!==y) return x==null?-1:y==null?1:compare(x,y)
  }
  return 0
}

function summarise(items) {
  const totals=new Map()
  for (const {amount,unit} of items) {
    if (amount!=null) totals.set(unit,(totals.get(unit)??0n)+BigInt(amount))
  }
  return {
    total:items.length,
    awaitingAcceptance:items.filter(i=>i.assignment==='assigned' && i.acceptance==='unknown').length,
    unclearAccess:items.filter(i=>i.lookup!=='observed').length,
    disputed:items.filter(i=>i.billing==='disputed').length,
    uncovered:items.filter(i=>i.coverage==='partial').length,
    amounts:Object.fromEntries([...totals].map(([unit,sum])=>[unit,sum.toString()]))
  }
}

export function inspectHandover({source,snapshot,at,order,netuid,serviceHotkey}) {
  requireInput(record(snapshot) && ['workspace-v16','history-v1'].includes(source))
  requireInput(order===undefined || validId(order))
  requireInput(netuid===undefined || natural(netuid))
  requireInput(serviceHotkey===undefined || validId(serviceHotkey))
  const now=instant(at)
  if (snapshot.simulation===true && snapshot.branch && Array.isArray(snapshot.actions))
    throw new Error('USE tests/verify-export.mjs')
  if (snapshot.version===1 && snapshot.originalAuthorization==='A' && snapshot.trustedProviderReceipts===false)
    throw new Error('USE /audit')
  validateTree(snapshot)
  const rows=(source==='workspace-v16'?workspace:history)(snapshot,now).sort(byIdentity)
  const refs=new Set()
  for (const {item} of rows) {
    requireInput(!refs.has(item.ref),'AMBIGUOUS_IDENTITY')
    refs.add(item.ref)
    finish(item)
    item.ageMs=item.lastObserved===null?null:now-instant(item.lastObserved)
    item.readable=describe(item)
  }
  const items=rows.filter(row=>(order===undefined || row.order===order) &&
    (netuid===undefined || row.key[3]===netuid) &&
    (serviceHotkey===undefined || row.key[4]===serviceHotkey)).map(r=>r.item)
  const summary=summarise(items)
  // Digest the whole normalised snapshot before selecting orders. Ignore UI timers and extra fields.
  const snapshotId=digest([source,rows.map(row=>row.fingerprint)])
  return {version:1,source,snapshotId,at:iso(now),items,summary}
}
