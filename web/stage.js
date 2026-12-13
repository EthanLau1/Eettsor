const root = document.getElementById('root'), deck = location.pathname.startsWith('/deck')
const policies = {proof:'逐单核证', mistake:'误把空回执当零', clear:'全部结清', hold:'全部挂起', dispute:'全部报争议'}
const status = {pending:'待查', unknown:'缺回执', settled:'已核费', conflict:'有争议'}
const fmt = n => Number(n).toLocaleString('en-US')
const button = (id,label,off=false) => `<button data-act="${id}" ${off?'disabled':''}>${label}</button>`
const brand = `<header><a href="/" class="brand">Γ <span>Gamma Exit</span></a><nav><a href="/audit">签名演练</a><a href="/workspace">连接 n8n</a><a href="${deck?'/':'/deck'}">${deck?'交接工作台':'案例演示'}</a></nav></header>`
const credit = 'Eettsor　/　Ethan'
const slides = [
 ['01　问题','你真的能够关掉<br>一个 AI Agent 吗？','A 发出两笔请求，响应都丢了。换成 B 后，账户显示已扣 1,200 微美元。哪一笔该结清？',['X 1,200　Y 0','X 0　Y 1,200','X 500　Y 700']],
 ['02　控制权','交接旧账，<br>需要给 B 花钱的权力吗？','企业独占签名密钥。A 被撤权后，企业立即接管未结单。B 接受查账任务，新消费需另行授权。',['A　停止新签名','企业　保留旧单','B　只读查证']],
 ['03　证据','空回执 ≠ 零元账单','Yugos 可以按原幂等键查询。Gamma Exit 在签名前绑定委托与业务，撤权后保留原责任。只有可匹配的最终账单才能释放对应预留。',['Y 未知　保留 2,000','Y 零费用　释放 2,000','Y 冲突　冻结新支出']],
 ['04　激励','两人都同意，<br>也可能一起失分。','交接与复核程序各自根据证据判断。12 例分三类，每类至少答对 3/4，误放一次即失去优先资格。全挂起也无法过关。',['正确 +5　普通错判 0','危险放行 −5','8 次优先　2 次旁路']],
 ['05　验证','用同一份证据比。','让原生工具和自建流程也拿到幂等键。对比撤权后违规签发、误结清和人工处理时间。现有 n8n 与本地链联测使用模拟服务，尚未验证主网付费与降本。',['签发　受控入口','核账　合成回执','效率　等待实测']],
 ['06　落地','智能可以被替换。<br>授权必须可以收回。<br>已经形成的责任必须能够延续。','面向共用服务账户的工程团队，先以脱敏历史订单对照试点，再验证团队订阅。客户保留签名权。',['Intelligence can be replaced.','Authority must be revocable.','Obligations must survive.']]
]
let page = 0, state, busy = false
function present(i) {
  page = Math.min(slides.length-1, Math.max(0,i))
  document.title = "Gamma Exit · 路演 "+(page+1)+"/6"
  const [label,title,caption,list] = slides[page]
  root.innerHTML = brand+`<article aria-live="polite"><small>BITTENSOR　/　SN34　　${label}</small><h1>${title}</h1><p>${caption}</p><section>${list.map(x=>`<b>${x}</b>`).join('')}</section>
    <footer>${page===5?credit:`0${page+1}　/　06`}<nav>${button('prev','上一页',!page)}${page<5?button('next','下一页'):'<a href="/">进入演练</a>'}</nav></footer></article>`
}
function role(key,label) {
  const r = state.race[key], n = r.jobs.filter(j=>j.selected).length
  return `<div><label>${label}　<select id="${key}">${Object.entries(policies).map(([id,name])=>`<option value="${id}" ${(state[key]||r.policy)===id?'selected':''}>${name}</option>`).join('')}</select></label>
    <h2>${r.score} <small>/ 60 分 · 误放 ${r.unsafe} 次</small></h2>
    <div class="jobs">${r.jobs.map(j=>`<i class="${j.selected?'on':''}" title="任务 ${j.id} · ${j.selected?'候选':'对照'}"></i>`).join('')}</div>
    <small>${r.qualified?'合格':'未获优先资格'} · ${n===8?'8 次优先调用':'2 次旁路复核'} · 三类命中 ${r.hits.join(' / ')}</small></div>`
}
function render() {
  const {revoked, handler, orders, charged, hold, available, frozen, events} = state
  const b = handler==='B', ready = orders[0].status==='settled', y = orders[1].status
  root.innerHTML = brand+`<main><small>BITTENSOR　/　SN34　·　YUGOS　　模拟账户</small>
    <div class="title"><h1>Agent 交接工作台</h1><nav>${button('export','导出交接单')}${button('reset','重置')}</nav></div>
    <p>两笔请求超时，账户共扣 1,200 微美元。先撤销 A，再由 B 查明每笔费用。全程不动用真实资金。</p>
    <section class="stats">${[['已核费用',charged],['仍预留',hold],[frozen?'冻结余量':'账面余量',available],['B 可新消费',state.allowanceB]].map(([k,v])=>`<div><small>${k} · μUSD</small><h2>${fmt(v)}</h2></div>`).join('')}</section>
    <div class="grid"><aside><small>01　授权交接</small><h3>A ${revoked?'已撤权':'可签发'}　→　${handler} 跟进</h3>
    <div class="actions">${button('revoke','撤销 A',revoked)}${button('probe','测试 A 新消费',!revoked)}${button('accept','B 只读接手',!revoked||b)}${button('buy','测试 B 新消费',!b)}${button('decline','交回企业',!b)}</div>
    <p>仅限受控网关。旧密钥副本与已签请求仍可能生效。</p></aside>
    <aside><small>02　原单查证　/　μUSD</small>
    <table><thead><tr><th>原单</th><th>状态</th><th>确认费用</th><th>保留</th></tr></thead><tbody>${orders.map(o=>`<tr><td>${o.id}</td><td>${status[o.status]}</td><td>${o.status==='settled'?fmt(o.charge):'—'}</td><td>${fmt(o.hold)}</td></tr>`).join('')}</tbody></table>
    <div class="actions">${button('lookup','查询两笔原单',!revoked)}${button('zero','补回零元终账',!ready||!revoked)}${button('conflict','模拟金额冲突',!ready||!revoked)}${button('collude','双人虚报结清',!b||y!=='unknown')}</div>
    <p>${frozen?'金额冲突，冻结新支出，企业复核。':y==='settled'?'两笔已核，B 仍不能消费。':ready?'查无回执不等于免费。Y 仍须追查。':'查账不会再次购买。'}</p></aside></div>
    <details><summary>交接日志　·　${events.length} 条</summary><ol id="events"></ol></details><output aria-live="polite"></output>
    <aside><small>03　激励试算　/　12 个合成案例</small><h3>各自判断，凭证据得分</h3>
    <p>选择策略即重新评测。正确 +5，普通错误 0，误放 −5。核费、待查、争议每类至少命中 3/4，且不得误放。</p>
    <section class="players">${role('sender','交接方')}${role('reviewer','复核方')}</section>
    <p>亮格是候选程序获得的任务。优胜者获得 8 次优先调用，另 2 次只读旁路复核交给对照程序。对照得分 ${state.race.baseline.score}。仅为本地程序分配，无代币奖励。</p></aside>
    <footer>${credit}<a href="https://github.com/EthanLau1/Eettsor">GitHub</a></footer></main>`
  document.querySelector('output').textContent = events.at(-1)||'等待交接'
  for(const e of events) document.querySelector('#events').appendChild(document.createElement('li')).textContent=e
}
async function sync(action) {
  if (busy) return
  busy=true
  const policy = action==='race'?{sender:document.querySelector('#sender').value,reviewer:document.querySelector('#reviewer').value}:{}
  try {
    const res=await fetch('/api/exit',action?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,version:state.version,...policy})}:{})
    if(!res.ok) throw Error()
    state=await res.json()
    render()
  } catch {
    const el=document.querySelector('output')||root
    el.innerHTML='状态未同步，请刷新核对。 '+button('retry','刷新')
  } finally {busy=false}
}
root.onclick = e=>{
  const action=e.target.dataset.act
  if(!action||busy) return
  if(deck) return present(page+(action==='next'?1:-1))
  if(action==='export'){
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}))
    a.download='gamma-exit.json'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  } else if(action!=='reset'||confirm('重置本次演练？请先导出需要保留的交接单。'))sync(action==='retry'?undefined:action)
}
root.onchange=()=>sync('race')
if(deck){
  present(0)
  document.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight')present(page+(e.key==='ArrowRight'?1:-1))}
}else if (location.hash==='#demo') location.replace('/audit')
else sync()
