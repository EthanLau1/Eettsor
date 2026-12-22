# Gamma Exit · V17.0

**An Original Project by Ethan · AI-Assisted Development**<br>
**Ethan 原创项目 · AI 辅助开发**

Creator & Product Architect · 原创者及产品架构师：**Ethan**<br>
Team · 团队：**Eettsor**

> **Agents can disappear.**<br>
> **Authority must be revocable.**<br>
> **Obligations must survive.**
>
> **智能体可以消失。**<br>
> **授权必须可以收回。**<br>
> **已经形成的责任必须延续。**

## At a glance · 项目速览

Gamma Exit helps Bittensor developers revoke an AI agent's spending access at the gateway without losing track of open subnet orders. It preserves approvals and reserved budgets, tracks who accepts the handover and matches receipts to orders. The SN34 demo uses test credits and simulated receipts.

Gamma Exit 帮助 Bittensor 开发者通过网关撤销 AI 智能体的消费权限，同时持续追踪尚未结清的子网订单。它保留原始审批记录与预留预算，追踪责任交接的接收情况，并逐笔核对订单与回执。SN34 演示使用测试额度和模拟回执。

## How it works · 详细解说

**Spending Revocation and Financial Handover for AI Agents on Bittensor**<br>
**面向 Bittensor 生态的 AI 智能体消费权限撤销与经济责任交接工具**

An AI agent can lose permission to spend before the final bill arrives for a Bittensor subnet service. Who takes over the outstanding orders, and how can they verify the charges?<br>
团队撤销 AI 智能体的消费权限时，Bittensor 子网服务的最后一笔账单可能还没到。未结订单由谁接手？费用又该如何核实？

Gamma Exit is a developer tool for managing that handover. In the V17.0 prototype, the team’s gateway blocks new spending requests from the agent while preserving the original authorisation record and reserved budget for each open order. The team can assign a reviewer and track whether they accept. Taking over the review does not grant the agent’s spending authority.<br>
Gamma Exit 帮助开发者管理这一交接过程。在 V17.0 原型中，团队通过受控网关拦截该智能体的新消费请求，同时保留每笔未结订单的原始授权记录和预留预算。团队可以指定审核人，并查看对方是否确认接手。审核人接手核账时，不会继承智能体的消费权限。

In a simulated workflow modelled on Yugos (SN34), Gamma Exit matches receipts to individual orders, keeps credits reserved while charges remain unknown, and flags conflicting evidence for review. The demo uses test credits and simulated receipts. No real funds move.<br>
在以 Yugos（SN34）为例的模拟流程中，Gamma Exit 将回执与订单逐笔匹配。费用尚未明确时，系统继续保留相应额度。证据相互矛盾时，系统会标记订单，交由人工复核。演示使用测试额度和模拟回执，不涉及真实资金转移。

Our goal is to give Bittensor developers a reusable way to retire AI agents safely, so teams can withdraw spending authority and still trace who authorised each order, who took it over and how the final charge was verified.<br>
我们希望让 Bittensor 开发者能够在不同应用中复用这套安全退出机制。即使智能体的消费权限已被收回，团队仍能逐笔追溯谁批准了订单、谁接手核账，以及最终费用是如何核实的。

