import { services } from "../app/services.js"
import { inspectionPanel } from './inspection.js'
import {review} from './review-copy.js'
import {tr,languageButton,route} from './language.js'
if (location.hash === '#demo') location.replace(route('/audit'))
const by = id => document.getElementById(id)
const labels = {
  get REVIEW_REQUIRED(){return tr('等待审批，尚未预留','Awaiting approval, no hold')},
  get DENY_REJECTED(){return tr('申请已拒绝','Request rejected')},
  get NOT_WAITING(){return tr('申请状态已变，请刷新','Request changed. Refresh the list.')},
  get approve(){return tr('已同意','Approved')},get reject(){return tr('已拒绝','Rejected')},
  get create(){return labels.CREATE},
  get DENY_SCOPE(){return tr('不在授权范围','Outside grant')},get INACTIVE(){return tr('权限失效','Inactive grant')},
  get INVALID_GRANT(){return tr('超出上级授权范围','Outside parent grant')},get PAUSE(){return tr('暂停','Paused')},
  get BATCH(){return tr('批量创建','Batch created')},get RETIRE(){return tr('批量停用','Bulk revocation')},
  get SUCCESSOR(){return tr('指定查账人','Successor set')},get BUDGET(){return tr('预算已设置','Budget set')},
  get WAIT(){return tr("待重查","Retry scheduled")},get EXPIRED(){return tr("已过期","Expired")},get conflict(){return tr("争议","Disputed")},get DENY_FROZEN(){return tr("已冻结","Frozen")},
  get SERVICE_REQUIRED(){return tr("该单号已有不同范围的记录，请核对子网或更换新单号","Check the subnet or use a new ID for a new order")},
  get CREATE(){return tr("已授权","Authorised")}, get REVOKE(){return tr("已停用","Revoked")}, get ALLOW(){return tr("已留出","On hold")}, get DENY_REVOKED(){return tr("撤权拦截","Blocked after revocation")}, get DENY_LIMIT(){return tr("额度或订单数超限","Credit or order limit exceeded")},
  get DENY_DUPLICATE(){return tr("订单冲突","Order conflict")}, get REPLAY(){return tr("重复请求，未新增预留","Repeat request, no further credits reserved")}, get transfer(){return tr("已指定处理人","Handler assigned")}, get released(){return tr("未扣费","No charge")}, get settled(){return tr("已扣费","Charged")},
  get NAME_TAKEN(){return tr("名称已存在，请换一个名称","Name already in use. Choose another.")}, get RETRY(){return tr("状态有变，请刷新重试","Records changed. Refresh and try again.")}, get INVALID_AGENT(){return tr("请检查名称、额度，以及有效期","Check the name and limit. Check the lifetime.")},
  get receipt(){return tr("已生成模拟账单","Simulated receipt created")}, get SESSION_EXPIRED(){return tr("会话过期，请刷新页面","Session expired. Refresh the page.")}, get pending(){return tr("待核对","Pending review")}, get INVALID_ORDER(){return tr("请检查单号与积分","Check the order ID and credits")}
}
const units = '<input name="units" type="number" min="1" max="1000000" required'
const view=new URL(location.href).searchParams.get('view')
const screen = () => `<header><a href="/" class="project-name">Gamma Exit</a>
  <nav><a href="/?records=gateway&view=${view==='team'?'team':'personal'}">${tr("费用审核","Spending")}</a><a href="/?handover=1">${tr("交接演练","Handover")}</a><a href="/audit">${tr("签名演练","Signature demo")}</a><a href="/deck">${tr("使用演示","Walkthrough")}</a></nav></header>
  <main id="workspace"><small>V17.0　/　BITTENSOR　/　SN34 · SN64 · SN51　·　${tr("测试工作区","Test workspace")}</small>
  <div class="title"><h1>${view==='team'?tr('团队预算与授权','Team budget and grants'):view==='personal'?tr('接入 Agent','Connect my agent'):tr("Agent 权限管理","Agent permissions")}</h1><button id="clock">${tr('记录人工时间','Time manual work')} · 0.0 s</button><button id="export">${tr("导出完整记录","Export all records")}</button><button id="refresh">${tr("刷新记录","Refresh records")}</button></div>
  <p>${tr("只用测试积分，记录保留 24 小时。停用 Agent 后，旧单交给有权限的人查。没人能接手，就由工作区所有者查。记得向对方确认。","Test credits only. This session lasts 24 hours in this browser. The gateway does not use wallets or live services. After revocation, outstanding orders pass to an eligible successor in scope or the organisation. Acceptance is separate.")}</p>
  ${view==='team'?`<p>${tr('先设置共享预算，再按项目添加 Agent。可在下方指定查账人，在订单区同意或拒绝申请。','Set the shared budget, add agents by project, select a successor, then review requests under Orders.')}</p>`:view==='personal'?`<p>${tr('填写 Agent 名称和积分上限，点击「添加并授权」，再发送测试申请。在订单区或首页审批。','Enter an agent name and credit limit, select Add and authorise, then send a test request. Review under Orders or on the home page.')}</p>`:''}
  <form id="budget"><label>${tr("组织共享预算 · 首次授权前设置","Shared budget · set before the first grant")}${units} value="1000000"></label><button>${tr('设置预算','Set budget')}</button></form>
  <p>${tr('个人与企业共用此浏览器的网关账本和预算。示例另存，钱包不授予审批权。','Both views share this browser’s gateway ledger and budget. Examples are separate. Wallets grant no approval rights.')}</p>
  <section class="stats" id="stats"></section><output id="notice" role="status"></output>
  <section><aside><small>01　${tr("权限","Permissions")}</small><h3>${tr("我的 Agent","My agents")}</h3><div id="agents"></div>
  <div class="actions"><button id="retire">${tr("停用所选 Agent 和它们的下级","Revoke selected branches")}</button></div>
  <form id="create"><label ${view==='personal'?'hidden':''}>${tr("父级","Parent")}<select name="parent"></select></label>
  <label ${view==='personal'?'hidden':''}>${tr('角色','Role')}<select name="role"><option value="spend">${tr('消费与委托','Spend and delegate')}</option><option value="review">${tr('只能查账','Review only')}</option></select></label>
  <label>${tr('服务范围','Service scope')}<select name="scope"><option value="">${tr('继承上级','Inherit')}</option>${services.map(s=>`<option value="${s.netuid}">SN${s.netuid}</option>`).join('')}</select></label>
  <label ${view==='personal'?'hidden':''}>${tr('数量','Count')}<input name="count" type="number" min="1" max="1000" value="1" required></label><label>${tr("Agent 名称","Agent name")}<input name="agent" required maxlength="32" placeholder="${tr("例如 n8n 翻译助手","e.g. n8n translator")}"></label>
  <label>${tr("积分上限","Credit limit")}${units} value="100"></label><label>${tr("期限（秒）","Lifetime (s)")}<input name="lifetime" type="number" min="1" max="86400" value="86400" required></label>
  <label>${tr('支出规则','Spending rule')}<select name="approval"><option value="direct">${tr('限额内不用问我','Reserve within limit')}</option><option value="review">${tr(...review.rule)}</option></select></label>
  <label>${tr("怎么确认费用","How to check bills")}<select name="mode"><option value="auto">${tr("自动确认模拟账单","Confirm mock bills automatically")}</option><option value="manual">${tr("我来确认模拟账单","I’ll check each mock bill")}</option></select></label><button id="authorize">${tr("添加并授权","Add and authorise")}</button></form>
  <p>${tr("仅展示一次沙盒密钥。请保存至 n8n 凭据，切勿输入钱包密钥。","The sandbox key is shown only once. Save it in your n8n credentials. Never enter a wallet key.")}</p></aside>
  <aside><small>02　${tr("核账","Reconciliation")}</small><h3>${tr("订单与交接","Orders and handovers")}</h3><div id="requests"></div><div id="inspection" hidden tabindex="-1"></div><div id="orders"></div></aside></section>
  <aside id="setup" hidden><h3 id="agentName"></h3>
  <p>${tr("在 n8n 的 AI Agent 中添加 HTTP Request 工具，方法选 POST。认证选 Generic Credential Type → Header Auth。","Add an HTTP Request tool to your n8n AI Agent. Set the method to POST and authentication to Generic Credential Type → Header Auth.")}</p>
  <div id="fields"></div><pre id="batchKeys" hidden></pre><p>${tr("开启 Send Body，选择 JSON → Using JSON。新订单换单号，重试沿用原值。","Enable Send Body and select JSON → Using JSON. Use a new order ID for each order and reuse it for retries.")}</p>
  <form id="test"><label>${tr("子网服务","Subnet service")}<select name="netuid">${services.map(s=>`<option value="${s.netuid}">SN${s.netuid} · ${s.provider}</option>`).join('')}</select></label><label>${tr("业务单号","Order ID")}<input name="order" required maxlength="64" pattern="[a-zA-Z0-9_\\-]+"></label>
  <label>${tr("申请积分","Credits requested")}${units} value="5"></label><button>${tr("发送测试请求","Send test request")}</button></form>
  <p>${tr("发出申请后，点「刷新记录」。看到 REVIEW_REQUIRED 就去订单区审批。ALLOW 表示已留出积分，DENY_REVOKED 表示已停用。","Refresh after external calls. Review REVIEW_REQUIRED requests under Orders. Approval reserves credits. ALLOW confirms a hold. Revocation returns DENY_REVOKED.")}</p>
  <button id="closeSetup">${tr("已保存或不再需要，关闭配置","Settings saved or no longer needed — close")}</button></aside>
  <aside><h3>${tr("最近活动","Recent activity")}</h3><small>${tr("完整保留 · 外部请求后点刷新","Full history · Refresh after external requests")}</small><div id="events"></div></aside>
  <details><summary>${tr("如何防止绕过？","How do I prevent bypasses?")}</summary>${tr("真实部署需撤销旧服务密钥、移除其他付款工具、隔离签名服务并限制直连。仅配置 n8n 无法阻止其他付款渠道。","For a live deployment, revoke old service keys, remove other payment methods, isolate signing and restrict direct connections. Configuring n8n alone cannot block other payment channels.")}</details>
  <footer>Gamma Exit　/　Eettsor · Ethan</footer></main>`

