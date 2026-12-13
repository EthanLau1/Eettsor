import { services } from "../app/services.js"
import {tr,languageButton,route} from './language.js'
if (location.hash === '#demo') location.replace(route('/audit'))
const by = id => document.getElementById(id)
const labels = {
  get SERVICE_REQUIRED(){return tr("该单号已有不同范围的记录，请核对子网或更换新单号","Check the subnet or use a new ID for a new order")},
  get CREATE(){return tr("已授权","Authorised")}, get REVOKE(){return tr("已撤权","Revoked")}, get ALLOW(){return tr("已预留","Reserved")}, get DENY_REVOKED(){return tr("撤权拦截","Blocked after revocation")}, get DENY_LIMIT(){return tr("额度或订单数超限","Credit or order limit exceeded")},
  get DENY_DUPLICATE(){return tr("订单冲突","Order conflict")}, get REPLAY(){return tr("重复请求，未新增预留","Repeat request, no further credits reserved")}, get transfer(){return tr("已交接","Handed over")}, get released(){return tr("已释放","Released")}, get settled(){return tr("已结算","Settled")},
  get NAME_TAKEN(){return tr("名称已存在，请换一个名称","Name already in use. Choose another.")}, get RETRY(){return tr("状态有变，请刷新重试","Records changed. Refresh and try again.")}, get INVALID_AGENT(){return tr("请检查名称、额度，最多 12 个 Agent","Check the name and limit. Up to 12 agents allowed.")},
  get receipt(){return tr("已生成模拟回执","Simulated receipt created")}, get SESSION_EXPIRED(){return tr("会话过期，请刷新页面","Session expired. Refresh the page.")}, get pending(){return tr("待核对","Pending review")}, get INVALID_ORDER(){return tr("请检查单号与积分","Check the order ID and credits")}
}
const units = '<input name="units" type="number" min="1" max="1000000" required'
const screen = () => `<header><a href="/" class="brand">Γ <span>Gamma Exit</span></a>
  <nav><a href="/">${tr("双单交接","Two orders")}</a><a href="/audit">${tr("签名演练","Signature demo")}</a><a href="/deck">${tr("查看演示","View demo")}</a></nav></header>
  <main id="workspace"><small>BITTENSOR　/　SN34 · SN64 · SN51　·　${tr("测试工作区","Test workspace")}</small>
  <div class="title"><h1>${tr("Agent 权限管理","Agent permissions")}</h1><button id="refresh">${tr("刷新记录","Refresh records")}</button></div>
  <p>${tr("仅用测试积分，当前浏览器保留 24 小时。不连接钱包或真实服务。撤权后未结订单由企业接管。","Test credits only. This session lasts 24 hours in this browser. No wallet or live service is connected. The organisation takes over outstanding orders when access is revoked.")}</p>
  <section class="stats" id="stats"></section><output id="notice" role="status"></output>
  <section><aside><small>01　${tr("权限","Permissions")}</small><h3>${tr("我的 Agent","My agents")}</h3><div id="agents"></div>
  <form id="create"><label>${tr("Agent 名称","Agent name")}<input name="agent" required maxlength="32" placeholder="${tr("例如 n8n 翻译助手","e.g. n8n translator")}"></label>
  <label>${tr("积分上限","Credit limit")}${units} value="100"></label><button id="authorize">${tr("添加并授权","Add and authorise")}</button></form>
  <p>${tr("仅展示一次沙盒密钥。请保存至 n8n 凭据，切勿输入钱包密钥。","The sandbox key is shown only once. Save it in your n8n credentials. Never enter a wallet key.")}</p></aside>
  <aside><small>02　${tr("核账","Reconciliation")}</small><h3>${tr("订单与交接","Orders and handovers")}</h3><div id="orders"></div></aside></section>
  <aside id="setup" hidden><h3 id="agentName"></h3>
  <p>${tr("在 n8n 的 AI Agent 中添加 HTTP Request 工具，方法选 POST。认证选 Generic Credential Type → Header Auth。","Add an HTTP Request tool to your n8n AI Agent. Set the method to POST and authentication to Generic Credential Type → Header Auth.")}</p>
  <div id="fields"></div><p>${tr("开启 Send Body，选择 JSON → Using JSON。新订单换单号，重试沿用原值。","Enable Send Body and select JSON → Using JSON. Use a new order ID for each order and reuse it for retries.")}</p>
  <form id="test"><label>${tr("子网服务","Subnet service")}<select name="netuid">${services.map(s=>`<option value="${s.netuid}">SN${s.netuid} · ${s.provider}</option>`).join('')}</select></label><label>${tr("业务单号","Order ID")}<input name="order" required maxlength="64" pattern="[a-zA-Z0-9_\\-]+"></label>
  <label>${tr("申请积分","Credits requested")}${units} value="5"></label><button>${tr("发送测试请求","Send test request")}</button></form>
  <p>${tr("外部调用后点「刷新记录」。ALLOW 表示新预留成功，撤权后再发应返回 DENY_REVOKED。","Click Refresh records after an external request. ALLOW confirms a new reservation. After revocation, expect DENY_REVOKED.")}</p>
  <button id="closeSetup">${tr("已保存或不再需要，关闭配置","Settings saved or no longer needed — close")}</button></aside>
  <aside><h3>${tr("最近活动","Recent activity")}</h3><small>${tr("保留最近 60 条 · 外部请求后点刷新","Last 60 events · Refresh after external requests")}</small><div id="events"></div></aside>
  <details><summary>${tr("如何防止绕过？","How do I prevent bypasses?")}</summary>${tr("真实部署需撤销旧服务密钥、移除其他付款工具、隔离签名服务并限制直连。仅配置 n8n 无法阻止其他付款渠道。","For a live deployment, revoke old service keys, remove other payment methods, isolate signing and restrict direct connections. Configuring n8n alone cannot block other payment channels.")}</details>
  <footer>Gamma Exit　/　Eettsor · Ethan</footer></main>`

