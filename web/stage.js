// Shared language helpers are injected by tools/build.js.
const root = document.getElementById('root'), deck = location.pathname.startsWith('/deck')
const policies = () => ({proof:tr("逐单核证","Check each receipt"), mistake:tr("误把空回执当零","Treat missing as zero"), clear:tr("全部结清","Clear all"), hold:tr("全部挂起","Hold all"), dispute:tr("全部报争议","Dispute all")})
const status = () => ({pending:tr("待查","Pending"), unknown:tr("缺回执","No receipt"), settled:tr("已核费","Confirmed"), conflict:tr("有争议","Disputed")})
const fmt = n => Number(n).toLocaleString('en-GB')
const button = (id,label,off=false) => `<button data-act="${id}" ${off?'disabled':''}>${label}</button>`
const brand = () => `<header><a href="/" class="brand">Γ <span>Gamma Exit</span></a><nav><a href="/audit">${tr("签名演练","Signature demo")}</a><a href="/workspace">${tr("连接 n8n","Connect n8n")}</a><a href="${deck?'/':'/deck'}">${deck?tr("交接工作台","Dashboard"):tr("案例演示","Case study")}</a></nav></header>`
const credit = 'Eettsor　/　Ethan'
// The public /deck#1 link must always open in paired Chinese and British English.
// Keep each heading, explanation, action and slide outcome together as a pair.
const slides = [
 [
  [
   "未来设想",
   "Future scenario"
  ],
  [
   "Agent 退出后，谁来查最后一笔账？",
   "When an agent leaves, who checks the final bill?"
  ],
  [
   "设想三个人管理一万个 Agent。先看一笔旧单，分清谁被指定、谁已接受、谁查得到原单。",
   "Imagine three people managing 10,000 agents. Start with one order. Who was assigned, who accepted and who could look it up?"
  ],
  [
   [
    "设想 · 3 人",
    "Vision · 3 people"
   ],
   [
    "设想 · 10,000 个 Agent",
    "Vision · 10,000 agents"
   ],
   [
    "实测 · 1,000 个模拟身份",
    "Tested · 1,000 simulated agents"
   ]
  ]
 ],
 [
  [
   "问题",
   "Problem"
  ],
  [
   "总数对得上，能证明哪一笔扣了费吗？",
   "Can the total tell us which order was charged?"
  ],
  [
   "两次请求都没有响应，账户合计扣了 1,200 微美元。只看总数，以下三种情况都可能成立。",
   "Neither request got a response. The account shows a charge of 1,200 microUSD. All three splits fit that total."
  ],
  [
   [
    "可能一",
    "Case 1",
    "X 1,200　Y 0"
   ],
   [
    "可能二",
    "Case 2",
    "X 0　Y 1,200"
   ],
   [
    "可能三",
    "Case 3",
    "X 500　Y 700"
   ]
  ]
 ],
 [
  [
   "解决方案",
   "Solution"
  ],
  [
   "收回消费权，保留查账责任。",
   "Stop new spending. Keep checking open orders."
  ],
  [
   "沙盒撤销 A，指定 B 跟进。B 是否接受、能否查原单、外部密钥是否已撤，仍需分别核实。新消费要另行授权。",
   "The sandbox revokes A and assigns B. Check acceptance, lookup rights and external revocation separately. New spending needs its own grant."
  ],
  [
   [
    "指定 · 已记录 B",
    "Assigned to B"
   ],
   [
    "接受 · 尚未确认",
    "Acceptance unconfirmed"
   ],
   [
    "查权 · 等待证据",
    "Lookup rights unverified"
   ]
  ]
 ],
 [
  [
   "现场演示 · 模拟",
   "Live demo · simulation"
  ],
  [
   "如果 Gamma Exit 也离线了呢？",
   "What if Gamma Exit goes offline too?"
  ],
  [
   "导出快照和双语报告。关闭原站后，用同一检查时刻在本地复算。结果一致仍不能证明服务商已收款，第三方接管也待验证。",
   "Export the snapshot and report. Replay locally at the same timestamp with the site offline. A match cannot prove payment or independent takeover."
  ],
  [
   [
    "只读检查",
    "Read-only check"
   ],
   [
    "保留原始快照",
    "Keep the snapshot"
   ],
   [
    "离线复算一致",
    "Offline replay matched"
   ]
  ]
 ],
 [
  [
   "验证 · 本地离线核心",
   "Proof · offline core"
  ],
  [
   "十万单中，为什么留下 700 单？",
   "Why leave 700 orders open?"
  ],
  [
   "另一次十万单模拟中，独立复算确认 99,300 单。500 单无回执，200 单有争议。重启恢复全部订单。自建 SQLite 同样未发现错账，尚无人工降本证据。",
   "In a separate simulation, independent replay confirmed 99,300 orders. 500 had no receipt and 200 were disputed. All orders survived restart. SQL also showed no errors. Labour savings remain unproven."
  ],
  [
   [
    "自动核清 · 99.3%",
    "Automatic closure · 99.3%"
   ],
   [
    "错误结清 · 0",
    "Incorrect closures · 0"
   ],
   [
    "无人负责 · 0",
    "Unassigned · 0"
   ]
  ]
 ],
 [
  [
   "为什么选择 Bittensor",
   "Why Bittensor"
  ],
  [
   "Agent 可以消失，责任必须延续。",
   "Agents can disappear. Obligations must survive."
  ],
  [
   "用 Gamma 的服务标识关联原单。企业记录内部授权与交接，按服务商证据核账。尚未验证真实付款和成本节省。",
   "Link original orders to Gamma service identities. Track internal grants and ownership. Check provider evidence. Live payments and savings remain unverified."
  ],
  [
   [
    "复用 · 服务身份",
    "Reuse service identities"
   ],
   [
    "已实现 · 离线检查",
    "Available · offline checks"
   ],
   [
    "待验证 · 独立接管",
    "Next · independent takeover"
   ]
  ]
 ]
]
let page = 0, state, busy = false
const readPage=()=>/^#[1-6]$/.test(location.hash)?Number(location.hash.slice(1))-1:0
function present(i) {
  page = Math.min(slides.length-1,Math.max(0,i))
  const lang=new URLSearchParams(location.search).get('lang')
  const mode=lang==='en'?'en':lang==='zh'?'zh':'both'
  const pair=([zh,en])=>(mode!=='en'?'<span lang="zh-CN">'+zh+'</span>':'')+(mode!=='zh'?'<span lang="en-GB">'+en+'</span>':'')
  const words=(zh,en)=>mode==='en'?en:mode==='zh'?zh:zh+' · '+en
  const [label,title,caption,list]=slides[page]
  const target='#'+(page+1)
  if(location.hash!==target) history.replaceState(null,'',location.pathname+location.search+target)
  document.documentElement.lang=mode==='en'?'en-GB':'zh-CN'
  document.title='Gamma Exit · '+words('双单交接','Order handover')+' '+(page+1)+'/6'
  root.className='presentation '+mode
  const languages=[['both','双语 / Both'],['zh','中文'],['en','English (UK)']]
  const picker=languages.map(([k,v])=>'<a href="'+(k==='both'?location.pathname:'?lang='+k)+target+'" '+(mode===k?'aria-current="true"':'')+'>'+v+'</a>').join('')
  root.innerHTML=`<header><a class="brand" href="/">Γ <span>Gamma Exit</span></a><nav aria-label="语言 / Language">${picker}</nav></header>
  <article aria-live="polite">
    <small>V17.0　/　BITTENSOR　/　SN34　 ·　${words(...label)}</small>
    <h1>${pair(title)}</h1>
    <p>${pair(caption)}</p>
    <section>${list.map(([zh,en,n])=>'<b>'+pair([zh,en])+(n?'<strong>'+n+'</strong>':'')+'</b>').join('')}</section>
    <footer><div>${credit}　 ·　0${page+1} / 06</div>
    <nav>${button('prev',words('上一页','Previous'),!page)}${page<5?button('next',words('下一页','Next')):'<a href="/" class="open">'+words('进入演练','Try the demo')+' →</a>'}</nav></footer>
  </article>
  <nav class="tools"><a href="/workspace?example=1${mode==='en'?'&lang=en':''}">${words("检查示例旧单","Inspect a sample order")}</a><a href="/audit">${words('签名演练','Signature demo')}</a><a href="/workspace">${words('连接 n8n','Connect n8n')}</a><a href="/">${words('交接工作台','Handover workspace')} ↗</a></nav>`
  window.scrollTo(0,0)
}
function role(key,label) {
  const r = state.race[key], n = r.jobs.filter(j=>j.selected).length
  return `<div><label>${label}　<select id="${key}">${Object.entries(policies()).map(([id,name])=>`<option value="${id}" ${(state[key]||r.policy)===id?'selected':''}>${name}</option>`).join('')}</select></label>
    <h2>${r.score} <small>/ 60${tr(" 分 · 误放 "," points · unsafe releases: ")}${r.unsafe}${tr(" 次","")}</small></h2>
    <div class="jobs">${r.jobs.map(j=>`<i class="${j.selected?'on':''}" title="${tr('任务','Task')} ${j.id} · ${j.selected?tr("候选","Candidate"):tr("对照","Control")}"></i>`).join('')}</div>
    <small>${r.qualified?tr("合格","Qualified"):tr("未获优先资格","No priority")} · ${n===8?tr("8 次优先调用","8 priority calls"):tr("2 次旁路复核","2 parallel reviews")} · ${tr("三类命中","Correct by category")} ${r.hits.join(' / ')}</small></div>`
}
const eventText = {
  "B 独立授额 500":"B received a separate allowance of 500",
  "B 继续查账，独立额度不变":"B resumed checks with the same separate allowance",
  "拒绝 B 新消费 · 账目冻结":"B’s spending blocked · account frozen",
  "B 新单已核费 100":"B’s new order was charged 100",
  "企业": "Organisation",
  "A 已签发 X、Y，均未收到响应": "A signed X and Y. Neither received a reply.",
  "A 已撤权，企业接管全部旧单": "A’s access revoked. The organisation took over all outstanding orders.",
  "B 接手查账，未获消费权": "B took over checks without spending rights.",
  "B 拒领，企业继续负责": "B declined. The organisation remains responsible.",
  "拒绝 A 新签名 · 已撤权": "A’s signature request blocked · access revoked",
  "拒绝 B 新消费 · 未授额": "B’s spending blocked · no allowance",
  "拒绝双方无证据结清 · 口头一致不能替代回执": "Joint clearance rejected. Agreement cannot replace a receipt.",
  " 按原键查账 · ": " checked the original keys · ",
  "Y 无回执": "No receipt for Y",
  "Y 终账为零": "Final bill for Y is zero",
  "Y 金额冲突": "Conflicting charges for Y"
}
function localEvent(text){
  const parts=text.split(' 按原键查账 · ')
  return tr(text,parts.map(x=>eventText[x]||x).join(' checked the original keys · '))
}
let scaleResult,testing=false,scaleError=false
function scalePanel(){
  const r=scaleResult
  return `<aside id="scale"><small>04　${tr('规模实验 · 浏览器内存模拟','Scale test · browser simulation')}</small>
  <h3>${tr('随机退出 30%，丢失 10% 响应','Retire 30% of agents and lose 10% of replies')}</h3>
  <p>${tr('每个 Agent 发起 100 笔模拟订单。选择规模，直接在本机复跑，不会发起付款。','Each agent submits 100 simulated orders. Choose a size to run locally. No payments are made.')}</p>
  <div class="actions">${[100,500,1000].map(n=>button('scale-'+n,fmt(n)+' '+tr('个 Agent','agents'),testing)).join('')}</div>
  <div role="status" id="scaleResult">${testing?tr('正在核账…','Reconciling…'):scaleError?tr('演练未完成，请重试。','Exercise incomplete. Please retry.'):r?`
  <section class="stats">${[[tr('订单','Orders'),r.count],[tr('核清','Closed'),r.closed],[tr('缺回执','Missing'),r.missing],[tr('争议','Disputed'),r.disputed]].map(([k,v])=>'<div><small>'+k+'</small><h2>'+fmt(v)+'</h2></div>').join('')}</section>
  <p>${tr('随机退出 / 含级联','Random exits / including cascades')} · ${r.exits} / ${r.stopped}　${tr('丢失响应','Lost replies')} · ${fmt(r.dropped)}　${tr('检查失败','Failed checks')} · ${r.failures}</p>`:''}</div>
  <p>${tr('独立命令行测试另验签名与重启。十万单核清 99.3%，剩余 700 单继续保留。自建 SQL 同样未见错账，人工工时未测。','A separate CLI test covers signatures and restart. Of 100,000 orders, 99.3% cleared and 700 remained open. SQL also showed no errors. Staff time was not measured.')}</p></aside>`
}
function measure(n){
  if(testing)return
  testing=true
  scaleError=false
  render()
  let worker
  const finish=result=>{
    testing=false
    scaleError=!result
    scaleResult=result
    worker?.terminate()
    render()
  }
  try{
    worker=new Worker('/scale.js',{type:'module'})
    worker.onmessage=e=>finish(e.data)
    worker.onerror=()=>finish(null)
    worker.postMessage(n)
  }catch{finish(null)}
}
function render() {
  const {revoked, handler, orders, charged, hold, available, frozen} = state
  const events = state.events.map(localEvent)
  const b = handler==='B', ready = frozen || orders[0].status==='settled', y = orders[1].status
  root.innerHTML = brand()+`<main><small>V17.0　/　BITTENSOR　/　SN34　·　YUGOS　　${tr("模拟账户","Simulated account")}</small>
    <div class="title"><h1>${tr("Agent 交接工作台","Agent handover")}</h1><nav>${button('export',tr("导出交接单","Export record"))}${button('reset',tr("重置","Reset"))}</nav></div>
    <p>${tr("两笔请求超时，账户共扣 1,200 微美元。模拟 A 退出，系统自动交接查账；也可手动逐步演练。全程不动用真实资金。","Two requests timed out. The account was charged 1,200 microdollars in total. Simulate A leaving for automatic handover and lookup, or step through manually. No real money is involved.")}</p>
    <div class="sample-link"><span>${tr("B 已被指定，能查到原单吗？","B has been assigned. Can B look up the order?")}</span><a href="/workspace?example=1">${tr("检查示例旧单","Inspect a sample order")}</a></div>
    <section class="stats">${[[tr("已核费用","Confirmed charges"),charged],[tr("仍预留","Reserved"),hold],[frozen?tr("冻结余量","Frozen balance"):tr("账面余量","Ledger balance"),available],[tr("B 剩余额度","B’s remaining limit"),state.allowanceB]].map(([k,v])=>`<div><small>${k} · μUSD</small><h2>${fmt(v)}</h2></div>`).join('')}</section>
    <div class="grid"><aside><small>01　${tr("授权交接","Hand over access")}</small><h3>A ${revoked?tr("已撤权","has lost access"):tr("可签发","can sign")}　→　${handler==="企业"?tr("企业","Organisation"):handler}${tr(" 跟进"," responsible")}</h3>
    <div class="actions">${button('auto',tr("模拟 A 退出并自动交接","Simulate exit and auto-handover"),revoked)}${button('revoke',tr("撤销 A","Revoke A’s access"),revoked)}${button('probe',tr("测试 A 新消费","Test A’s spending"),!revoked)}${button('accept',tr("B 只读接手","Give B read-only access"),!revoked||b)}${button('grant',tr("单独授予 B 500","Grant B 500 separately"),!b||state.granted||frozen)}${button('buy',tr("B 消费 100","Spend 100 as B"),!b)}${button('decline',tr("交回企业","Return to organisation"),!b)}</div>
    <p>${tr("仅限受控网关。旧密钥副本与已签请求仍可能生效。","This applies only to the managed gateway. Copies of the key and signed requests may still work.")}</p></aside>
    <aside><small>02　${tr("原单查证","Check original orders")}　/　μUSD</small>
    <table><thead><tr><th>${tr("原单","Order")}</th><th>${tr("状态","Status")}</th><th>${tr("确认费用","Charge")}</th><th>${tr("保留","Held")}</th></tr></thead><tbody>${orders.map(o=>`<tr><td>${o.id}</td><td>${status()[o.status]}</td><td>${o.status==='settled'?fmt(o.charge):'—'}</td><td>${fmt(o.hold)}</td></tr>`).join('')}</tbody></table>
    <div class="actions">${button('lookup',tr("查询两笔原单","Check both orders"),!revoked)}${button('zero',tr("补回零元终账","Supply final zero bill"),!ready||!revoked)}${button('conflict',tr("模拟金额冲突","Simulate conflicting charges"),!ready||!revoked)}${button('collude',tr("双人虚报结清","Simulate joint false clearance"),!b||y!=='unknown')}</div>
    <p>${frozen?tr("两单相差 700，均保留。补回正确终账后可恢复。","The 700 discrepancy affects both orders. Supply a corrected final bill to resume spending."):y==='settled'?tr("两笔已核。B 的消费权取决于独立授权。","Both checked. B needs separate spending authority."):ready?tr("查无回执不等于免费。Y 仍须追查。","A missing receipt does not mean zero cost. Y still needs checking."):tr("查账不会再次购买。","Checking an order does not place it again.")}</p></aside></div>
    <details><summary>${tr("交接日志 · 最近 30 条 / 总计","Latest 30 events / total")}　·　${events.length}${tr(" 条","")}</summary><ol id="events"></ol></details><output aria-live="polite"></output>
    <aside id="cluster"><small>03　${tr('集群退出 · 独立模拟','Group exit · separate simulation')}</small>
    <h3>${tr('撤销一个父级，保留独立分支','Revoke a parent and preserve an independent branch')}</h3>
    <p>${tr('A → A1 → A11 与 A → A2 共享 10 分。组织总预算 12 分。B 只负责查账，C 独立消费。','A → A1 → A11 and A → A2 share 10 of 12 credits. B handles checks. C has a separate grant.')}</p>
    <div class="actions">${button('cluster',tr('运行集群交接','Run group handover'))}<a href="/workspace">${tr('管理授权树','Manage grants')} ↗</a></div>
    ${state.cluster?`<div id="result"><p>${tr('停止签发','Stopped')} · ${state.cluster.stopped.join(' / ')}　${tr('剩余预算','Remaining')} · ${state.cluster.remaining}</p>
    <p>${tr('并发额度、撤权、只读限制及独立消费','Limits, revocation, read-only grants and independent spending')} · ${state.cluster.decisions.join(' → ')}</p>
    ${state.cluster.orders.map(o=>`<p>${o.origin} → ${o.history?.map(h=>h.handler==='owner'?tr('组织','Organisation'):h.handler).join(' → ')||o.handler} · ${status()[o.status]} ${o.charged}</p>`).join('')}</div>`:''}</aside>
    ${scalePanel()}
    <aside><small>05　${tr("激励试算　/　12 个合成案例","Scoring simulation / 12 synthetic cases")}</small><h3>${tr("各自判断，凭证据得分","Independent decisions, scored against evidence")}</h3>
    <p>${tr("选择策略即重新评测。正确 +5，普通错误 0，误放 −5。核费、待查、争议每类至少命中 3/4，且不得误放。","Changing a strategy reruns the test. Correct +5, ordinary error 0, unsafe release −5. Get at least 3 of 4 right in each category (confirmed, pending and disputed), with no unsafe releases.")}</p>
    <section class="players">${role('sender',tr("交接方","Handover agent"))}${role('reviewer',tr("复核方","Reviewer"))}</section>
    <p>${tr("亮格是候选程序获得的任务。优胜者获得 8 次优先调用，另 2 次只读旁路复核交给对照程序。对照得分 ","Highlighted cells show tasks assigned to the candidate. The winner gets eight priority calls. The control runs two read-only checks. Control score: ")}${state.race.baseline.score}${tr("。仅为本地程序分配，无代币奖励，得分不能证明降低损失。",". Local allocation only. No token rewards or proven loss reduction.")}</p></aside>
    <footer>${credit}<a href="https://github.com/EthanLau1/Eettsor">GitHub</a></footer></main>`
  document.querySelector('output').textContent = events.at(-1)||tr("等待交接","Awaiting handover")
  for(const e of events.slice(-30)) document.querySelector('#events').appendChild(document.createElement('li')).textContent=e
  languageButton(()=>{
    const open=root.querySelector('details').open
    render()
    root.querySelector('details').open=open
  })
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
    el.innerHTML=tr("状态未同步，请刷新核对。 ","Out of sync. Refresh to check. ")+button('retry',tr("刷新","Refresh"))
  } finally {busy=false}
}
root.onclick = e=>{
  const action=e.target.dataset.act
  if(!action||busy) return
  if(deck) return present(page+(action==='next'?1:-1))
  if(action.startsWith('scale-'))return measure(Number(action.slice(6)))
  if(action==='export'){
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify({...state,browserSimulation:scaleResult},null,2)],{type:'application/json'}))
    a.download='gamma-exit.json'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  } else if(action!=='reset'||confirm(tr("重置本次演练？请先导出需要保留的交接单。","Reset this exercise? Export any records you want to keep first.")))sync(action==='retry'?undefined:action)
}
root.onchange=()=>sync('race')
if(deck){
  present(readPage())
  window.onhashchange=()=>present(readPage())
  document.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight')present(page+(e.key==='ArrowRight'?1:-1))}
}else if (location.hash==='#demo') location.replace(route('/audit'))
else sync()