by('root').innerHTML = screen()
const inspection=inspectionPanel(by('inspection'),add)
// Track only the static template nodes. Never replace inputs or one-time credentials.
const staticNodes = element => {
  const walker=document.createTreeWalker(element,NodeFilter.SHOW_TEXT)
  const nodes=[]
  while(walker.nextNode()) nodes.push(walker.currentNode)
  return nodes
}
const originals=staticNodes(by('root'))
let snapshot, connectedName, feedback=()=>''
function translate(){
  const template=document.createElement('template')
  template.innerHTML=screen()
  staticNodes(template.content).forEach((node,i)=>{ originals[i].data=node.data })
  create.elements.agent.placeholder=template.content.querySelector('[name=agent]').placeholder
  timerText()
  if(snapshot) render(snapshot)
  inspection.paint()
  if(!setup.hidden){
    by('agentName').textContent=tr('接入 ','Connect ')+connectedName
    if(!test.hidden)by('fields').querySelectorAll('label')[2].firstChild.data=tr('请求体','Request body')
    by('fields').querySelectorAll('button').forEach(btn=>btn.textContent=tr('复制','Copy'))
  }
  by('notice').textContent=feedback()
  languageButton(translate)
}
function add(parent, tag, text = '', cls = '') {
  const node = document.createElement(tag)
  node.textContent = text
  node.className = cls
  return parent.appendChild(node)
}
function action(row, text, body) {
  add(row, 'button', text).onclick = () => run(body)
}
function show(id, items, empty, render) {
  const box = by(id)
  box.textContent = items.length ? '' : empty
  const pages=Math.ceil(items.length/12)
  const current=Math.max(0,Math.min(Number(box.dataset.page||0),pages-1))
  const list=id==='stats'?items:items.slice(current*12,current*12+12)
  for(const item of list) render(add(box,'div','','title'),item)
  if(pages>1) {
    const bar=add(box,'nav')
    const go=n=>{ box.dataset.page=n; show(id,items,empty,render) }
    if(current) add(bar,'button',tr('上一页','Previous')).onclick=()=>go(current-1)
    add(bar,'small',(current+1)+' / '+pages+' · '+items.length)
    if(current+1<pages) add(bar,'button',tr('下一页','Next')).onclick=()=>go(current+1)
  }
}
const selected=new Set()
let manualStart=0, measuredSeconds=0
function timerText(){
  by('clock').textContent=(manualStart?tr('结束计时','Stop timer'):tr('记录人工时间','Time manual work'))+' · '+measuredSeconds.toFixed(1)+' s'
}
by('clock').onclick=()=>{
  if(manualStart){
    measuredSeconds+=(performance.now()-manualStart)/1000
    manualStart=0
  }else manualStart=performance.now()
  timerText()
}
function render({agents, orders, requests=[], events, remaining, budget, successor, frozen}) {
  by('budget').hidden=agents.length>0||view==='personal'
  for(const id of selected)if(!agents.some(a=>a.id===id&&!a.revoked))selected.delete(id)
  const parent=by('create').elements.parent, previous=parent.value
  parent.replaceChildren(new Option(tr('工作区所有者','Workspace owner'),''))
  for(const a of agents)if(!a.revoked&&!a.paused&&a.role!=='review')parent.add(new Option(a.name,a.id))
  if([...parent.options].some(o=>o.value===previous))parent.value=previous
  function restrictGrant(){
    const f=by('create').elements
    const inherited=agents.find(a=>a.id===parent.value)
    const readOnly=f.role.value==='review'
    f.approval.disabled=readOnly||Boolean(inherited?.approval)
    if(inherited?.approval)f.approval.value='review'
    f.mode.disabled=readOnly
    for(const opt of f.scope.options)opt.disabled=!!(opt.value&&inherited?.scope&&Number(opt.value)!==inherited.scope)
    if(f.scope.selectedOptions[0]?.disabled)f.scope.value=''
  }
  parent.onchange=by('create').elements.role.onchange=restrictGrant
  restrictGrant()
  const holds=orders.filter(o=>['pending','conflict'].includes(o.status)).reduce((n,o)=>n+o.units,0)
  const net=orders.reduce((n,o)=>n+(o.charged||0),0)

  const automatic=orders.filter(o=>o.readyAt&&['settled','released'].includes(o.status)).length
  const active = agents.filter(a => !a.revoked&&!a.paused)
  const owner=tr('工作区所有者','Workspace owner')
  const name = id => agents.find(a => a.id === id)?.name ?? (id==='owner'?owner:tr('未知','Unknown'))
  show('stats', [[tr('待审批','Awaiting approval'),requests.filter(r=>r.status==='waiting').length],[tr("已授权","Authorised"),active.length],[tr("可用积分","Available credits"),frozen?0:(remaining??budget)],[tr("自动核账率","Auto-reconciled"),orders.length?(100*automatic/orders.length).toFixed(1)+"%":"—"],
    [tr("待核对订单","Orders awaiting review"),orders.filter(o=>o.status==='pending').length],[tr("已结","Settled"),net],[tr(...review.held),holds],[tr('总预算','Budget'),budget],[tr('异常','Exceptions'),orders.filter(o=>o.status==='conflict').length],[tr("近期拦截" ,"Recently blocked"),events.filter(e=>e.event.startsWith('DENY')).length]], '', (row,[k,v])=>{
    add(row,'small',k)
    add(row,'h2',v)
  })
  show('agents', agents, tr("请先设置名称和积分上限。","Set a name and a credit limit first."), (row,a)=>{
    if(!a.revoked){
      const cb=add(row,'input')
      cb.type='checkbox'
      cb.checked=selected.has(a.id)
      cb.setAttribute('aria-label',a.name)
      cb.onchange=()=>cb.checked?selected.add(a.id):selected.delete(a.id)
    }
    add(row,'b',(a.parent?name(a.parent)+' → ':'')+a.name)
    add(row,'small',[(a.scope?'SN'+a.scope:tr('全部服务','All services')),a.role==='review'?tr('只能查账','Review only'):tr('可消费','Spending'),a.approval&&a.role!=='review'?tr('逐笔审批','Approval required'):'',a.paused?labels.PAUSE:'',!a.revoked&&!a.paused&&successor===a.id?tr('指定查账人','Successor'):'',a.stoppedAt?tr('外部撤权未核实','Remote revocation unverified'):''].filter(Boolean).join(' · '))
    if(!a.revoked&&!a.paused){
      action(row,tr('暂停分支','Pause branch'),{action:'pause',agent:a.id})
      action(row,tr('让它查旧账','Set successor'),{action:'successor',agent:a.id})
    }
    add(row,'small',a.revoked ? tr("已停用","Revoked") : tr("可用 ","Available: ")+a.spendable+' / '+a.limit+tr(" 积分"," credits"))
    if (!a.revoked) action(row, tr("停用 Agent","Revoke access"), {action:'revoke',agent:a.id})
  })
  show('requests',requests.filter(r=>r.status==='waiting'),'',(row,r)=>{
    add(row,'b',tr('待审批 · ','Awaiting approval · ')+name(r.origin)+' · '+r.provider+' · '+r.order+' · '+r.units+tr(' 积分',' credits'))
    const target={agent:r.origin,requestId:r.id,order:r.order,netuid:r.netuid}
    if(agents.find(a=>a.id===r.origin)?.spendable>=r.units)
      action(row,tr(...review.approve(r.units)),{...target,action:'approve'})
    else add(row,'small',tr('当前额度不足，暂时无法批准。','Insufficient credits to approve.'))
    action(row,tr('拒绝','Reject'),{...target,action:'reject'})
  })
  show('orders', orders, tr("同意申请后，在这里查账。","Orders with reserved credits will appear here after a test request."), (row,o)=>{
    const {order,handler:agent,receipt,netuid,provider,serviceHotkey} = o
    const target = {order,netuid,serviceHotkey}
    add(row,'b',(netuid ? 'SN'+netuid+' '+provider : 'Legacy')+' · '+order+' · '+o.units+tr(" 积分"," credits"))
    add(row,'small',tr("原授权 ","Original authorisation: ")+name(o.origin)+tr(" / 跟进 "," / Handled by ")+name(agent)+' · '+labels[o.status])
    if(o.at)add(row,'small',new Date(o.at).toLocaleString(tr('zh-CN','en-GB')))
    if(o.history?.length)add(row,'small',tr('交接路径 · ','Transfer history · ')+[name(o.origin),...o.history.map(h=>name(h.handler))].join(' → '))
    if(o.nextCheck&&o.status==='pending')add(row,'small',tr('下次核对 · ','Next check · ')+new Date(o.nextCheck).toLocaleTimeString(tr('zh-CN','en-GB')))
    add(row,'button',tr('检查交接','Inspect handover')).onclick=()=>inspection.open(target)
    if (o.status !== 'pending') return
    const eligible=active.filter(a=>a.scope==null||a.scope===netuid)
    if (agent==='owner'&&eligible.length) {
      const pick=add(row,'select')
      pick.setAttribute('aria-label',tr('查账人','Successor'))
      for(const a of eligible)pick.add(new Option(a.name,a.id))
      add(row,'button',tr('交接','Transfer')).onclick=()=>run({action:'transfer',agent:pick.value,...target})
    }
    if(o.readyAt) {add(row,'small',tr('自动查询中 · ','Automatic lookup · ')+(o.checks||0));return}
    if (receipt) action(row,tr("确认账单 · 扣 ","Apply simulated receipt · charge ")+receipt.charged+tr(" 分"," credits"),{action:receipt.charged?'settled':'released',agent,...target,receipt:receipt.id})
    else for (const charged of [o.units,0]) action(row,tr("模拟账单 · 扣 ","Simulate receipt · charge ")+charged+tr(" 分"," credits"),{action:'receipt',agent,...target,charged})
  })
  show('events',events,tr("暂无活动","No activity yet"),(row,e)=>{
    add(row,'b',[e.actorId==='owner'||(!e.actorId&&e.agent==='企业')?owner:e.agent,labels[e.event]||e.event,e.netuid && 'SN'+e.netuid,e.order].filter(Boolean).join(' · '))
    add(row,'small',new Date(e.at).toLocaleTimeString(tr('zh-CN','en-GB')))
  })
}

