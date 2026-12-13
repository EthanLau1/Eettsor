if (location.hash === '#demo') location.replace('/audit')
const by = id => document.getElementById(id)
const labels = {
  CREATE:'已授权', REVOKE:'已撤权', ALLOW:'已预留', DENY_REVOKED:'撤权拦截', DENY_LIMIT:'额度或订单数超限',
  DENY_DUPLICATE:'订单冲突', REPLAY:'重复请求，未新增预留', transfer:'已交接', released:'已释放', settled:'已结算',
  NAME_TAKEN:'名称已存在，请换一个名称', RETRY:'状态有变，请刷新重试', INVALID_AGENT:'请检查名称、额度，最多 12 个 Agent',
  receipt:'已生成模拟回执', SESSION_EXPIRED:'会话过期，请刷新页面', pending:'待核对', INVALID_ORDER:'请检查单号与积分'
}
const units = '<input name="units" type="number" min="1" max="1000000" required'
by('root').innerHTML = `<header><a href="/" class="brand">Γ <span>Gamma Exit</span></a>
  <nav><a href="/">双单交接</a><a href="/audit">签名演练</a><a href="/deck">查看演示</a></nav></header>
  <main id="workspace"><small>BITTENSOR　/　SN34 YUGOS　·　测试工作区</small>
  <div class="title"><h1>Agent 权限管理</h1><button id="refresh">刷新记录</button></div>
  <p>仅用测试积分，当前浏览器保留 24 小时。不连接钱包或真实服务。撤权后未结订单由企业接管。</p>
  <section class="stats" id="stats"></section><output id="notice" role="status"></output>
  <section><aside><small>01　权限</small><h3>我的 Agent</h3><div id="agents"></div>
  <form id="create"><label>Agent 名称<input name="agent" required maxlength="32" placeholder="例如 n8n 翻译助手"></label>
  <label>积分上限${units} value="100"></label><button id="authorize">添加并授权</button></form>
  <p>仅展示一次沙盒密钥。请保存至 n8n 凭据，切勿输入钱包密钥。</p></aside>
  <aside><small>02　核账</small><h3>订单与交接</h3><div id="orders"></div></aside></section>
  <aside id="setup" hidden><h3 id="agentName"></h3>
  <p>在 n8n 的 AI Agent 中添加 HTTP Request 工具，方法选 POST。认证选 Generic Credential Type → Header Auth。</p>
  <div id="fields"></div><p>开启 Send Body，选择 JSON → Using JSON。新订单换单号，重试沿用原值。</p>
  <form id="test"><label>业务单号<input name="order" required maxlength="64" pattern="[a-zA-Z0-9_\\-]+"></label>
  <label>申请积分${units} value="5"></label><button>发送测试请求</button></form>
  <p>外部调用后点「刷新记录」。ALLOW 表示新预留成功，撤权后再发应返回 DENY_REVOKED。</p>
  <button id="closeSetup">已保存或不再需要，关闭配置</button></aside>
  <aside><h3>最近活动</h3><small>保留最近 60 条 · 外部请求后点刷新</small><div id="events"></div></aside>
  <details><summary>如何防止绕过？</summary>真实部署需撤销旧服务密钥、移除其他付款工具、隔离签名服务并限制直连。仅配置 n8n 无法阻止其他付款渠道。</details>
  <footer>Gamma Exit　/　Eettsor · Ethan</footer></main>`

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
  const name = id => agents.find(a => a.id === id)?.name ?? '企业'
  show('stats', [['已授权',active.length],['可用积分',active.reduce((n,a)=>n+a.left,0)],
    ['待核对订单',orders.filter(o=>o.status==='pending').length],['近期拦截',events.filter(e=>e.event.startsWith('DENY')).length]], '', (row,[k,v])=>{
    add(row,'small',k)
    add(row,'h2',v)
  })
  show('agents', agents, '请先设置名称和积分上限。', (row,a)=>{
    add(row,'b',a.name)
    add(row,'small',a.revoked ? '已撤权' : '可用 '+a.left+' / '+a.limit+' 积分')
    if (!a.revoked) action(row, '撤销权限', {action:'revoke',agent:a.id})
  })
  show('orders', orders, '发送测试请求后，预留订单将出现在这里。', (row,o)=>{
    const {order,handler:agent,receipt} = o
    add(row,'b',order+' · '+o.units+' 积分')
    add(row,'small','原授权 '+name(o.origin)+' / 跟进 '+name(agent)+' · '+labels[o.status])
    if (o.status !== 'pending') return
    if (agent === 'owner') for (const a of active) action(row,'交给 '+a.name+' 跟进',{action:'transfer',agent:a.id,order})
    if (receipt) action(row,'按模拟回执核销 · 扣 '+receipt.charged+' 分',{action:receipt.charged?'settled':'released',agent,order,receipt:receipt.id})
    else for (const charged of [o.units,0]) action(row,'模拟回执 · 扣 '+charged+' 分',{action:'receipt',agent,order,charged})
  })
  show('events',events,'暂无活动',(row,e)=>{
    add(row,'b',[e.agent,labels[e.event],e.order].filter(Boolean).join(' · '))
    add(row,'small',new Date(e.at).toLocaleTimeString())
  })
}

const test = by('test'), create = by('create'), setup = by('setup')
const payload = () => ({order:test.elements.order.value,units:test.elements.units.valueAsNumber})
function configure(agent, secret) {
  setup.hidden = false
  by('agentName').textContent = '接入 '+agent.name
  test.elements.order.value = 'job-'+crypto.randomUUID().slice(0,8)
  for (const [key,value] of [['URL',location.origin+'/api/gateway'],['X-Agent-Key',secret],['请求体','']]) {
    const row = add(by('fields'),'div','','actions')
    const field = add(add(row,'label',key),'input')
    field.readOnly = true
    field.value = value
    field.onfocus = () => field.select()
    const copy = add(row,'button','复制')
    copy.onclick = async () => {
      try { await navigator.clipboard.writeText(field.value); copy.textContent='已复制' }
      catch { field.select(); copy.textContent='请手动复制' }
    }
    if (!value) test.oninput = () => { field.value=JSON.stringify(payload()); copy.textContent='复制' }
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
  if (!response.ok) throw Error(labels[data.error] || '请刷新状态后重试')
  return data
}
let busy = false
async function run(body,key) {
  if (busy) return
  busy = true
  const notice = by('notice')
  notice.textContent = '正在同步…'
  by('workspace').inert = true
  try {
    const data = await request(body,key)
    render(key ? await request() : data)
    if (data.secret) { create.elements.agent.value=''; configure(data.agents.at(-1),data.secret) }
    const event = data.decision || body?.action
    notice.textContent = event ? event+' · '+(labels[event] || labels[event.toUpperCase()]) : '已同步'
  } catch (e) { notice.textContent = e.message }
  finally {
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
run()
