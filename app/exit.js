import {reconcileWindow} from './reconciliation.js'
// Synthetic SN34 account only. A signed both intents before either response arrived.
const intents = ['X', 'Y'].map((id, i) => ({ id, key: 'gx-' + id, origin: 'A', seq: i + 1 }))
function lookup(key, branch) {
  const charge = key === 'gx-X' ? 1200 : key !== 'gx-Y' ? null :
    branch === 'zero' ? 0 : branch === 'conflict' ? 700 : null
  return charge === null ? null : { key, rid: key === 'gx-X' ? 'sim-7' : 'sim-9', charge, finalized: true }
}

export function exit(state, action) {
  const fresh = action === 'init' || action === 'reset'
  const s = fresh ? { revoked: false, handler: 'A', events: [], branch: 'pending',
    unit: 'microUSD', total: 1000000, delta: 1200, protocol: 'chat_completions', signed: intents.length, attempts: 0, allowanceB: 0, purchases: [], actions: []
  } : { ...state }
  if(action==='auto') {
    const stopped=exit(s,'revoke')
    const taken=exit(stopped,'accept')
    return exit(taken,'lookup')
  }
  s.purchases ??= []
  let event
  if (fresh) event = 'A 已签发 X、Y，均未收到响应'
  else if (action === 'revoke' && !s.revoked) {
    s.revoked = true
    s.handler = '企业'
    s.cutoff = s.signed
    event = 'A 已撤权，企业接管全部旧单'
  } else if (!s.revoked) throw Error('REVOKE_FIRST')
  else if (action === 'accept' || action === 'decline') {
    s.handler = action === 'accept' ? 'B' : '企业'
    event = s.handler === 'B' ? (s.granted?'B 继续查账，独立额度不变':'B 接手查账，未获消费权') : 'B 拒领，企业继续负责'
  } else if (action === 'grant' && s.handler==='B' && !s.granted && !s.frozen) {
    s.granted=true
    s.allowanceB=500
    event='B 独立授额 500'
  } else if (action === 'probe' || action === 'buy') {
    const old = action === 'probe'
    if (old) s.attempts++
    if (old) event='拒绝 A 新签名 · 已撤权'
    else if (s.frozen) event='拒绝 B 新消费 · 账目冻结'
    else if (s.allowanceB < 100) event='拒绝 B 新消费 · 未授额'
    else {
      const key='B-'+(s.purchases.length+1)
      s.purchases=[...s.purchases,{key,rid:'sim-'+key,charge:100,finalized:true}]
      s.allowanceB-=100
      event='B 新单已核费 100'
    }
  } else if (action === 'collude') event = '拒绝双方无证据结清 · 口头一致不能替代回执'
  else if (['lookup', 'zero', 'conflict'].includes(action)) {
    // Each branch replays the same two original intents, never another purchase.
    if (action !== 'lookup' || s.branch === 'pending') s.branch = action
    event = s.handler + ' 按原键查账 · ' + ({ lookup: 'Y 无回执', zero: 'Y 终账为零', conflict: 'Y 金额冲突' })[s.branch]
  } else throw Error('ACTION')

  s.orders = reconcileWindow(intents, key=>s.branch==='pending'?null:lookup(key,s.branch),s.delta)
  if(s.branch==='pending') for(const o of s.orders) o.status='pending'
  s.hold=s.orders.reduce((v,o)=>v+o.hold,0)
  s.charged=[...s.orders,...s.purchases].reduce((v,o)=>v+o.charge,0)
  s.actions=[...(s.actions||[]),fresh?'init':action]
  s.frozen = s.orders.some(o => o.status === 'conflict')
  s.signedAfter = s.revoked ? s.signed - s.cutoff : 0
  s.available = s.total - s.charged - s.hold
  s.events = [...s.events, event]
  return s
}