const test = by('test'), create = by('create'), setup = by('setup')
if(new URL(location.href).searchParams.get('approval')==='1') create.elements.approval.value='review'
const payload = () => ({netuid:Number(test.elements.netuid.value),order:test.elements.order.value,units:test.elements.units.valueAsNumber})
function configure(agent, secret) {
  connectedName=agent.name; setup.hidden = false
  by('agentName').textContent = tr("接入 ","Connect ")+agent.name
  test.elements.netuid.value=String(agent.scope??services[0].netuid)
  test.elements.units.value=Math.min(5,agent.limit)
  test.elements.order.value = 'job-'+crypto.randomUUID().slice(0,8)
  for (const [key,value] of [['URL',location.origin+'/api/gateway'],['X-Agent-Key',secret],[tr("请求体","Request body"),'']]) {
    const row = add(by('fields'),'div','','actions')
    const field = add(add(row,'label',key),'input')
    field.readOnly = true
    field.value = value
    field.onfocus = () => field.select()
    const copy = add(row,'button',tr("复制","Copy"))
    copy.onclick = async () => {
      try { await navigator.clipboard.writeText(field.value); copy.textContent=tr("已复制","Copied") }
      catch { field.select(); copy.textContent=tr("请手动复制","Copy manually") }
    }
    if (!value) test.oninput = () => { field.value=JSON.stringify(payload()); copy.textContent=tr("复制","Copy") }
  }
  test.oninput()
  test.onsubmit = e => { e.preventDefault(); run(payload(),secret) }
  by('closeSetup').onclick = () => {
    setup.hidden = true
    by('batchKeys').textContent=''
    by('batchKeys').hidden=true
    test.hidden=false
    by('fields').replaceChildren()
    test.onsubmit = test.oninput = null
    by('authorize').disabled = false
    create.elements.agent.focus()
  }
  setup.scrollIntoView({block:'nearest'})
}

