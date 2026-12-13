import React, { useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Download,
  RotateCw,
  ArrowRightLeft,
  Check,
  KeyRound,
  NotebookText,
  ShieldCheck,
  ShieldAlert,
  X,
  Info,
  ChevronRight,
  ExternalLink,
} from 'lucide-react'
import { messages, scenarios, statuses, money, when, names } from './labels.js'

const q = (id) => '/api/handoffs/' + id
async function call(path, body, id) {
  const response = await fetch(
    path,
    body
      ? {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': crypto.randomUUID(),
            ...(id ? { 'X-Handoff': id } : {}),
          },
          body: JSON.stringify(body),
        }
      : { cache: 'no-store' },
  )
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'SERVICE_ERROR')
  return data
}
function Avatar({ a }) {
  return (
    <svg className={'portrait ' + (a ? 'orange' : 'blue')} viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="50" fill="var(--light)" />
      <g fill="currentColor">
        <path d="M43 15h4v4h6v-4h4v5h-5v8h-4v-8h-5zM19 40h6v13h-6zM75 40h6v13h-6zM43 59h14v6h9v8H34v-8h9zM25 73h9v9h-9zM66 73h9v9h-9z" />
        <rect x="29" y="28" width="42" height="29" rx="4" />
      </g>
      <path d="M37 37h9v10h-9zM54 37h9v10h-9z" fill="white" />
    </svg>
  )
}
function Agent({ a, s }) {
  const status = a
    ? s.revoked
      ? '已撤销'
      : '当前授权'
    : s.risk || s.ledger.frozen
      ? '支出冻结'
      : s.allowance
        ? '已获授权'
        : s.accepted
          ? '已接收待办'
          : s.declined
            ? '已拒收'
            : '待接收'
  return (
    <div className="agent">
      <Avatar a={a} />
      <div>
        <h3>Agent {a ? 'A' : 'B'}</h3>
        <p className={'identity ' + ((a ? !s.revoked : s.accepted) ? 'ok' : '')}>
          <i />
          {status}
        </p>
        <code>
          {a ? '原始委托 · v1' : s.allowance ? '可用 ' + money(s.capRemaining) : '接替委托 · v2'}
        </code>
      </div>
    </div>
  )
}
function Modal({ title, children, close }) {
  const ref = useRef()
  useEffect(() => {
    const d = ref.current
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="modal">
        <div className="row">
          <h2>{title}</h2>
          <button aria-label="关闭" onClick={close}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
function Handover({ s, run, busy, setModal, scene }) {
  const order = s.ledger.orders[0]
  const stage = !s.revoked ? 0 : !s.accepted ? 1 : 2
  const blocked = s.risk || s.ledger.frozen
  const closed =
    s.closed && s.allowance > 0 && s.ledger.orders.some((o) => o.owner === 'B' && o.status === 'settled')
  let title, detail, btn, action, secondary
  if (!s.revoked) {
    title = '撤销 A 的调用权限'
    detail = '停止签发新请求。撤销前的超时订单仍需核对，不会自动取消。'
    btn = '撤销权限'
    action = () => run('revoke')
  } else if (!s.attempts) {
    title = '验证旧权限已失效'
    detail = '以 A 的旧委托再次申请签名，检查请求是否在发出前被拒绝。'
    btn = '测试 A 新请求'
    action = () => run('probe-a')
  } else if (!s.accepted) {
    title = s.declined ? '待办暂由负责人保管' : '让 B 接收在途任务'
    detail = 'A 的新请求已被拒绝。B 仅接收跟踪和核账责任，不会自动获得支出额度。'
    btn = 'B 确认接收'
    action = () => run('accept')
    if (!s.declined)
      secondary = (
        <button onClick={() => run('decline')} disabled={busy}>
          拒绝接收
        </button>
      )
  } else if (!order.checks) {
    title = '核对 A 的最后一笔订单'
    detail = '按原业务号查询回执。可在下方切换情景，不会重发旧请求。'
    btn = '核对旧单'
    action = () => run('reconcile', { scenario: scene })
  } else if (blocked) {
    title = '新支出已冻结'
    detail = s.risk
      ? '授权覆盖不完整。保留原账，无法证明所有入口已停用。'
      : '余额不符或额度不足。保留历史记录，请核查差异。'
    btn = '查看审计记录'
    action = () => setModal('audit')
  } else if (!s.allowance) {
    title = '负责人单独授予 B 额度'
    detail = (s.closed ? '旧单已核清。' : '未决费用继续占用预留。') + ' 新额度不会改变旧单的原始授权人。'
    btn = '设置额度'
    action = () => setModal('grant')
  } else if (s.ledger.orders.length === 1) {
    title = '验证 B 的新委托'
    detail = '新单单独预留 $0.002000，模拟完成后按实际费用入账。'
    btn = '用 B 发新单'
    action = () => run('new', { job: 'job-b-1' })
  } else {
    title = s.closed ? '交接已完成，旧单已核清' : 'B 已接管，旧账仍待核'
    detail =
      'B 新单已独立结算。' +
      (s.closed ? '可复核清单或导出交接单。' : '保留争议或未决费用，不能宣告结清。')
    btn = '复核交接单'
    action = () => setModal('review')
  }
  return (
    <section className="panel hand">
      <div className="row head">
        <div className="flex">
          <h2>权限交接</h2>
          <span className="count">0{stage + 1} / 03</span>
        </div>
        <div className="steps">
          {['撤销原权限', '接收待办', '核账与授权'].map((x, i) => (
            <span key={x} className={i <= stage ? 'lit' : ''}>
              <b>{i < stage || closed ? <Check size={14} /> : i + 1}</b>
              {x}
            </span>
          ))}
        </div>
      </div>
      <div className="diagram">
        <Agent a s={s} />
        <div className="connection">
          <div className="connector">
            <span>
              <ArrowRightLeft size={27} />
            </span>
          </div>
          <small>同一企业 hotkey</small>
        </div>
        <Agent s={s} />
      </div>
      <div className={'directive ' + (blocked ? 'warning' : closed ? 'done' : '')}>
        <div>
          <strong>{title}</strong>
          <p>{detail}</p>
        </div>
        <div className="flex">
          {secondary}
          <button className="primary" disabled={busy} onClick={action}>
            {busy ? '处理中…' : btn}
          </button>
        </div>
      </div>
    </section>
  )
}
function Orders({ s, scene, choose, run, busy, setModal }) {
  const current = s.ledger.orders[0]
  const choice = (key) => {
    choose(key)
    if (s.accepted) run('reconcile', { scenario: key })
  }
  return (
    <section className="panel box orders">
      <div className="row">
        <div className="flex">
          <h2>在途任务</h2>
          <span className={'badge ' + (s.closed ? 'green' : '')}>
            {s.pending ? s.pending + ' 待核' : s.closed ? '已核清' : '账户待核'}
          </span>
        </div>
        <div className="scenes" aria-label="回执情景">
          {Object.entries(scenarios)
            .slice(0, 4)
            .map(([k, v]) => (
              <button disabled={busy} key={k} aria-pressed={scene === k} onClick={() => choice(k)}>
                {v}
              </button>
            ))}
        </div>
      </div>
      <table>
        <thead>
          <tr>
            <th>业务编号</th>
            <th>原授权</th>
            <th>处理人</th>
            <th>状态</th>
            <th>已扣费用</th>
          </tr>
        </thead>
        <tbody>
          {s.ledger.orders.map((o) => (
            <tr key={o.id}>
              <td>
                <button className="link" onClick={() => setModal(o.id)}>
                  {o.id}
                  <ChevronRight size={13} />
                </button>
              </td>
              <td>Agent {o.owner}</td>
              <td>{s.accepted ? 'Agent B' : '负责人'}</td>
              <td>
                <span className={'badge ' + (o.status === 'settled' ? 'green' : '')}>
                  {statuses[o.status]}
                </span>
              </td>
              <td>{money(o.charged)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="row fine">
        <span>
          {s.accepted ? '选择情景可重新核对' : '接收后按所选情景核账'} · {current.checks} 次查询
        </span>
        <button className="link" onClick={() => setModal('receipts')}>
          更多情景
          <ChevronRight size={14} />
        </button>
      </div>
    </section>
  )
}
function Balance({ s }) {
  const l = s.ledger
  return (
    <section className="panel box balance">
      <div className="row">
        <h2>账户可用额度</h2>
        <span className="fine">USD · 模拟余额</span>
      </div>
      <div className="amount">{money(s.spendable)}</div>
      <div className="flex bar">
        <progress value={s.spendable} max={l.total} />
        <span>{((s.spendable / l.total) * 100).toFixed(2)}%</span>
      </div>
      <div className="money">
        <span>
          预留 <b>{money(l.hold)}</b>
        </span>
        <span>
          已结算 <b>{money(l.charged)}</b>
        </span>
      </div>
      {(s.risk || l.frozen) && <p className="warn">账面余额 {money(l.available)} · 暂停新支出</p>}
    </section>
  )
}
function Events({ s, full, open }) {
  return (
    <section className="panel box events">
      <div className="row">
        <h2>{full ? '审计记录' : '最近活动'}</h2>
        {!full ? (
          <button className="link" onClick={open}>
            全部记录
            <ChevronRight size={15} />
          </button>
        ) : (
          <small>共 {s.events.length} 条 · 本地时区</small>
        )}
      </div>
      {s.events
        .slice(full ? 0 : -3)
        .reverse()
        .map((e) => (
          <details key={e.n}>
            <summary>
              <span className="eventicon">
                {e.proofs?.length ? <KeyRound size={19} /> : <NotebookText size={18} />}
              </span>
              <div>
                <b>{messages[e.event] || e.event}</b>
                <p>
                  {names[e.actor]} · {e.ref || '交接委托'}
                  {e.proofs?.length ? ' · sr25519 验签通过' : ''}
                </p>
              </div>
              <time>{when(e.at)}</time>
              <ChevronRight size={16} />
            </summary>
            <div className="proof">
              <p>
                事件 #{e.n}　{e.at}　{e.epoch ? '委托代次 ' + e.epoch : ''}
              </p>
              {e.available != null && (
                <p>
                  账面可用 {money(e.available)} · 预留 {money(e.hold)} · 已扣 {money(e.charged)}
                </p>
              )}
              {e.proofs?.map((x) => (
                <div key={x.digest}>
                  <strong>{x.engine}</strong>
                  <code>
                    {x.method} {x.path}
                  </code>
                  <code>SHA-256　{x.digest}</code>
                  <code>Body　{x.body_digest}</code>
                  {x.bound_key === 'local' && <p>幂等键仅在本地关联，不属于签名内容。</p>}
                </div>
              ))}
            </div>
          </details>
        ))}
    </section>
  )
}
function Review({ s, run, busy }) {
  return (
    <section className="panel box review">
      <div className="row">
        <h2>交接复核</h2>
        <span className="count">{s.scores.sender + s.scores.reviewer} / 10 分</span>
      </div>
      <p>按旧单实际状态披露，未决也可得分。清单变更需重审。单人模拟两种角色，无链上奖励。</p>
      <div className="pair">
        <div>
          <h4>提交方 · {s.scores.sender} / 5</h4>
          <p>
            job-1　{statuses[s.ledger.orders[0].status]}　{money(s.ledger.orders[0].charged)}
          </p>
        </div>
        <div>
          <h4>复核方 · {s.scores.reviewer} / 5</h4>
          <p>{s.reviewRecord?.verified ? '账本与申报一致' : '按账本核对关联与金额'}</p>
        </div>
      </div>
      <div className="wrap">
        {[
          ['submit', '如实提交'],
          ['verify', '独立复核'],
          ['omit', '模拟漏报'],
          ['false-clear', '虚假结清'],
          ['self', '尝试自审'],
        ].map(([k, v], i) => (
          <button
            key={k}
            className={i < 2 ? 'accent' : ''}
            disabled={busy || !s.accepted}
            onClick={() => run('review', { mode: k })}
          >
            {v}
          </button>
        ))}
      </div>
      {!s.accepted && <p>请先完成 B 接收。</p>}
    </section>
  )
}
function Audit({ s, run, busy }) {
  const list = [
    ['撤权后 A 获签', s.attempts ? s.signedAfter + ' / ' + s.attempts : '未测试'],
    ['已识别重复回执', s.replays + ' 次'],
    ['未接收的旧单', s.unassigned + ' 笔'],
  ]
  return (
    <>
      <div className="stats panel">
        {list.map(([label, n]) => (
          <div key={label}>
            <small>{label}</small>
            <h3>{n}</h3>
          </div>
        ))}
      </div>
      <Review s={s} run={run} busy={busy} />
      <section className="panel box bounds">
        <h2>撤权覆盖范围</h2>
        <p>本次仅阻止网关签发新请求。原始凭据副本、已签迟到请求和服务端的账外行为无法由此消除。</p>
        <div className="wrap">
          <button disabled={busy} onClick={() => run('probe')}>
            <ShieldCheck size={17} />
            运行三项反例
          </button>
          <button disabled={busy || !s.revoked} onClick={() => run('probe-a')}>
            再次测试 A
          </button>
          <button disabled={busy || s.risk} onClick={() => run('exposure')}>
            <ShieldAlert size={17} />
            模拟原钥外泄并冻结
          </button>
        </div>
        {s.probe && (
          <div className="checks">
            {[
              ['late_valid', '撤销前签出，迟到一秒仍可验过'],
              ['copy_valid', '持原始副本仍可独立签名'],
              ['header_not_signed', '改动幂等头不影响验签'],
            ].map(([k, v]) => (
              <p key={k}>
                {s.probe[k] ? '已复现' : '未复现'} · {v}
              </p>
            ))}
          </div>
        )}
      </section>
      <Events s={s} full />
    </>
  )
}
function Connect({ s }) {
  const [url, setUrl] = useState('')
  const [note, setNote] = useState('')
  async function check() {
    try {
      let target = url
      if (!target) {
        const res = await fetch('/api/demo/connect', {
          method: 'POST', body: '{}',
          headers: { 'Content-Type': 'application/json', 'X-Handoff': s.id, 'Idempotency-Key': crypto.randomUUID() },
        })
        if (!res.ok) throw Error()
        target = location.origin + (await res.json()).path
        setUrl(target)
      }
      const result = await fetch(target)
      if (!result.ok) throw Error()
      setNote((await result.json()).decision === 'ALLOW' ? 'ALLOW · A 可申请' : 'DENY · A 已被拦截')
    } catch {
      setNote('未能验证，请刷新重试。链接过期后请重新开始演练。')
    }
  }
  return (
    <details className="connect" open={location.hash === '#connect' || undefined}>
      <summary>接入已有 Agent · 用 n8n 测试权限</summary>
      <p>把你的翻译助手当作 A。这里仅查询模拟权限，不发订单、不扣款，无需钱包。</p>
      <b>1　生成只读测试地址</b>
      <p>地址有效 15 分钟，持有者只能查看允许或拒绝。重新开始后请换新地址。</p>
      <button onClick={check}>{url ? '再测一次' : '生成地址并测试'}</button>
      <strong role="status"> {note}</strong>
      {url && <div><input aria-label="测试地址" readOnly value={url} onFocus={e => e.target.select()} />
        <button onClick={async () => {
          try { await navigator.clipboard.writeText(url); setNote('已复制地址') }
          catch { setNote('请点地址框，手动复制') }
        }}>复制地址</button></div>}
      <b>2　在 n8n 打开翻译工作流</b>
      <p>AI Agent 下方 Tool 点 ＋ → HTTP Request。名称填 check_access，Method 选 GET，URL 粘贴上面的地址，Authentication 选 None。无需请求体。执行这个节点，看输出 decision。</p>
      <b>3　用同一个工具验证撤权</b>
      <p>{s.revoked ? 'A 已停用，应返回 DENY。要从头测试，请重新开始演练。' : '先确认 ALLOW，再在下方叫停 A。回到 n8n 再执行一次，应返回 DENY。'}</p>
      <p>真实花费只能由受控服务代签。管理员还须吊销旧直连凭证，隔离钱包和其他付款工具，验证直连失败。只加这个查询工具无法限制真实消费。</p>
    </details>
  )
}
function App() {
  const [s, set] = useState(),
    [tab, tabTo] = useState('home'),
    [modal, show] = useState(''),
    [scene, choose] = useState('normal')
  const [notice, say] = useState(''),
    [busy, working] = useState(false),
    [failed, fail] = useState(''),
    [amount, limit] = useState('0.500000')
  const timer = useRef(),
    lock = useRef(false)
  const flash = (msg) => {
    clearTimeout(timer.current)
    say(msg)
    timer.current = setTimeout(() => say(''), 3900)
  }
  function go(t) {
    show('')
    tabTo(t)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  function setModal(m) {
    if (m === 'audit' || m === 'review') go('audit')
    else show(m)
  }
  async function run(op, args = {}) {
    if (lock.current) return
    lock.current = true
    working(true)
    fail('')
    try {
      let response
      if (op === 'load') {
        response = await call('/api/session?optional=1')
        if (!response.state) op = 'reset'
      }
      if (op === 'reset') {
        response = await call('/api/demo/reset', {})
        go('home')
        choose('normal')
        limit('0.500000')
      } else if (op !== 'load') {
        let path =
          op === 'new'
            ? '/api/requests'
            : op === 'reconcile'
              ? '/api/orders/job-1/reconcile'
              : q(s.id) + '/' + op
        response = await call(path, args, s.id)
      }
      set(response.state)
      show('')
      if (response.result && op !== 'reset') flash(messages[response.result] || response.result)
    } catch (e) {
      const text = messages[e.message] || '暂时无法读取演练，请重新加载'
      if (s) {
        show('')
        flash(text)
      } else fail(text)
    } finally {
      lock.current = false
      working(false)
    }
  }
  useEffect(() => {
    run('load')
    return () => clearTimeout(timer.current)
  }, [])
  useEffect(() => {
    if (!s?.busy) return
    const t = setTimeout(() => run('load'), 1300)
    return () => clearTimeout(t)
  }, [s])
  if (!s)
    return (
      <div className="splash">
        <h2>Gamma Exit</h2>
        <p>团队 Eettsor　·　成员 Ethan</p>
        <p>{failed || '正在载入授权与账本…'}</p>
        {failed && <button onClick={() => run('load')}>重试</button>}
      </div>
    )
  const props = { s, run, busy: busy || s.busy, setModal, scene, choose },
    order = s.ledger.orders.find((o) => o.id === modal)
  const valid =
    /^(?:0|1)(?:\.\d{1,6})?$/.test(amount) &&
    Number(amount) > 0 &&
    Math.round(Number(amount) * 1e6) <= s.spendable
  return (
    <>
      <header>
        <div className="nav">
          <div className="brand">
            <svg viewBox="0 0 40 40" aria-hidden="true">
              <path d="M2 35L9 5H25L23 11H14L8 35ZM19 35L31 5H38L26 35Z" />
            </svg>
            Gamma Exit
          </div>
          <nav>
            {[
              ['home', '交接工作台'],
              ['audit', '审计记录'],
            ].map(([t, v]) => (
              <button key={t} aria-pressed={tab === t} onClick={() => go(t)}>
                {v}
              </button>
            ))}
          </nav>
          <div className="tools">
            <button className="link mode" onClick={() => show('info')}>
              <i />
              模拟环境
              <Info size={15} />
            </button>
            <button onClick={() => show('reset')}>
              <RotateCw size={16} />
              重置
            </button>
          </div>
        </div>
      </header>
      <main>
        <div className="row intro">
          <div>
            <div className="title-line">
              <h1>{tab === 'home' ? 'Agent 权限交接' : '交接审计与复核'}</h1>
              <span className="credits">
                团队 <strong>Eettsor</strong>　·　成员 <strong>Ethan</strong>
              </span>
            </div>
            <button className="link trail" onClick={() => show('info')}>
              Bittensor <span>/</span> SN34 Yugos <span>/</span> Finney <Info size={15} />
            </button>
          </div>
          <a className="button" href={q(s.id) + '/report'} download>
            <Download size={18} />
            导出交接单
          </a>
        </div>
        <Connect key={s.id} s={s} />
        {tab === 'home' ? (
          <>
            <Handover {...props} />
            <div className="grid">
              <Orders {...props} />
              <Balance s={s} />
            </div>
            <Events s={s} open={() => go('audit')} />
          </>
        ) : (
          <Audit {...props} />
        )}
        <footer>
          <span>Gamma Exit　·　Eettsor</span>
          <button className="link" onClick={() => show('info')}>
            数据来源与限制
          </button>
          <a href="https://github.com/EthanLau1/Eettsor" target="_blank" rel="noreferrer">
            GitHub <ExternalLink size={13} />
          </a>
        </footer>
      </main>
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
      {modal && (
        <Modal
          close={() => show('')}
          title={
            order
              ? '业务记录 · ' + order.id
              : {
                  reset: '重置演练',
                  info: '数据来源与限制',
                  grant: '授予 B 新支出额度',
                  receipts: '选择回执情景',
                }[modal]
          }
        >
          {modal === 'reset' && (
            <>
              <p>当前浏览器将切换到新演练。如需保留本轮结果，请先导出交接单。</p>
              <button className="primary" disabled={busy} onClick={() => run('reset')}>
                确认重置
              </button>
            </>
          )}
          {modal === 'info' && (
            <>
              <p>
                本演练使用合成服务响应和公开开发身份，不连接钱包、不消费真实 Gamma。所有金额均为模拟美元。
              </p>
              <h4>Finney 历史注册快照</h4>
              <p>
                SN34 · Yugos　区块 #{s.network.block.toLocaleString('en-US')}
                <br />
                {s.network.observedAt}
              </p>
              <code>{s.network.hash}</code>
              <p>历史注册项 · api.yugos.ai/services.json</p>
              <h4>演练账户 · {s.network.account}</h4>
              <p>
                {s.events[1]?.proofs?.[0]?.engine}
                。密钥由演练控制，角色切换仅模拟内部授权。回执不构成服务商签收或外部债务转让证明。
              </p>
              <a href="https://www.yugos.ai/docs/gamma" target="_blank" rel="noreferrer">
                Yugos Gamma 文档 <ExternalLink size={14} />
              </a>
            </>
          )}
          {modal === 'grant' && (
            <>
              <p>负责人只批准新增支出。原单预留不会转给 B。每笔新单至少需要 $0.002000。</p>
              <label>
                新委托上限（美元）
                <input
                  autoFocus
                  value={amount}
                  inputMode="decimal"
                  onChange={(e) => limit(e.target.value)}
                />
              </label>
              <p>账户可用 {money(s.spendable)} · 最多 6 位小数</p>
              <button
                className="primary"
                disabled={!valid || Number(amount) < 0.002 || busy}
                onClick={() => run('grant', { amount: Math.round(Number(amount) * 1e6) })}
              >
                确认授额
              </button>
            </>
          )}
          {modal === 'receipts' && (
            <>
              <p>
                {s.accepted ? '选择后立即核对原单，不会重新下单。' : '选择演练情景，B 接收后再核账。'}{' '}
                余额不符会冻结本轮新支出。
              </p>
              <div className="wrap">
                {Object.entries(scenarios).map(([k, label]) => (
                  <button
                    key={k}
                    disabled={busy}
                    onClick={() => {
                      choose(k)
                      show('')
                      if (s.accepted) run('reconcile', { scenario: k })
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </>
          )}
          {order && (
            <>
              <p>
                {order.service} · {order.account} · {order.rid}（模拟）
              </p>
              <p>
                原授权人 Agent {order.owner}　当前处理人 {s.accepted ? 'Agent B' : '负责人'}
              </p>
              <p>
                状态 {statuses[order.status]}　版本 {order.revision}　核查 {order.checks} 次
              </p>
              <p>
                预留 {money(order.hold)}　已扣 {money(order.charged)}
              </p>
              {order.lastIssue && <p>最近异常 · {messages[order.lastIssue] || order.lastIssue}</p>}
              <h4>请求正文摘要</h4>
              <code>{order.bodyDigest || '尚未确认'}</code>
              <button className="link" onClick={() => go('audit')}>
                查看全部签名记录
                <ChevronRight size={16} />
              </button>
            </>
          )}
        </Modal>
      )}
    </>
  )
}
createRoot(document.getElementById('root')).render(<App />)
