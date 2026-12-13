import {messages, scenarios, statuses, money, when, names} from './labels.js'

const root = document.getElementById('root')
const reviews = {submit:'如实提交',verify:'独立复核',omit:'模拟漏报','false-clear':'虚假结清',self:'尝试自审'}
const probes = {late_valid:'已签请求迟到仍有效',copy_valid:'旧钥副本仍可签名',header_not_signed:'幂等头未受签名保护'}
let state, busy, link, timer
const path = () => '/api/handoffs/'+encodeURIComponent(state.id)
const button = (op,title,off=false) => `<button type="button" data-act="${op}" ${off?'disabled':''}>${title}</button>`
const mapped = (items,fn) => Object.entries(items).map(([k,v])=>fn(k,v)).join('')
const notice = text => { root.querySelector('output').textContent=text }
function record(target,title,data) {
  const row=document.createElement('details')
  row.append(document.createElement('summary'),document.createElement('pre'))
  row.firstChild.textContent=title
  row.lastChild.textContent=JSON.stringify(data,null,2)
  root.querySelector(target).append(row)
}
function show(s) {
  const l=s.ledger, ok=s.accepted, blocked=s.risk||l.frozen, issued=!!s.allowance
  root.innerHTML=`<header><a class="brand" href="/">Γ <span>Gamma Exit</span></a><nav><a href="/">双单交接</a><a href="/workspace">连接 n8n</a><a href="/deck">案例演示</a></nav></header>
    <main id="audit"><small>BITTENSOR　/　SN34 YUGOS　·　独立模拟账户</small>
    <div class="title"><h1>签名与交接审计</h1><nav><a id="report" download>导出交接单</a>${button('load','刷新')}${button('reset','重置')}</nav></div>
    <p>在同一企业账户下，先撤权，再查旧单，最后单独授额。公开开发身份用于本地验签，所有服务响应与美元余额均为模拟数据。</p>
    <section class="stats">${mapped({'可支出':s.spendable,'原始预留及待核':l.hold,'已扣费用':l.charged,'B 剩余额度':s.capRemaining},(k,v)=>`<div><small>${k}</small><h3>${money(v)}</h3></div>`)}</section>
    <output role="status"></output><section class="players">
    <aside><small>01　撤权与接管</small><h3>A ${s.revoked?'已撤权':'可签发'}　→　${ok?'B 跟进':'负责人保管'}</h3>
      <div class="actions">${button('revoke','撤销 A 的权限',s.revoked)}${button('probe-a','测试 A 能否下单',!s.revoked)}
      ${button('accept','B 确认接收',!s.revoked||ok)}${button('decline','拒绝接收',!s.revoked||ok||s.declined)}</div>
      <p id="metrics"></p>${button('connect','生成 n8n 只读链接')}<div id="link"></div></aside>
    <aside><small>02　查询原单 · 不重新购买</small><h3>${s.closed?'旧单已核清':'旧单与账户待核'}</h3>
      <div class="actions">${mapped(scenarios,(k,v)=>button('case:'+k,k==='normal'?'核对旧单':v,!ok))}</div>
      <p>选择情景即可查账。余额不符会冻结本轮新支出。展开订单查看凭据。</p><div id="orders"></div></aside>
    <aside><small>03　新增消费 · 模拟 USD</small><h3>${blocked?'暂停新支出':issued?'B 已获得独立授权':'接管旧单不会自动授额'}</h3>
      <form class="actions"><label>新额度 <input name="amount" type="number" required min="0.002" step="0.000001" value="0.500000"></label>
      <button ${!ok||issued||blocked?'disabled':''}>确认授额</button>${button('new','用 B 发新单',s.capRemaining<2000||l.orders.length>1)}</form>
      <p>模拟新单需预留 $0.002000。账面余量 ${money(l.available)}。</p></aside>
    <aside><small>04　单笔披露 · 旧版规则</small><h3 id="points"></h3>
      <p>单人模拟两个角色，未决也能如实申报。旧单变化需重审，无链上奖励。</p>
      <div class="actions">${mapped(reviews,(k,v)=>button('review:'+k,v,!ok))}</div></aside></section>
    <aside><small>05　授权边界</small><p>网关只限制新签名，不能追回已签请求或收回密钥副本。幂等键仅在本地关联。</p>
      <div class="actions">${button('probe','运行三项反例')}${button('exposure','模拟原钥外泄并冻结',s.risk)}</div><p id="probe"></p></aside>
    <h3>审计记录</h3><div id="history"></div>
    <footer>Eettsor　/　Ethan<a href="https://www.yugos.ai/docs/gamma">Yugos Gamma</a></footer></main>`
  const set=(id,value)=>{ document.getElementById(id).textContent=value }
  document.getElementById('report').href=path()+'/report'
  root.querySelector('input').max=(s.spendable/1e6).toFixed(6)
  set('metrics',`撤权后 A 获签 ${s.signedAfter} / ${s.attempts}　重复回执 ${s.replays}　未接收 ${s.unassigned}`)
  set('points',`提交 ${s.scores.sender} + 复核 ${s.scores.reviewer}　/　10 分`)
  if(link) set('link',`n8n GET · 到 ${when(link.expires)} 有效，仅返回 A 的授权判断。请勿公开。\n${location.origin+link.path}`)
  if(s.probe) set('probe',mapped(probes,(k,v)=>(s.probe[k]?'已复现':'未复现')+' · '+v+'\n'))
  for(const o of l.orders) record('#orders',`${o.id} · 原授权 ${o.owner} · ${statuses[o.status]} · 已扣 ${money(o.charged)}`,o)
  for(const e of s.events.slice().reverse()) record('#history',`${when(e.at)} · ${names[e.actor]} · ${messages[e.event]||e.event}${e.proofs.length?' · sr25519 已验签':''}`,e)
  record('#history','Finney 历史注册快照 · 非实时',s.network)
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
    notice(state.busy?'正在签名…':messages[data.result]||'已同步当前演练')
    if(state.busy) timer=setTimeout(()=>run(),1300)
  } catch(error) {
    if(!state) root.innerHTML='<output></output>'+button('load','重试')
    notice(messages[error.message]||'暂时无法完成，请刷新核对。只读链接到期后需重置演练。')
  } finally { busy=false }
}
root.onclick=e=>{
  const op=e.target.dataset.act
  if(op&&(op!=='reset'||confirm('重置当前签名演练？请先导出需要保留的交接单。'))) run(op)
}
root.onsubmit=e=>{e.preventDefault();run('grant',{amount:Math.round(e.target.elements.amount.valueAsNumber*1e6)})}
run()