by('root').innerHTML = screen()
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
  if(snapshot) render(snapshot)
  if(!setup.hidden){
    by('agentName').textContent=tr('接入 ','Connect ')+connectedName
    by('fields').querySelectorAll('label')[2].firstChild.data=tr('请求体','Request body')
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
  for (const item of items) render(add(box, 'div', '', 'title'), item)
}
function render({agents, orders, events}) {
  const active = agents.filter(a => !a.revoked)
  const name = id => agents.find(a => a.id === id)?.name ?? tr("企业","Organisation")
  show('stats', [[tr("已授权","Authorised"),active.length],[tr("可用积分","Available credits"),active.reduce((n,a)=>n+a.left,0)],
    [tr("待核对订单","Orders awaiting review"),orders.filter(o=>o.status==='pending').length],[tr("近期拦截","Recently blocked"),events.filter(e=>e.event.startsWith('DENY')).length]], '', (row,[k,v])=>{
    add(row,'small',k)
    add(row,'h2',v)
  })
  show('agents', agents, tr("请先设置名称和积分上限。","Set a name and a credit limit first."), (row,a)=>{
    add(row,'b',a.name)
    add(row,'small',a.revoked ? tr("已撤权","Revoked") : tr("可用 ","Available: ")+a.left+' / '+a.limit+tr(" 积分"," credits"))
    if (!a.revoked) action(row, tr("撤销权限","Revoke access"), {action:'revoke',agent:a.id})
  })
  show('orders', orders, tr("发送测试请求后，预留订单将出现在这里。","Orders with reserved credits will appear here after a test request."), (row,o)=>{
    const {order,handler:agent,receipt,netuid,provider,serviceHotkey} = o
    const target = {order,netuid,serviceHotkey}
    add(row,'b',(netuid ? 'SN'+netuid+' '+provider : 'Legacy')+' · '+order+' · '+o.units+tr(" 积分"," credits"))
    add(row,'small',tr("原授权 ","Original authorisation: ")+name(o.origin)+tr(" / 跟进 "," / Handled by ")+name(agent)+' · '+labels[o.status])
    if (o.status !== 'pending') return
    if (agent === 'owner') for (const a of active) action(row,tr("交给 ","Hand over to ")+a.name+tr(" 跟进",""),{action:'transfer',agent:a.id,...target})
    if (receipt) action(row,tr("按模拟回执核销 · 扣 ","Apply simulated receipt · charge ")+receipt.charged+tr(" 分"," credits"),{action:receipt.charged?'settled':'released',agent,...target,receipt:receipt.id})
    else for (const charged of [o.units,0]) action(row,tr("模拟回执 · 扣 ","Simulate receipt · charge ")+charged+tr(" 分"," credits"),{action:'receipt',agent,...target,charged})
  })
  show('events',events,tr("暂无活动","No activity yet"),(row,e)=>{
    add(row,'b',[e.agent,labels[e.event],e.netuid && 'SN'+e.netuid,e.order].filter(Boolean).join(' · '))
    add(row,'small',new Date(e.at).toLocaleTimeString(tr('zh-CN','en-GB')))
  })
}

const test = by('test'), create = by('create'), setup = by('setup')
const payload = () => ({netuid:Number(test.elements.netuid.value),order:test.elements.order.value,units:test.elements.units.valueAsNumber})
function configure(agent, secret) {
  connectedName=agent.name; setup.hidden = false
  by('agentName').textContent = tr("接入 ","Connect ")+agent.name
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
let busy = false
async function run(body,key) {
  if (busy) return
  busy = true
  const notice = by('notice')
  feedback=()=>tr("正在同步…","Syncing…")
  notice.textContent=feedback()
  by('workspace').inert = true
  try {
    const data = await request(body,key)
    snapshot=key ? await request() : data
    render(snapshot)
    if (data.secret) { create.elements.agent.value=''; configure(data.agents.at(-1),data.secret) }
    const event = data.decision || body?.action
    feedback=()=>event ? event+' · '+(labels[event] || labels[event.toUpperCase()]) : tr("已同步","Synced")
  } catch (e) { feedback=()=>labels[e.message] || tr("请刷新状态后重试","Refresh and try again") }
  finally {
    notice.textContent=feedback()
    busy = false
    by('workspace').inert = false
    by('authorize').disabled = !setup.hidden
  }
}
by('refresh').onclick = () => run()
create.onsubmit = e => {
  e.preventDefault()
  if (setup.hidden) run({action:'create',name:create.elements.agent.value,units:create.elements.units.valueAsNumber})
}
languageButton(translate)
run()