async function request(body, key) {
  const headers = {'Content-Type':'application/json'}
  if (key) headers['X-Agent-Key'] = key
  const response = await fetch(key ? '/api/gateway' : '/api/workspace', body ? {method:'POST',headers,body:JSON.stringify(body)} : {})
  const data = await response.json()
  if (!response.ok) throw Error(data.error)
  return data
}
let busy = false, changes, refreshPending=false
async function run(body,key) {
  if (busy) return
  busy = true
  const notice = by('notice')
  feedback=()=>tr("正在同步…","Syncing…")
  notice.textContent=feedback()
  by('workspace').inert = true
  try {
    const data = await request(body,key)
    const {secret,issued,...safe}=data
    const previous=snapshot
    snapshot=key ? await request() : safe
    // A polling pass can finish an automatic bill. Notify other views only on change.
    if(body||previous&&JSON.stringify(previous.orders)!==JSON.stringify(snapshot.orders))
      changes?.postMessage('gateway')
    inspection.update(snapshot,new Date().toISOString())
    if(body?.action==='retire')selected.clear()
    render(snapshot)
    if (data.secret) { create.elements.agent.value=''; configure(data.agents.at(-1),data.secret) }
    if(issued){
      configure(data.agents.at(-1),'')
      test.hidden=true
      by('fields').replaceChildren()
      by('batchKeys').hidden=false
      by('batchKeys').textContent=issued.map(a=>a.name+'  '+a.secret).join('\n')
    }
    const event = data.decision || body?.action
    feedback=()=>event ? event+' · '+(labels[event] || labels[event.toUpperCase()]||event) : tr("已同步","Synced")
  } catch (e) { feedback=()=>labels[e.message] || tr("请刷新状态后重试","Refresh and try again") }
  finally {
    notice.textContent=feedback()
    busy = false
    by('workspace').inert = false
    by('authorize').disabled = !setup.hidden
    if(refreshPending){refreshPending=false;run()}
  }
}
by('refresh').onclick = () => run()
create.onsubmit = e => {
  e.preventDefault()
  const f=create.elements
  if (setup.hidden) run({action:f.count.valueAsNumber>1?'batch':'create',count:f.count.valueAsNumber,parent:f.parent.value,role:f.role.value,scope:Number(f.scope.value)||null,name:create.elements.agent.value,units:create.elements.units.valueAsNumber,lifetime:create.elements.lifetime.valueAsNumber,approval:f.approval.value==="review",automatic:create.elements.mode.value==="auto"})
}
// The standalone example never opens or advances a workspace session.
function showExample() {
  by('root').innerHTML='<header><a class="project-name" href="/">Gamma Exit</a><nav><a href="/deck"></a><a href="/workspace"></a></nav></header><main id="workspace" class="sample-page"><small>V17.0　/　SN34 · YUGOS</small><h1></h1><p></p><div id="inspection"></div></main>'
  const panel=inspectionPanel(by('inspection'),add,true)
  const at=Date.parse('2026-12-01T10:00:00Z')
  const order='sample-01'
  panel.update({
    agents:[{id:'A',name:'Agent A',revoked:true},{id:'B',name:'Agent B',role:'review'}],
    orders:[{...services.find(s=>s.netuid===34),order,at,origin:'A',handler:'B',units:5,status:'pending',
      history:[{previous:'A',handler:'B',at:at+60000}]}]
  },new Date().toISOString())
  panel.open({order,netuid:34})
  function redraw() {
    document.querySelector('header nav a:first-child').textContent=tr('演示文稿','Demo deck')
    document.querySelector('header nav a:nth-child(2)').textContent=tr('打开工作区','Open workspace')
    document.querySelector('h1').textContent=tr('B 接手了吗？','Has B accepted the order?')
    document.querySelector('main > p').textContent=tr('独立模拟样本。A 的本地权限已撤，B 已被指定。检查只读取下方示例，不访问你的工作区。','Standalone simulation. A lost local access and B was assigned. This check reads only the sample and leaves your workspace untouched.')
    panel.paint()
    languageButton(redraw)
  }
  redraw()
}

by('export').onclick=()=>{
  if(!snapshot)return
  const {secret, ...report}=snapshot
  report.manualSeconds=measuredSeconds+(manualStart?(performance.now()-manualStart)/1000:0)
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(report)],{type:'application/json'}))
  a.download='workspace.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
setInterval(()=>{
  if(!busy&&snapshot?.orders.some(o=>o.readyAt&&o.status==='pending')) run()
},2000)

by('budget').onsubmit=e=>{e.preventDefault();run({action:'budget',units:e.target.elements.units.valueAsNumber})}
by('retire').onclick=()=>{
  if(selected.size&&confirm(tr('确定要停用选中的 Agent 和它们的所有下级吗？','Revoke the selected grants and all dependent branches?')))run({action:'retire',ids:[...selected]})
}
if (new URL(location.href).searchParams.get('example')==='1') showExample()
else {
  languageButton(translate)
  run()
  if(typeof BroadcastChannel==='function'){
    changes=new BroadcastChannel('gamma-workspace')
    changes.onmessage=({data})=>{
      if(data!=='gateway')return
      if(busy)refreshPending=true
      else run()
    }
  }
}