[MVP · 原型](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/) · [Demo Deck · 双语路演](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/deck#1) · [PDF · 六页讲稿](Gamma-Exit-Deck.pdf) · [Source · 源码](https://github.com/EthanLau1/Eettsor)

**Try the local MVP · 本地体验**<br>
Review Atlas’s 12-credit request, revoke spending access and trace the receipt for the same order. Test credits only. A wallet is optional.<br>
先看 Atlas 想花的 12 积分，停用它以后，再查这笔钱到底扣了没有。仅使用测试积分，钱包可选。

## Project overview · 项目导览

<details>
<summary><strong>01 · Why start with an agent’s exit? · 项目起源与立项原因</strong></summary>

Gamma Exit began in the Tools and Infrastructure track of the Shenzhen Bittensor Ideathon. If AI becomes cheaper and agents gain more authority, how can people retain control over the financial commitments machines make?

Gamma Exit 源于深圳 Bittensor Ideathon 的工具与基础设施赛道。如果 AI 使用成本持续下降、Agent 获得更多权限，人如何保留对机器经济行为的最终控制权？

**Example · 假设场景**<br>
**10:01** — The team revokes A’s access. **10:05** — A charge arrives. Who can verify it without placing the order again?

**10:01**，团队撤销 A 的权限。**10:05**，账单才到。谁能在不重复下单的情况下核清这笔费用？

### Prior Work & Technical Progress · 既有成果与技术进展

The Shenzhen prototype covered gateway approvals, spending limits, revocation, budget holds and order handover. It used simulated receipts to demonstrate how a team reviews an agent’s outstanding orders.

深圳版原型已支持网关审批、消费限额、撤销消费权限、预留预算和订单交接，并通过模拟回执演示团队如何核对智能体留下的未结订单。

On 16 December 2026, [commit f64f245](https://github.com/EthanLau1/Eettsor/commit/f64f245c7aa3c691de2dc2bc12cf0127accd4a14) improved batch reconciliation and added regression tests for three cases. Concurrent approvals should reserve credits only once, rechecking an order should never charge it twice, and conflicting receipts should keep credits on hold pending review.

2026 年 12 月 16 日的更新优化了批量核账，并新增三类回归测试，检查并发审批时是否只预留一次额度、重复核账时是否避免重复扣费，以及回执冲突时是否保留额度等待复核。

[Compare the 14 and 16 December revisions · 对比 12 月 14 日与 16 日的代码](https://github.com/EthanLau1/Eettsor/compare/de6a5e9054b6c315dd793faf2adb991c2f0c0e93...f64f245c7aa3c691de2dc2bc12cf0127accd4a14)

The prototype uses test credits and simulated receipts. Revocation applies at the team’s gateway. Live billing and provider-side credential revocation remain unverified.

原型使用测试额度和模拟回执。撤权仅在团队控制的网关内生效。真实计费与服务商端的凭据撤销尚未验证。

</details>

<details>
<summary><strong>02 · Why now, and who needs this? · 市场进展与目标用户</strong></summary>

On 18 December 2025, [Visa reported hundreds of agent-initiated transactions](https://corporate.visa.com/en/sites/visa-perspectives/newsroom/visa-partners-complete-secure-agentic-transactions.html). For some API failures, [Yugos recommends checking receipts and billing before retrying](https://www.yugos.ai/docs/errors).

2025 年 12 月 18 日，Visa 披露已与合作伙伴完成数百笔由 Agent 发起的交易。在付费 API 场景中，Yugos 建议对部分失败请求先查回执与计费状态，再决定是否重试。

**Potential users · 潜在用户** — Teams that frequently switch agents on a shared account. Operators need receipt access, finance staff need order-level charges and holds, and providers could help verify a successor’s access.

多个 Agent 共用账户且频繁交接的平台团队。运维要能查回执，财务要逐单确认费用与预留，服务商可协助核实接手人的查单权限。

**Market size · 市场规模** — Estimating demand and attainable share requires data on unresolved orders per handover, cost per case and reachable teams. Those figures are unknown.

要估算市场需求与可获得份额，还需调查每次交接的未结订单数、单笔处理成本和可触达团队数。

</details>

<details>
<summary><strong>03 · Why Bittensor? · 为什么从 Bittensor 的链上存款与服务余额切入？</strong></summary>

**Example · 示例**　SN34 Yugos　|　**Also tested in simulation · 模拟对照**　SN64 Chutes · SN51 Lium

[Bittensor Gamma](https://www.bittensor.com/docs/guides/gamma) lets a coldkey move unspent deposits. A hotkey signs service requests. Moving the deposit leaves credits already booked by [Yugos](https://www.yugos.ai/docs/gamma) tied to the original hotkey.

在 Bittensor Gamma 中，coldkey 可迁移未使用的链上存款，hotkey 用于签署服务请求。迁移存款后，Yugos 已入账的服务余额仍与原 hotkey 关联。

The [Yugos Gamma API](https://api.yugos.ai/v1/gamma/openapi.json) accepts an authenticated receipt lookup with a `protocol` query parameter and the original `idempotency-key` header. A `null` result leaves the charge unknown. When A and B share a hotkey, the team needs delegation records to distinguish their orders. [Retry guidance · 重试规则](https://www.yugos.ai/docs/errors)

通过身份验证后，可用查询参数 `protocol` 和请求头中的原始幂等键 `idempotency-key` 向 Yugos 查回执。返回 `null` 时，费用仍未知。A 和 B 共用 hotkey 时，服务商仅凭签名无法区分两者，团队需保留每笔订单的委托记录。

</details>

<details>
<summary><strong>04 · Wallets, gateways and in-house tools · 竞品与自建方案对照</strong></summary>

| Option · 方案 | Existing capability · 已有能力 | Handover test · 交接时要核实什么 |
| --- | --- | --- |
| [Coinbase Wallet MCP](https://docs.cdp.coinbase.com/ai-agents/coinbase-for-agents/wallet-mcp) | Eligible agents can receive a budget and an expiring signing grant.<br>符合条件的 Agent 可获得预算和限时签名授权。 | Who follows up on earlier orders when signing rights expire?<br>签名权限到期后，谁跟进旧单？ |
| [LiteLLM](https://docs.litellm.ai/docs/proxy/virtual_keys) | Virtual keys control model access and support spend tracking.<br>虚拟密钥可控制模型访问并跟踪支出。 | Can B retrieve A’s receipt without ordering again?<br>B 能否在不重复下单的情况下取回 A 的回执？ |
| Gamma + Yugos | Deposit control and provider receipt lookup.<br>控制链上存款，查询服务商回执。 | What credit remains tied to the old hotkey after a transfer?<br>存款迁移后，旧 hotkey 仍关联多少服务余额？ |
| In-house workflow · 企业自建 | A gateway, original idempotency keys, a durable queue and reconciliation scripts may cover the same work.<br>网关、原始幂等键、持久队列和核账脚本可能实现相同流程。 | How many manual steps are needed for the same orders?<br>处理同一批订单需要多少人工步骤？ |
| Gamma Exit sandbox · 交接沙盒 | Records who takes over each open order.<br>记录每笔未结订单由谁接手。 | Can B reconcile without inheriting A’s spending authority?<br>B 能否只接手核账，不继承 A 的消费权？ |

Compare configured systems. Documentation alone cannot rule out an integration.<br>
请按实际配置对照。文档未列出的功能仍可能通过集成实现。

</details>

<details>
<summary><strong>05 · Who can spend and who checks the bill? · 消费权与核账责任如何分开？</strong></summary>

In the two-order demo, the organisation handles open orders until B accepts. B takes on reconciliation without inheriting A’s spending authority.<br>
双单演练中，企业先接管未结订单。B 确认接手后只负责核账，不继承 A 的消费权。

| Step · 步骤 | What to verify · 核对要点 |
| --- | --- |
| 1 · Revoke / 撤权 | Record the signature count at revocation and try a new request from A through the gateway.<br>记录撤权时已签发的请求数，再让 A 通过网关尝试新消费。 |
| 2 · Assign / 指定 | Preserve the original delegation. Check separately whether B accepted and can look up the order.<br>保留原委托，分别检查 B 是否接受、能否查询原单。 |
| 3 · Reconcile / 核账 | Match receipts to orders, retain holds for unknown charges and flag conflicts for review.<br>逐单匹配回执，费用未知时保留预留款，证据冲突时转入复核。 |

**Strengths and limits · 优势与不足**

The two-order export records simulated actions and balances. The workspace inspector separately identifies gaps in a saved snapshot. It cannot query a provider or revoke external access. The two exercises use separate records.

双单导出记录模拟操作与余额。工作区检查器单独分析快照中的证据缺口，无法向服务商查单或撤销外部权限。两项演练的记录相互独立。

</details>

<details>
<summary><strong>06 · Who would pay, and why? · 谁可能付费，怎样验证价值？</strong></summary>

### Go-to-Market Strategy · 市场进入策略

We plan to start with developers who manage shared budgets for AI agents using Bittensor services. Through Bittensor developer communities and subnet operators, we will invite teams to try a local demo and an open-source integration example.

我们计划先服务于使用 Bittensor 服务、为多个 AI 智能体管理共享预算的开发者。我们将通过 Bittensor 开发者社区和子网运营方邀请团队试用本地演示和开源接入示例。

In the first pilot, teams will replay their own anonymised orders and compare Gamma Exit with their current handover process. We will measure integration time, orders left without a reviewer, duplicate charges and time spent on reconciliation. If the pilot shows measurable savings, we will explore a hosted review service for teams.

首轮试点将邀请团队用自己的脱敏订单重放退出和核账过程，与现有交接流程对比。我们将记录接入耗时、无人接手的订单数、重复扣费情况和人工核账耗时。如果试点能证明节省了成本，我们将探索面向团队的托管审核服务。

**Pricing hypothesis · 收费假设** — Test a subscription per shared account with the engineering lead who pays for reconciliation. Willingness to pay is unknown.

向承担核账成本的工程负责人验证按共享账户订阅的意愿。目前尚未证实有人愿意付费。

**Pilot · 试点** — Give Gamma Exit and the existing workflow the same timed-out orders, evidence and lookup rights. Compare unassigned orders, duplicate charges, post-revocation grants to A, unsupported clearances, manual steps and staff time.

让 Gamma Exit 与现有流程使用同一批超时订单、相同证据和查询权限，对比无人跟进的订单数、重复扣费金额、撤权后仍向 A 签发授权的次数、误结清数、人工步骤与工时。

Proceed only if expected savings exceed integration and subscription costs. For rare exceptions, an existing gateway and spreadsheet may cost less.

只有预计节省的成本超过接入费和订阅费，才值得付费试点。若异常很少，现有网关加表格可能更划算。

</details>

<details>
<summary><strong>07 · From Bittensor to the agent economy · 项目愿景与验证路线</strong></summary>

**Built for Bittensor. Designed for the agent economy.**

**为 Bittensor 而构建，为智能体经济而设计。**

In an open market for intelligence, an agent may buy or sell a service in seconds and leave obligations that last much longer. Our ambition is to help Bittensor pioneer an open standard for economic continuity in the agent economy.

在开放的智能市场中，Agent 可能只用几秒就买入或提供一项服务，留下的责任却持续得更久。我们希望推动 Bittensor 率先探索智能体经济中经济责任连续性的开放标准。

Revocable authority, persistent obligations and verifiable handovers could extend from Gamma to AI platforms, cloud infrastructure, enterprise agents and other Web3 payment networks. Cross-platform use and independent adoption remain unverified.

授权可撤销、责任可延续、交接可验证，这些原则有望从 Gamma 延伸至 AI 平台、云基础设施、企业智能体及其他 Web3 支付网络。跨平台适用性和独立第三方采用仍待验证。

**Proposed next steps · 拟议验证路线**

1. Replay authorised, redacted cases and measure staff time against the existing process.<br>用获准脱敏的真实案例复算，与现有流程对照人工耗时。
2. Ask an independent operator to take over an order. Verify lookup rights and external revocation with the provider.<br>让独立运营方接手旧单，与服务商核实查单权限和外部撤权。
3. Test whether a specialist agent and a separate implementation can reach the same conclusions from exported records.<br>验证专职 Agent 与独立实现能否依据导出记录得出一致结论。

</details>

## Try a handover · 体验一次交接

<details>
<summary><strong>08 · MVP, tools and slides · 演练入口、工具与路演资料</strong></summary>

**Simulations · 模拟演练**<br>
No wallet or payment required. / 无需钱包或付款。

**Connect wallet → Connect agent → Review spending.** A wallet is optional. Personal lets you set a limit for each agent. Business adds a shared budget and lets you choose who checks outstanding bills. The examples are separate. The two views share one browser workspace for 24 hours. There are no separate team accounts. Choose Handover for the two-order exercise.

**连接钱包 → 接入 Agent → 审批和查账。** 钱包可跳过。个人可以给每个 Agent 设上限，企业还可以设团队总预算、选人查旧账。两份示例分开保存。接入自己的 Agent 后，两个入口共用当前浏览器的工作区，记录保留 24 小时，暂不支持多人独立登录。另点「交接演练」可以试两笔订单的例子。

**Wallet and statements · 钱包与账单**<br>
Connect a compatible Substrate or EVM extension to match the optional `payer` field in a local JSON statement by public address. No signature or transfer is requested. This cannot prove ownership or discover agent activity on-chain. Download the template. Imported bills are read-only, unverified and kept in page memory. Exclude secrets.

可连接兼容 Substrate 或 EVM 的浏览器钱包，以公开地址匹配本地 JSON 账单可选的 `payer` 字段。页面不请求签名或转账，不能证明账户归属或自动识别链上 Agent 活动。导入格式见页面模板，账单仅在当前页面内存只读查看，付款未经验证。请勿包含密钥。

- [Try the two-order handover · 演练双单交接](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/?handover=1)
- [Inspect a sample order · 检查示例旧单](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/workspace?example=1)

**Tools · 工具**

- [n8n sandbox · n8n 工具沙盒](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/workspace)
- [Signature lab · 签名演练](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/audit)

**Presentation · 路演资料**

The first two slides show how to match bills and connect an agent. Slides 3–6 open the same personal example, `GX-P-103`. Choose **Approve and set aside 12 credits**, then **Stop agent and take over this bill**. Choose **Simulate a zero bill** and **Confirm no charge and restore budget**. The budget goes **268 → 256 → 268**. Choose **Check bill** to see Activity.<br>
前两页讲怎么找到自己的账单、接入 Agent。第 3–6 页都能打开同一笔个人示例 `GX-P-103`。依次点「同意，先留出 12 积分」「停用 Agent，旧单我来查」「模拟收到 0 积分账单」「确认没扣费，放回预算」。预算变化是 **268 → 256 → 268**。最后点「查账」看「处理记录」。

- [View the six-slide deck · 在线查看六页路演](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/deck#1)
- [View or download the PDF · 查看或下载六页路演 PDF](Gamma-Exit-Deck.pdf)

</details>

<details>
<summary><strong>09 · Two lost responses. Which order was charged? · 两次响应丢失，哪笔订单扣了钱？</strong></summary>

A submits orders X and Y. Both responses go missing. The **1,200 microUSD** total cannot tell B which order incurred the charge. Check each original receipt.

A 提交 X、Y 两单，两次响应都丢了。仅凭 **1,200 微美元** 的总扣费，B 无法判断费用归属，必须逐笔查原始回执。

**[Handover · 交接演练](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/?handover=1)**　This example uses microUSD and its own ledger. / 这组示例用微美元，与首页的测试积分分开记账。

Select **Simulate exit and auto-handover**. Grant B 500 microUSD separately. Spend 100 as B, simulate conflicting charges, try spending 100 again, supply the final zero bill and spend 100 once more.

选择「模拟 A 退出并自动交接」，再「单独授予 B 500」。让 B 消费 100，模拟金额冲突，再试消费 100，补回零元终账后再次消费 100。以上金额单位均为微美元。

| B’s attempt · B 的消费尝试 | Decision · 结果 | B’s remaining allowance · B 剩余额度 | Available budget · 可用总预算 |
| --- | --- | ---: | ---: |
| First purchase · 首次消费 | Allowed · 通过 | 400 | 996,700 |
| During conflict · 账目冲突时 | Blocked · 拒绝 | 400 | 995,900 |
| After the zero bill · 补回零元终账后 | Allowed · 通过 | 300 | 998,600 |

**Manual exercise after reset · 重置后逐步演练**

1. Revoke A. The organisation takes over while the successor decides. Try another A request.<br>
   撤权后由企业兜底。再次尝试让 A 发起消费。
2. Let B accept the reconciliation work. Test whether B can spend.<br>
   B 只接手核账，试试它能否发起新消费。
3. Look up the orders. A missing receipt keeps Y open even if both reviewers claim it is settled.<br>
   查询两笔原单。即使双方都说 Y 已结清，只要缺少回执，Y 的预留款就不会释放。
4. Compare an explicit zero bill with a conflicting charge. A conflict freezes new spending.<br>
   分别演练零费用终账与账单冲突。出现冲突时冻结新支出。

</details>

<details>
<summary><strong>10 · When can a hold be released? · 如何读账本、判断何时释放预留款？</strong></summary>

Simulated amounts in microUSD (1,000,000 = 1 USD). Each row starts with 1 USD and excludes B’s purchases. Available budget = initial budget − confirmed charges − holds.<br>
单位为模拟微美元（100 万微美元等于 1 美元）。每行均从 1 美元预算起算，不含第 09 节中 B 的新消费。可用预算 = 初始预算 − 已核费用 − 预留款。

| Evidence · 证据 | Confirmed · 已核费用 | Reserved · 预留 | Available budget · 可用预算 |
| --- | ---: | ---: | ---: |
| Two open orders · X、Y 均待查 | 0 | 4,000 | 996,000 |
| X confirmed, Y missing · X 已核，Y 无回执 | 1,200 | 2,000 | 996,800 |
| Y finalised at zero · Y 终账为零 | 1,200 | 0 | 998,800 |
| X 1,200 + Y 700 ≠ 1,200 · Both disputed / 双单争议 | 0 | 4,000 | 996,000 |

The last two rows are alternatives. A final zero bill releases Y’s hold. If receipts total 1,900 against a charge of 1,200, keep both orders open and freeze new spending.

末两行是两种可能结果。零元终账释放 Y 的预留款。若回执合计 1,900 而账户只扣了 1,200，则保留两单待查，冻结新消费。

</details>

<details>
<summary><strong>11 · Did B accept the handover? · 如何确认 B 已接手？</strong></summary>

[检查示例旧单 · Inspect a sample order](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/workspace?example=1)

**Sample · 示例** — A’s local access is revoked. B is assigned. Acceptance, lookup access and external revocation remain unverified, and the final bill is pending. Ask B to confirm. Replay the exported snapshot and compare it with the bilingual report (§16).

A 的本地权限已撤，B 已被指定。B 是否接受、能否查单以及 A 的外部权限是否已撤均未核实，费用仍待终账。先请 B 确认接手，再按第 16 节复算导出的快照，与双语报告对照。

**[Workspace · 工作区](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/workspace)** — Select **Inspect handover** beside an order. The panel reads only the loaded snapshot. Fields without evidence stay unknown. Polling continues. When updates arrive, the old report remains exportable until you inspect again. **Export all records** saves `workspace.json`.

在订单旁选择「检查交接」，面板只读取已加载的快照，缺乏证据的项目显示为未知。轮询照常进行。出现「已有更新」后仍可导出旧报告，点击「重新检查」才生成新结果。「导出完整记录」保存为 `workspace.json`。

</details>

## Evidence at scale · 规模实验与验证边界

<details>
<summary><strong>12 · From group handovers to 100,000 orders · 从集群交接到十万笔模拟订单</strong></summary>

**Shared budget · 共享预算**

Select **Run group handover**. A and three descendants share a 10-credit spending cap. Two orders reserve 6 and 4 credits. The next request for 1 credit fails. B takes over the checks, then exits. The organisation takes over and C’s independent grant remains active.

点击「运行集群交接」。A 与三个下级共用 10 个模拟积分的消费上限。两笔订单分别预留 6 分和 4 分后，再申请 1 分会被拒绝。B 接手查账后退出，企业接管，C 的独立授权仍有效。

**[Business setup · 企业接入](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/workspace?approval=1&view=team)** — Set the organisation budget before the first grant. Choose parent, role, subnet, lifetime and batch size. Save credentials when issued. Select multiple grants to revoke them together. Pausing stops dependent branches. Resuming requires new grants. External revocation remains unverified.

首次授权前设置组织预算，再选择父级、角色、子网、期限和数量。批量凭据仅在签发时显示，请妥善保存。可选中多个身份批量撤权。暂停会停用依赖分支，恢复使用需重新授权。外部撤权尚未核实。

**Scale test · 规模实验**

**Goal · 目标** — One human. Thousands of agents. Automate routine handovers so people handle exceptions. Actual staff time remains unmeasured.<br>
一个人，管理成千上万个 Agent。目标是自动完成日常交接，让人只处理异常。实际管理工时尚未测量。

**Browser · 浏览器** — In [Handover](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/?handover=1), select 1,000 agents under **Scale test**. This runs in memory without signing or a database restart.<br>
在[交接演练](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/?handover=1)的「规模实验」中选择 1,000 个 Agent。浏览器只做内存模拟，不执行签名或数据库重启。

**Local benchmark · 本地基准测试** — The [signature and SQLite restart test](evidence/README.md) used 100,000 synthetic orders. Of the 99,300 automatically reconciled, 89,300 cost one credit and 10,000 cost zero. Missing receipts (500) and disputes (200) kept 700 credits reserved.

[本地签名与 SQLite 重启测试](evidence/README.md)使用 100,000 笔模拟订单。自动核清的 99,300 笔中，89,300 笔各扣 1 分，10,000 笔为零费用。另有 500 笔缺回执、200 笔有争议，共保留 700 分。

The fixture fixes the exception rate at 0.7%. Three recorded runs with the same seed agreed. The SQL reference also made zero classification or ownership errors. **99.3% describes this sample only.**

样本预设了 0.7% 的异常比例。留存的三轮同种子实验结果一致，自建 SQL 对照的订单分类和责任归属也均无错误。**99.3% 仅代表这组样本，不能预测真实核清率。**

</details>

<details>
<summary><strong>13 · Who gets the next review tasks? · 如何分配下一批核账任务？</strong></summary>

[Two policies](app/race.js) independently classify the same 12 synthetic cases. Each class has four cases. Each policy receives only the case evidence when deciding. Score each answer against a preset reference. Agreement earns no bonus.

交接与复核程序分别判断同一批 12 个合成案例。每类 4 题，按事先标注的参考答案独立计分。双方一致没有额外奖励。

| Strategy · 策略 | Score · 得分 | Unsafe clearances · 误放行 | Assigned · 分配 |
| --- | ---: | ---: | --- |
| Clear all · 全结清 | −20 | 8 | 2 shadow · 只读旁测 |
| Hold all / dispute all · 全挂起或全争议 | 20 | 0 | 2 shadow · 只读旁测 |
| Treat a missing receipt as zero · 空回执当零 | 50 | 1 | 2 shadow · 只读旁测 |
| Check evidence · 逐单核证 | 60 | 0 | 8 priority · 优先任务 |

Correct +5, ordinary error 0, unsafe clearance −5. Eligibility requires at least three correct per class and zero unsafe clearances. Each role competes with a fixed 50-point reference policy. A qualifying policy must beat 50 to receive eight priority tasks. Otherwise it receives two shadow checks. The reference handles the remaining tasks. Dispatch affects only local read-only work. It cannot change balances, grants or payments.

正确 +5，普通误判 0，危险放行 −5。每类至少答对 3 题且无误放行才有资格。每个角色与固定 50 分的参考策略竞争。合格策略还须超过 50 分才能获得 8 项优先任务，否则仅获 2 项旁测，其余由参考策略执行。分配只影响本地只读任务，不决定余额、授权或付款。

These trials run in one process. In a [separate 100,000-case evaluation](evidence/holdout.json), both the evidence policy and deterministic baseline made zero errors. The sample shows no advantage from incentives. Independent operators, live payments, token rewards and savings over a competent in-house workflow remain unverified.<br>
以上为单进程模拟结果。在另一个十万例评测集中，逐单核证策略与确定性基线均无错误，尚未显示引入激励的收益。未验证独立运营者参与、真实支付、代币奖励或相对成熟自建方案的成本优势。

</details>

<details>
<summary><strong>14 · What did the tests prove? · 测试证明了什么，还有哪些限制？</strong></summary>

[Localnet log · 本地链日志](tests/custody/n8n-localnet.txt) · [Reproduction steps · 复现步骤](tests/custody/) · [Pairwise policy tests · 策略对照测试](tests/race.test.js)

The separate n8n experiment used Subtensor localnet subnet 2 and a mock provider. The hosted demo does not settle live SN34 charges. A gateway can refuse new requests only on paths it controls. Copied keys and previously signed requests remain risks. Internal handover does not automatically transfer external payment obligations.

独立 n8n 联测使用 Subtensor 本地链子网 2 和模拟服务商。在线演示没有真实 SN34 结算。网关只能控制经它发起的新授权，不能追回已签请求或让其他私钥副本失效。内部责任交接不会自动改变对外付款义务。

`npm test` 包含重启、101 单、顺序与退款回归。工作区导出包含当前快照中的订单与事件，排除工具密钥，但仍可能保留名称和单号。完整本地版在工作区到期后将去除工具密钥的历史存入 SQLite。托管适配器仅随请求推进，关闭页面后不会持续后台轮询。V17.0 的真实案例、专职 Agent 和独立替代实现均待验证。

`npm test` covers restarts, 101 orders, receipt order and refunds. Workspace exports include snapshot orders and events. Tool keys are omitted, but names and order IDs can remain. The full local server archives expired workspaces in SQLite after removing tool keys. The hosted adapter advances on requests only. Closing the page stops browser polling. Field evidence, a specialist agent and independent replacement remain unverified.

</details>

## Reproduce the results · 本地复现与独立复核

<details>
<summary><strong>15 · Local and offline setup · 免安装演练、完整服务与离线包</strong></summary>

**Run the local demo · 直接体验**<br>
With Node.js 24+, run `node mvp.mjs` from the project or an unpacked demo folder. Open [Spending](http://127.0.0.1:4198/) and the [six slides](http://127.0.0.1:4198/deck#1) in the same browser. Wallet matching, local files, requests, handover checks and the signature exercise stay local. Choose **Personal** for Atlas. A real wallet is optional. No real payment is made.<br>
用 Node.js 24+ 在项目或解压目录运行 `node mvp.mjs`，在同一浏览器打开[费用审核](http://127.0.0.1:4198/)和[六页演示](http://127.0.0.1:4198/deck#1)。选「个人」体验 Atlas。钱包匹配、导入账单、发申请、查旧单和签名演练都在本机完成，钱包可跳过，不会真的付款。

Share `Gamma-Exit-Run.zip` for the V17.0 demo, including the six interactive slides, offline checker, sample and licence. Use `Gamma-Exit-MVP.zip` if you also need the printable PDF. Both contain the same `mvp.mjs` with the pages, styles and original wallet illustration built in. Keep the licence file with the programme.<br>
给别人运行 V17.0，发 `Gamma-Exit-Run.zip` 即可，内含六页互动演示、离线检查器、示例和许可。需要打印版 PDF 时发 `Gamma-Exit-MVP.zip`。两份包的 `mvp.mjs` 完全相同，已包含网页、样式和钱包原图。转交时请保留许可文件。

**Run from source · 从源码启动**<br>
Stop the other local server first. All editions default to port 4198. Set `PORT` to change it and use the printed URL with `/deck#1`. Standalone HTML points to 4198. The default database is `gamma-exit.sqlite` beside the server. If only the earlier `mvp.sqlite` exists, the server reuses it and copies unexpired examples into the current table. Separate folders keep separate ledgers. Set `GE_DB` to select a file explicitly.<br>
先停掉原来的本地服务。各版本默认使用 4198 端口。可用 `PORT` 改端口，在终端给出的网址后加 `/deck#1` 打开演示。独立 HTML 的演练链接固定指向 4198。账本默认保存在服务端文件旁的 `gamma-exit.sqlite`。若只有旧的 `mvp.sqlite`，会沿用它，并把未到期的示例复制到现用表。不同目录的账本分开保存，可用 `GE_DB` 指定文件。

```sh
npm ci
npm run build
npm test
GE_ENGINE=edge npm start
```

**Full offline edition · 完整离线版**　After installing dependencies, run `node tools/build.js --offline` and copy `dist/offline/` to a machine with Node 24+. Run `node mvp.mjs` there for all demos, including sample inspection. The bundled checker and sample sit together in this directory. Replay them offline as follows.

安装依赖后运行 `node tools/build.js --offline`，复制 `dist/offline/` 至装有 Node 24+ 的机器。在该目录运行 `node mvp.mjs` 可离线使用所有演练和检查功能。打包的检查器与样本位于同一目录，可直接离线复算。

```sh
node inspect-handover.mjs --source history-v1 --file history.json --at 2026-12-01T12:00:00Z
```

**Browser views · 页面与脚本**

Spending opens at `/`. The walkthrough at `/deck#1` uses the same step names and opens the same personal order. Select Handover at `/?handover=1` for the separate two-order exercise. Manage agents at `/workspace`. The signature exercise at `/audit` uses its own records. Its export does not work with the two-order checker. The default engine uses JavaScript sr25519. The source server can also run with `GE_ENGINE=sdk` after the Python SDK is installed.<br>
首页 `/` 用来审批和查账。`/deck#1` 的步骤名称和首页一致，能打开同一笔个人示例。要体验两笔旧单，选「交接演练」`/?handover=1`。接入管理在 `/workspace`，签名演练在 `/audit`。签名演练的记录独立，不能用双单脚本复算。默认用 JavaScript sr25519，安装 Python SDK 后可设置 `GE_ENGINE=sdk` 启动源码服务。

</details>

<details>
<summary><strong>16 · Snapshot replay, history and privacy · 快照复算、历史格式与隐私</strong></summary>

Run from the repository root after installing dependencies. The first command replays the bundled history. For the second, save the sample snapshot from §11 as `sample-workspace.json`. Use the report’s UTC timestamp for an exact comparison. The third command runs tests.

安装依赖后在仓库根目录运行。第一条复算随附历史案例。第二条使用第 11 节导出的示例快照 `sample-workspace.json`，精确对照时请将示例时间替换为报告中的 UTC 检查时间。第三条运行测试。

For your own `workspace.json`, replace the filename and filters. Omit filters for all orders. Check the result count and save output separately. Use the original snapshot as input and the bilingual report for comparison.

使用自己的 `workspace.json` 时，替换文件名和筛选条件。省略筛选条件可列出全部订单。检查匹配数量，另存输出。复算需要原始快照，双语报告仅供对照。

```sh
node tools/inspect-handover.mjs --source history-v1 --file tests/fixtures/handover/history.json --at 2026-12-01T12:00:00Z
node tools/inspect-handover.mjs --source workspace-v16 --file sample-workspace.json --at 2026-12-13T12:00:00Z --order sample-01 --netuid 34
node --test tests/handover-inspection.test.js tests/bilingual.test.js
```

- 参数 / Options — `--source`, `--file`, `--at` 必填 / required. `--order` 为原单号或历史案例号 / original order or case ID. `--netuid`, `--publisher` 可选 / optional subnet and publisher filters. JSON v1 → stdout. 双语摘要与安全错误 / bilingual summary and sanitised errors → stderr. 失败退出码 / failure exit code 1.
- 输入 / Input — `workspace-v16` 只读原沙盒导出，积分不计入金额。双单用 `tests/verify-export.mjs`，签名演练用 `/audit`。 / The workspace-v16 reader uses simulated sandbox exports only. Credits never enter financial totals. Use the existing checker for the two-order export and the audit page for signature exercises.

The bundled history case differs from the browser sample. Here B accepted, a lookup succeeded and the recorded charge is 1,200 microUSD. External revocation is still unknown, so the case remains incomplete.

随附的历史案例与网页示例不同。此例中 B 已接受交接，曾成功查单，记录费用为 1,200 微美元。外部撤权仍未知，因此证据尚不完整。

**History format and privacy · 历史格式与隐私**

Use only authorised, redacted cases in the [history-v1 format](tests/fixtures/handover/history.json). Keep them separate from workspace exports. Each case requires the fields below.

仅使用已获授权且完成脱敏的历史案例，按上述格式单独保存，与工作区导出分开。每个案例须符合下列要求。

| Field · 字段 | Rule · 规则 |
| --- | --- |
| `caseId`, `network`, `payer`, `netuid`, `publisher`, `protocol` | Required. `netuid` is a non-negative safe integer. Other IDs use 1–160 ASCII letters, digits or `_.:-`.<br>均必填。`netuid` 为非负安全整数，其他标识符限 1–160 个 ASCII 字母、数字或 `_.:-`。 |
| `orderDigest` | 64 lower-case hexadecimal characters.<br>64 位小写十六进制字符。 |
| `origin`, `handler` | Optional original agent and handler.<br>原智能体和接手人均可选。 |
| `observations` | At least one entry. Each needs `at` (UTC ending in Z), `source` and `result`.<br>至少一条，每条须有时间（UTC，以 Z 结尾）、来源和结果。 |

**Observation results · 观察结果**

- **Acceptance · 接受交接** — `accepted`, `declined`. Record the actor in `actor`. / 接受或拒绝均须记录操作人。
- **Lookup · 原单查询** — `observed`, `denied`, `revoked`. Requires `actor` and `action=lookup`. Without a comparable non-negative `grant` sequence, access remains unverified. / 必须记录操作人和查询动作。缺少可比较的非负整数授权序号时，查询权限仍未核实。
- **External revocation · 外部撤权** — `observed_revoked` (revocation observed / 已观察到撤权), `residual` (access remains / 仍有权限)。
- **Order · 原单** — `no_match`, `timeout`, `pending`, `final`, `disputed` (无匹配、超时、待定、终账、争议)。For `pending`, `final` and `disputed`, missing `revision`, mixed sources or conflicting units cause a dispute. The highest comparable revision takes precedence. A final bill needs `unit` and `amount` (a non-negative integer string in minor units) to establish a charge. / 待定、终账或争议记录缺少修订号、来源不一或单位冲突时，按争议处理。可比较时以最高修订号为准。终账须有单位和金额才能认定费用。金额用最小单位的非负整数字符串表示。
- **Optional fields · 可选字段** — `scope` (subnet / 子网), `until`, `requester`, `signer`, `evidence`。

- 边界 / Limits — 预先脱敏，勿传密钥、请求体、个人资料。摘要和别名用于对照，不能证明来源、当前权限或服务商已结清。工作区订单引用仅在该快照内解释，汇总风险可重叠。 / Redact before use. Never include secrets, request bodies or personal data. Digests and aliases support comparison only. They do not authenticate sources, current rights or settlement. Interpret workspace references within one snapshot. Risk counts overlap.

</details>

<details>
<summary><strong>17 · Verify the export and test SDK signatures separately · 双单导出复核与 SDK 验签</strong></summary>

```sh
node tests/verify-export.mjs gamma-exit.json
```

This separate checker recomputes the two fixed orders, balances, policy scores and dispatch without importing application logic. Passing establishes internal consistency only. It cannot prove provenance, log completeness or payment.<br>
独立脚本按公开样例检查订单、余额、评分与分配，不依赖应用计算代码。通过仅说明内部一致，不证明文件来源、日志完整性或真实扣费。

The optional Python 3.12 SDK tests check signature interoperability separately. Create a virtual environment, install [requirements.txt](requirements.txt) and run `npm run test:sdk`.<br>
另用 Python 3.12 运行可选的 SDK 签名互操作测试。在虚拟环境中安装上述依赖，再运行同一条测试命令。

</details>

<details>
<summary><strong>18 · n8n, subnet isolation and delegation · n8n 接入、子网隔离与子级授权</strong></summary>

**Per-request review · 逐笔审批**

Open **Connect agent** from the local home page. Keep **Ask me every time** selected. A gateway call returns `REVIEW_REQUIRED` without reserving credits. The workspace owner approves or rejects under Orders or in **Review spending → My agents**. Approval rechecks the grant and available budget. Rejected IDs return `DENY_REJECTED` on an identical retry. Child agents inherit review requirements. Only test credits are affected. Use a separate agent for the direct-reservation test below.

从本地首页点「接入 Agent」，保留「每笔都要我同意」。网关调用返回 `REVIEW_REQUIRED`，暂不占用额度。工作区所有者可在订单区或「审批和查账 → 我接入的 Agent」批准或拒绝。批准时重新核验权限和预算再预留，已拒绝的原单重试返回 `DENY_REJECTED`。子级继承审批要求，仅影响测试积分。下面的自动预留测试请另建一个 Agent。

**Check the bill · 查账**<br>
Approval sets the credits aside. Under **How to check bills**, automatic mode posts a simulated full charge. To repeat the zero-bill example, select **I’ll check each mock bill** when adding the agent. After approval, select **Simulate a zero bill** and **Confirm no charge and restore budget** under **My agents**. The example ledger and your agents’ ledger are separate.<br>
同意申请后先留出积分。「怎么确认费用」默认自动确认全额模拟账单。要试演示里的零费用流程，添加 Agent 时选「我来确认模拟账单」。同意申请后，在「我接入的 Agent」里点「模拟收到 0 积分账单」「确认没扣费，放回预算」。示例和你接入的 Agent 分开记账。

**1 · Test revocation / 验证撤权**

In `/workspace`, choose **Reserve within limit** and create a spending agent with at least 5 available credits and access to subnet 34. POST `{"netuid":34,"order":"job-1","units":5}` to the displayed URL using an `X-Agent-Key` Header Auth credential. Repeat once, revoke and try a fresh order. Never use a live payment key.<br>
在工作区选择「限额内不用问我」，创建可向子网 34 消费、可用额度至少 5 分的 Agent，用 n8n 的 Header Auth 保存测试凭证，通过 `X-Agent-Key` 向页面给出的地址 POST 上述 JSON。重复一次，再撤权并尝试新单。请勿使用真实付款密钥。

Check `decision` in the JSON response. Expect `ALLOW`, `REPLAY`, then `DENY_REVOKED`. HTTP 200 alone does not indicate approval. A different order ID can create another hold before revocation.

查看 JSON 中的 `decision`，依次应为允许、重放、撤权后拒绝。HTTP 200 仅表示接口返回成功。撤权前更换单号可能产生新的预留。

**2 · Check isolation / 检查隔离**

[Three-subnet comparison · 三子网对照](tests/multisubnet/) — Use a fresh active spending agent with no subnet restriction and enough budget for all three orders. Send the same order ID with `netuid` 34, 64 and 51. Each publisher gets a separate hold. Omit `netuid` only for Legacy orders. Both the Gamma Exit client and SDK + SQLite reference passed 60/60 cumulative local checks using public specifications. No paid requests or measured savings.

换用未撤权、不限子网且额度足够三单的消费 Agent。用同一单号分别指定子网 34、64、51，每家独立预留。只有旧版无子网订单才省略子网编号。基于公开规范的本地对照中，Gamma Exit 客户端和自建 SDK + SQLite 方案均通过累计 60 项检查。未发起付费请求，也未测出节省的工时或费用。

**3 · Delegate / 发放子级授权**

`POST /api/delegate` — Use a fresh, active parent agent’s spending key in `X-Agent-Key`. The example grants up to 5 credits on subnet 34 for at most 600 seconds, subject to the parent and workspace limits. The response returns the child key once. Keep it private.

另建有消费权的父级 Agent，使用它的工具密钥作为 `X-Agent-Key`。示例授予子级在子网 34 最多 5 分、最长 600 秒的权限，受父级和工作区限制。子级密钥仅在签发时返回，请妥善保存。

```json
{"name":"A1","units":5,"scope":34,"lifetime":600,"automatic":true}
```

On `RETRY`, check state first. Delegation uses a child name. For a gateway order retry, reuse the original order ID and payload.

遇到 `RETRY` 先核对状态。子授权按名称创建，不接收订单号。重试网关订单时才需沿用原单号和原请求内容。

**4 · Export before reset / 重置前导出**

On revocation, pending orders go to the designated active successor if eligible, otherwise to the organisation. The full local server checks every second for mock receipts due for review. Manual mode retains the owner-selected exercise. It cannot prove a live charge. The two-order demo and n8n sandbox have separate sessions lasting 30 days and 24 hours respectively. Export the handover before resetting.<br>
撤权时，沙盒将未结订单交给服务范围匹配、仍有效且未被连带撤权的指定接手人，否则由企业接管。完整本地服务每秒检查哪些模拟回执已到查询时间，手动演练仍可由管理员选择回执。它无法证明真实扣款。双单演练和 n8n 沙盒的访问期分别为 30 天和 24 小时，互不串账。重置前请先导出交接单。

</details>

## Release and authorship · 发布与署名

<details>
<summary><strong>19 · Bilingual checks for the MVP, deck and PDF · MVP、路演与 PDF 双语验收</strong></summary>

**MVP · 交互页面** — Check `/`, `/?handover=1`, `/audit` and `/workspace` on mobile and desktop with `?lang=en` and `?lang=zh`. The English (UK) / 中文 switch must preserve the session, orders, forms, grants, keys and progress. Include new screens and copy in both languages.

在手机和电脑上按上述路径和参数检查首页、交接演练、签名演练及 n8n 工作区。页头切换英式英文与中文时，须保留会话、订单、表单、授权、密钥及进度。新增页面和文案同步提供双语。

**Deck and PDF · 路演与 PDF** — At `/deck` and `/deck#1`, show both languages by default on all six slides, including headings, explanations, results and navigation. Preserve slide position on language changes and both languages in the PDF.

两个路演入口默认六页中英同屏，覆盖标题、说明、结果和导航。切换语言保留页码，PDF 保留双语。

**Reproduce the demo · 复现演示**<br>
Run `node mvp.mjs` with Node 24 or later. Open `/deck#1` on the same server and follow Atlas’s request from approval to the final bill. To check both languages from source after installing dependencies, run `node --test tests/bilingual.test.js tests/deck.test.js`.<br>
用 Node 24 或更高版本运行 `node mvp.mjs`。在同一服务打开 `/deck#1`，跟着 Atlas 从申请用钱走到查账。要从源码检查两种语言，安装依赖后运行 `node --test tests/bilingual.test.js tests/deck.test.js`。

</details>

<details>
<summary><strong>20 · Originality &amp; AI Disclosure · 原创声明与 AI 使用说明</strong></summary>

Gamma Exit was conceived and led by Ethan, who is responsible for the product vision, core concepts, design decisions and overall project direction.

Gamma Exit 由 Ethan 原创构思并主导，负责产品愿景、核心理念、设计决策及项目整体方向。

AI tools assisted with technical research, architecture exploration, software development, testing and documentation.

AI 工具参与了技术研究、架构探索、软件开发、测试及文档编写。

Ethan retains final decision-making authority and responsibility for the project.

Ethan 对项目拥有最终决策权并承担项目责任。

</details>

## License · 开源许可

Gamma Exit is licensed under the [Apache License, Version 2.0](LICENSE). Third-party components retain their own licences. See the [third-party notices for the offline build](tools/offline/THIRD-PARTY-LICENSES.txt).

Gamma Exit 采用 [Apache 2.0 许可证](LICENSE)。第三方组件仍遵循各自的许可证，详见[离线版第三方许可说明](tools/offline/THIRD-PARTY-LICENSES.txt)。
