import {tr,languageButton,route} from './language.js'
import {messages, scenarios, statuses, money, when, names} from './labels.js'

const root = document.getElementById('root')
const reviews = () => ({submit:tr("如实提交","Submit accurately"),verify:tr("独立复核","Review independently"),omit:tr("模拟漏报","Simulate an omission"),'false-clear':tr("虚假结清","Falsely mark as settled"),self:tr("尝试自审","Attempt self-review")})
const probes = () => ({late_valid:tr("已签请求迟到仍有效","A delayed signed request remains valid"),copy_valid:tr("旧钥副本仍可签名","A copy of the old key can still sign"),header_not_signed:tr("幂等头未受签名保护","The signature does not cover the idempotency header")})
let lastNotice, state, busy, link, timer
const path = () => '/api/handoffs/'+encodeURIComponent(state.id)
const button = (op,title,off=false) => `<button type="button" data-act="${op}" ${off?'disabled':''}>${title}</button>`
const mapped = (items,fn) => Object.entries(items).map(([k,v])=>fn(k,v)).join('')
const notice = text => { lastNotice=text; root.querySelector("output").textContent=text() }
function record(target,title,data) {
  const row=document.createElement('details')
  row.append(document.createElement('summary'),document.createElement('pre'))
  row.firstChild.textContent=title
  row.lastChild.textContent=JSON.stringify(data,null,2)
  root.querySelector(target).append(row)
}
function show(s) {
  const l=s.ledger, ok=s.accepted, blocked=s.risk||l.frozen, issued=!!s.allowance
  root.innerHTML=`<header><a class="project-name" href="/">Gamma Exit</a><nav><a href="/">${tr("费用审核","Spending")}</a><a href="/?handover=1">${tr("交接演练","Handover")}</a><a href="/workspace">${tr("连接 n8n","Connect n8n")}</a><a href="/deck">${tr("使用演示","Walkthrough")}</a></nav></header>
    <main id="audit"><small>BITTENSOR　/　SN34 YUGOS　·　${tr("独立模拟账户","Separate simulated account")}</small>
    <div class="title"><h1>${tr("签名与交接审计","Signature and handover audit")}</h1><nav><a id="report" download>${tr("导出交接单","Export record")}</a>${button('load',tr("刷新","Refresh"))}${button('reset',tr("重置","Reset"))}</nav></div>
    <p>${tr("在同一企业账户下，先撤权，再查旧单，最后单独授额。公开开发身份用于本地验签，所有服务响应与美元余额均为模拟数据。","Revoke access, check the original order and set a separate limit on the same company account. Public development identities are used for local verification. All service responses and USD balances are simulated.")}</p>
    <section class="stats">${mapped({[tr("可支出","Available")]:s.spendable,[tr("原始预留及待核","Reserved or pending")]:l.hold,[tr("已扣费用","Charged")]:l.charged,[tr("B 剩余额度","B’s remaining limit")]:s.capRemaining},(k,v)=>`<div><small>${k}</small><h3>${money(v)}</h3></div>`)}</section>
    <output role="status"></output><section class="players">
    <aside><small>01　${tr("撤权与接管","Revoke and hand over")}</small><h3>A ${s.revoked?tr("已撤权","Revoked"):tr("可签发","can sign")}　→　${ok?tr("B 跟进","B takes over"):tr("负责人保管","Held by owner")}</h3>
      <div class="actions">${button('revoke',tr("撤销 A 的权限","Revoke A’s access"),s.revoked)}${button('probe-a',tr("测试 A 能否下单","Test whether A can order"),!s.revoked)}
      ${button('accept',tr("B 确认接收","Accept as B"),!s.revoked||ok)}${button('decline',tr("拒绝接收","Decline"),!s.revoked||ok||s.declined)}</div>
      <p id="metrics"></p>${button('connect',tr("生成 n8n 只读链接","Create read-only n8n link"))}<div id="link"></div></aside>
    <aside><small>02　${tr("查询原单 · 不重新购买","Check the original order without buying again")}</small><h3>${s.closed?tr("旧单已核清","Original bill confirmed"):tr("旧单与账户待核","Order and balance awaiting review")}</h3>
      <div class="actions">${mapped(scenarios,(k,v)=>button('case:'+k,k==='normal'?tr("核对旧单","Check original order"):v,!ok))}</div>
      <p>${tr("选择情景即可查账。余额不符会冻结本轮新支出。展开订单查看凭据。","Choose a scenario to check the bill. A balance mismatch freezes new spending for this exercise. Expand the order to see the evidence.")}</p><div id="orders"></div></aside>
    <aside><small>03　${tr("新增消费 · 模拟 USD","New spending · simulated USD")}</small><h3>${blocked?tr("暂停新支出","Spending paused"):issued?tr("B 已获得独立授权","B has separate authorisation"):tr("接管旧单不会自动授额","Taking over an order grants no spending rights")}</h3>
      <form class="actions"><label>${tr("新额度","New limit")} <input name="amount" type="number" required min="0.002" step="0.000001" value="0.500000"></label>
      <button ${!ok||issued||blocked?'disabled':''}>${tr("确认授额","Approve limit")}</button>${button('new',tr("用 B 发新单","Place an order as B"),s.capRemaining<2000||l.orders.length>1)}</form>
      <p>${tr("模拟新单需预留 $0.002000。账面余量 ","A new simulated order reserves $0.002000. Ledger balance: ")}${money(l.available)}${tr("。",".")}</p></aside>
    <aside><small>04　${tr("单笔披露 · 旧版规则","Single order disclosure · legacy rules")}</small><h3 id="points"></h3>
      <p>${tr("单人模拟两个角色，未决也能如实申报。旧单变化需重审，无链上奖励。","One person plays both roles. Report pending items accurately. Changes require a fresh review. No on-chain rewards.")}</p>
      <div class="actions">${mapped(reviews(),(k,v)=>button('review:'+k,v,!ok))}</div></aside></section>
    <aside><small>05　${tr("授权边界","Scope of authorisation")}</small><p>${tr("网关只限制新签名，不能追回已签请求或收回密钥副本。幂等键仅在本地关联。","The gateway only restricts new signatures. It cannot recall signed requests or copies of keys. Idempotency keys are linked locally only.")}</p>
      <div class="actions">${button('probe',tr("运行三项反例","Run three counterexamples"))}${button('exposure',tr("模拟原钥外泄并冻结","Simulate a key leak and freeze spending"),s.risk)}</div><p id="probe"></p></aside>
    <h3>${tr("审计记录","Audit trail")}</h3><div id="history"></div>
    <footer>Eettsor　/　Ethan<a href="https://www.yugos.ai/docs/gamma">Yugos Gamma</a></footer></main>`
  const set=(id,value)=>{ document.getElementById(id).textContent=value }
  document.getElementById('report').href=path()+'/report'
  root.querySelector('input').max=(s.spendable/1e6).toFixed(6)
  set('metrics',`${tr("撤权后 A 获签 ","A signatures after revocation: ")}${s.signedAfter} / ${s.attempts}${tr("　重复回执 ","　Duplicate receipts: ")}${s.replays}${tr("　未接收 ","　Unassigned: ")}${s.unassigned}`)
  set('points',`${tr("提交 ","Submission ")}${s.scores.sender}${tr(" + 复核 "," + review ")}${s.scores.reviewer}　/　${tr("10 分","10 points")}`)
  if(link) set('link',`${tr("n8n GET · 到 ","n8n GET · Expires at ")}${when(link.expires)}${tr(" 有效，仅返回 A 的授权判断。请勿公开。",". Only returns A’s authorisation decision. Keep private.")}\n${location.origin+link.path}`)
  if(s.probe) set('probe',mapped(probes(),(k,v)=>(s.probe[k]?tr("已复现","Reproduced"):tr("未复现","Not reproduced"))+' · '+v+'\n'))
  for(const o of l.orders) record('#orders',`${o.id} · ${tr("原授权 ","Original authorisation: ")}${o.owner} · ${statuses[o.status]} · ${tr("已扣 ","Charged ")}${money(o.charged)}`,o)
  for(const e of s.events.slice().reverse()) record('#history',`${when(e.at)} · ${names[e.actor]} · ${messages[e.event]||e.event}${e.proofs.length?tr(" · sr25519 已验签"," · sr25519 verified"):''}`,e)
  record('#history',tr("Finney 历史注册快照 · 非实时","Historical Finney registration snapshot · not live"),s.network)
  languageButton(()=>{
    const amount=root.querySelector('input').value
    const expanded=[...root.querySelectorAll('details')].map(d=>d.open)
    show(state)
    root.querySelector('input').value=amount
    root.querySelectorAll('details').forEach((d,i)=>d.open=expanded[i])
    if(lastNotice) notice(lastNotice)
  })
}
async function run(act='load',args={}) {
  if(busy) return
  busy=true
  clearTimeout(timer)
  try {
    const [op,k]=act.split(':')
    const urls={load:'/api/session?optional=1',reset:'/api/demo/reset',connect:'/api/demo/connect',case:'/api/orders/job-1/reconcile',new:'/api/requests'}
    const body=({review:{mode:k},case:{scenario:k},new:{job:'job-b-1'}})[op]||args
    const res=await fetch(urls[op]||path()+'/'+op,op==='load'?{}:{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':crypto.randomUUID(),'X-Handoff':state?.id||''},body:JSON.stringify(body)})
    const data=await res.json()
    if(!res.ok) throw Error(data.error)
    if(op==='load'&&!data.state){busy=false; return run('reset')}
    if(op==='connect') link=data
    else {if(state?.id!==data.state.id) link=null; state=data.state}
    show(state)
    notice(()=>state.busy?tr("正在签名…","Signing…"):messages[data.result]||tr("已同步当前演练","Exercise synced"))
    if(state.busy) timer=setTimeout(()=>run(),1300)
  } catch(error) {
    if(!state) root.innerHTML='<output></output>'+button('load',tr("重试","Retry"))
    notice(()=>messages[error.message]||tr("暂时无法完成，请刷新核对。只读链接到期后需重置演练。","Refresh and check again. Reset the exercise if the read-only link has expired."))
  } finally { busy=false }
}
root.onclick=e=>{
  const op=e.target.dataset.act
  if(op&&(op!=='reset'||confirm(tr("重置当前签名演练？请先导出需要保留的交接单。","Reset the signature exercise? Export any records you want to keep first.")))) run(op)
}
root.onsubmit=e=>{e.preventDefault();run('grant',{amount:Math.round(e.target.elements.amount.valueAsNumber*1e6)})}
run()
