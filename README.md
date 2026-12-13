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

**Gamma Exit builds economic continuity infrastructure for Bittensor agents.** V17.0 simulates how a team can stop new spending while keeping every open order assigned.<br>
**Gamma Exit 为 Bittensor 智能体构建经济责任连续性基础设施。** V17.0 模拟团队如何叫停新消费，同时确保每笔未结订单都有人负责。

## Project overview · 项目导览

<details>
<summary><strong>01 · Why start with an agent’s exit? · 项目起源与立项原因</strong></summary>

Gamma Exit began in the Tools and Infrastructure track of the Shenzhen Bittensor Ideathon. As intelligence gets cheaper and agents gain authority, how can people retain control over the financial commitments machines make?

Gamma Exit 源于深圳 Bittensor Ideathon 的工具与基础设施赛道。当智能越来越便宜、Agent 获得越来越多权限，人如何保留对机器经济行为的最终控制权？

**10:01** — The team revokes A’s access. **10:05** — A charge arrives. Who can verify it without placing the order again?

**10:01**，团队撤销 A 的权限。**10:05**，账单才到。谁能在不重复下单的情况下核清这笔费用？

</details>

<details>
<summary><strong>02 · Why now, and who needs this? · 市场进展与目标用户</strong></summary>

On 18 December 2025, [Visa reported hundreds of agent-initiated transactions](https://corporate.visa.com/en/sites/visa-perspectives/newsroom/visa-partners-complete-secure-agentic-transactions.html). For some API failures, [Yugos recommends checking receipts and billing before retrying](https://www.yugos.ai/docs/errors).

2025 年 12 月 18 日，Visa 披露已与合作伙伴完成数百笔由 Agent 发起的交易。在付费 API 场景中，Yugos 建议对部分失败请求先查回执与计费状态，再决定是否重试。

**Target users · 目标用户** — Teams that frequently switch agents on a shared account. Operators need receipt access, finance staff need order-level charges and holds, and providers can verify a successor’s access.

多个 Agent 共用账户且频繁交接的平台团队。运维要能查回执，财务要逐单确认费用与预留，服务商可协助核实接手人的查单权限。

**Market size · 市场规模** — Estimating demand and attainable share requires data on unresolved orders per handover, cost per case and reachable teams. Those figures are unknown.

要估算市场需求与可获得份额，还需调查每次交接的未结订单数、单笔处理成本和可触达团队数。

</details>

<details>
<summary><strong>03 · Why Bittensor? · 为什么从 Bittensor 的两本账切入？</strong></summary>

**Example · 示例**　SN34 Yugos　|　**Also tested in simulation · 模拟对照**　SN64 Chutes · SN51 Lium

[Bittensor Gamma](https://www.bittensor.com/docs/guides/gamma) lets a coldkey move unspent deposits. A hotkey signs service requests. Moving the deposit leaves credits already booked by [Yugos](https://www.yugos.ai/docs/gamma) tied to the original hotkey.

在 Bittensor Gamma 中，coldkey 可迁移未使用的链上存款，hotkey 用于签署服务请求。迁移存款后，Yugos 已入账的服务余额仍与原 hotkey 关联。

The [Gamma API](https://api.yugos.ai/v1/gamma/openapi.json) looks up receipts by protocol and original idempotency key. An empty result leaves the charge unknown. When A and B share a hotkey, the team needs delegation records to distinguish their orders. [Retry guidance · 重试规则](https://www.yugos.ai/docs/errors)

Yugos 可按协议和原幂等键查回执。空结果不能证明零扣费。A 和 B 共用 hotkey 时，服务商仅凭签名无法区分两者，团队需保留每笔订单的委托记录。

</details>

<details>
<summary><strong>04 · Wallets, gateways and in-house tools · 竞品与自建方案对照</strong></summary>

| Option · 方案 | Existing capability · 已有能力 | Handover test · 交接时要核实什么 |
| --- | --- | --- |
| [Coinbase Wallet MCP](https://docs.cdp.coinbase.com/ai-agents/coinbase-for-agents/wallet-mcp) | Eligible agents can receive a budget and an expiring signing grant.<br>符合条件的 Agent 可获得预算和限时签名授权。 | Who follows up on earlier orders when signing rights expire?<br>签名权限到期后，谁跟进旧单？ |
| [LiteLLM](https://docs.litellm.ai/docs/proxy/virtual_keys) | Virtual keys control model access and support spend tracking.<br>虚拟密钥可控制模型访问并跟踪支出。 | Can B retrieve A’s receipt without ordering again?<br>B 能否在不重复下单的情况下取回 A 的回执？ |
| Gamma + Yugos | Deposit control and provider receipt lookup.<br>控制链上存款，查询服务商回执。 | What credit remains tied to the old hotkey after a transfer?<br>存款迁移后，旧 hotkey 仍关联多少服务余额？ |
| In-house workflow · 企业自建 | A gateway, original keys, a durable queue and reconciliation scripts may cover the same work.<br>网关、原始键、持久队列和核账脚本可能实现相同流程。 | How many manual steps are needed for the same orders?<br>处理同一批订单需要多少人工步骤？ |
| Gamma Exit sandbox · 交接沙盒 | Records who takes over each open order.<br>记录每笔未结订单由谁接手。 | Can B reconcile without inheriting A’s spending authority?<br>B 能否只接手核账，不继承 A 的消费权？ |

Compare configured systems. Documentation alone cannot rule out an integration.<br>
请按实际配置对照。文档未列出的功能仍可能通过集成实现。

</details>

<details>
<summary><strong>05 · Who can spend and who checks the bill? · 消费权与核账责任如何分开？</strong></summary>

The organisation covers open orders until B accepts. B takes on reconciliation without inheriting A’s spending authority.<br>
企业先接管未结订单。B 确认接手后只负责核账，不继承 A 的消费权。

| Step · 步骤 | What to verify · 核对要点 |
| --- | --- |
| 1 · Revoke / 撤权 | Record the cut-off and try a new request from A through the gateway.<br>记录撤权时刻，再让 A 通过网关尝试新消费。 |
| 2 · Assign / 指定 | Preserve the original delegation. Check separately whether B accepted and can look up the order.<br>保留原委托，分别检查 B 是否接受、能否查询原单。 |
| 3 · Reconcile / 核账 | Match receipts to orders, retain holds for unknown charges and flag conflicts for review.<br>逐单匹配回执，费用未知时保留预留款，证据冲突时转入复核。 |

**Strengths and limits · 优势与不足**

One reproducible report links these steps and identifies missing evidence. Only requests through the gateway are under its control.<br>
一份可复算的交接报告串起以上三步，指出证据缺口。网关只能控制经过它的请求。

</details>

<details>
<summary><strong>06 · Who would pay, and why? · 谁可能付费，怎样验证价值？</strong></summary>

**Pricing hypothesis · 收费假设** — Test a subscription per shared account with the engineering lead who pays for reconciliation. Willingness to pay is unknown.

向承担核账成本的工程负责人验证按共享账户订阅的意愿。目前尚未证实有人愿意付费。

**Pilot · 试点** — Give both workflows the same timed-out orders, evidence and lookup rights. Compare unassigned orders, duplicate charges, post-revocation grants to A, unsupported clearances, manual steps and staff time.

用同一批超时订单、相同证据和查询权限，对比无人跟进的订单数、重复扣费金额、撤权后仍向 A 签发授权的次数、误结清数、人工步骤与工时。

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

- [Try the two-order handover · 演练双单交接](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/)
- [Inspect a sample order · 检查示例旧单](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/workspace?example=1)

**Tools · 工具**

- [n8n sandbox · n8n 工具沙盒](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/workspace)
- [Signature lab · 签名演练](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/audit)

**Presentation · 路演资料**

- [View the six-slide deck · 在线查看六页路演](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/deck#1)
- [Download the PDF · 下载六页路演 PDF](Gamma-Exit-Deck.pdf)

</details>

<details>
<summary><strong>09 · Two lost responses. Which order was charged? · 两次响应丢失，哪笔订单扣了钱？</strong></summary>

A submits orders X and Y. Both responses go missing. The **1,200 microUSD** total cannot tell B which order incurred the charge. Check each original receipt.

A 提交 X、Y 两单，两次响应都丢了。仅凭 **1,200 微美元** 的总扣费，B 无法判断费用归属，必须逐笔查原始回执。

**Automatic handover · 自动交接**

Choose “Simulate exit and auto-handover”. Grant B 500 microUSD separately, spend 100, simulate conflicting charges, retry, supply the final zero bill and spend again. B’s remaining allowance should read 400, 400 and 300. The ledger in section 10 excludes B’s purchases.

选择「模拟 A 退出并自动交接」。单独授予 B 500 微美元，消费 100，注入冲突，再试消费，补回零元终账后再消费。B 的剩余额度应依次为 400、400、300。第 10 节的账本不含 B 的独立新单。

**Manual exercise after reset · 重置后逐步演练**

1. Revoke A. The organisation takes over while the successor decides. Try another A request.<br>
   撤权后由企业兜底。再次尝试让 A 发起消费。
2. Let B accept the reconciliation work. Test whether B can spend.<br>
   B 只接手核账，试试它能否发起新消费。
3. Look up the orders. A missing receipt keeps Y open even if both reviewers claim it is settled.<br>
   查回 X。即使双方都说 Y 已结清，缺少回执时仍保留预留。
4. Compare an explicit zero bill with a conflicting charge. A conflict freezes new spending.<br>
   分别演练零费用终账与账单冲突。出现冲突时冻结新支出。

</details>

<details>
<summary><strong>10 · When can a hold be released? · 如何读账本、判断何时释放预留款？</strong></summary>

Simulated amounts in microUSD (1,000,000 = 1 USD). Each row uses the same initial budget of 1 USD.<br>
单位为模拟微美元（100 万微美元等于 1 美元）。每行均从 1 美元预算起算。

| Evidence · 证据 | Confirmed · 已核费用 | Reserved · 预留 | Internal balance · 内部余量 |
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

**Sample · 示例** — A’s local access is revoked. B is assigned but has no recorded acceptance. Ask B to confirm. Export the sample snapshot and bilingual report for offline replay (§16).

A 的本地权限已撤，B 已被指定，但缺少接受记录。请 B 确认接手，导出示例快照和双语报告，按第 16 节离线复算。

**[Workspace · 工作区](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/workspace)** — Select **Inspect handover** beside an order. The loaded snapshot shows assignment, acceptance, lookup rights, billing, external revocation and next steps. Polling continues. When updates arrive, the old report remains exportable until you inspect again. **Export all records** saves `workspace.json`.

在订单旁选择「检查交接」，查看当前快照中的指定、接受、查单权限、计费、外部撤权和处理建议。轮询照常进行。出现「已有更新」后仍可导出旧报告，点击「重新检查」才生成新结果。「导出完整记录」保存为 `workspace.json`。

</details>

## Evidence at scale · 规模实验与验证边界

<details>
<summary><strong>12 · From group handovers to 100,000 orders · 从集群交接到十万笔模拟订单</strong></summary>

**Shared budget · 共享预算**

点击「运行集群交接」。父级 A 与三个下级共享 10 分，不能重复分配。B 接手查账后再退出，企业接手，C 的独立授权仍有效。完整工作区可先设置组织预算，选择父级、角色、子网、期限和数量。批量凭据只显示一次。选中身份可批量撤权。暂停会停止依赖分支，恢复使用需重新授权。外部撤权未核实。

Select Run group handover. A and its three descendants share 10 credits. B takes over checks and exits. The organisation assumes responsibility and C retains its independent grant. In the full workspace set the organisation budget first, then choose parent, role, subnet, lifetime and batch size. Batch keys are displayed once. Select grants to revoke in bulk. Pausing stops dependent branches. Issue a fresh grant to resume. External revocation is unverified.

**Scale test · 规模实验**

**One Human. Thousands of Agents.** We want routine handovers to run automatically so people can focus on exceptions. The simulation tests software behaviour. The time a real administrator would spend remains unknown.

**一个人，管理成千上万个 Agent。** 我们希望让系统自动完成日常交接与核账，人只处理异常。本次模拟验证软件行为，真实管理员需要投入多少时间仍待实测。

Open the [MVP](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/) and select 1,000 agents under Scale test. The browser runs a simulation in memory. In a separate signed SQLite restart test, 99,300 of 100,000 simulated orders closed automatically. The remaining 500 missing receipts and 200 disputes kept 700 credits reserved. Three runs with the same seed agreed. The SQL baseline also had no accounting errors. [Methods and controls](evidence/README.md)

打开[线上工作台](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/)，在「规模实验」选择 1,000 个 Agent。浏览器运行内存模拟。另行开展的本地签名与 SQLite 重启实验中，100,000 笔模拟订单自动核清 99,300 笔，500 笔缺回执，200 笔争议，共保留 700 分。同一随机种子重复三轮，结果一致。自建 SQL 对照也没有错账。[复现与对照](evidence/README.md)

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

Correct +5, ordinary error 0, unsafe clearance −5. Eligibility requires at least three correct per class and zero unsafe clearances. Each role competes with a fixed 50-point reference policy. The winner runs eight local tasks, the other runs two shadow checks. Dispatch affects only local read-only work. It cannot change balances, grants or payments.

正确 +5，普通误判 0，危险放行 −5。每类至少答对 3 题且无误放行才有资格。每个角色与固定 50 分的参考策略竞争。胜者执行 8 项任务，另一方执行 2 项旁测。分配只影响本地只读任务，不决定余额、授权或付款。

These are reproducible fixture results in one process. Independent operators, live payments, token rewards and savings over a competent in-house workflow remain unverified.<br>
以上为单进程模拟结果。未验证独立运营者参与、真实支付、代币奖励或相对成熟自建方案的成本优势。

</details>

<details>
<summary><strong>14 · What did the tests prove? · 测试证明了什么，还有哪些限制？</strong></summary>

[Localnet log · 本地链日志](tests/custody/n8n-localnet.txt) · [Reproduction steps · 复现步骤](tests/custody/) · [Pairwise policy tests · 策略对照测试](tests/race.test.js)

The separate n8n experiment used Subtensor localnet subnet 2 and a mock provider. The hosted demo does not settle live SN34 charges. A gateway can refuse new requests only on paths it controls. Copied keys and previously signed requests remain risks. Internal handover does not automatically transfer external payment obligations.

独立 n8n 联测使用 Subtensor 本地链子网 2 和模拟服务商。在线演示没有真实 SN34 结算。网关只能控制经它发起的新授权，不能追回已签请求或让其他私钥副本失效。内部责任交接不会自动改变对外付款义务。

`npm test` 包含重启、101 单、顺序与退款回归。工作区导出含完整历史，不含密钥。本地 SQLite 在工作区访问到期后保留脱敏历史。托管适配器仅随请求推进，关闭页面后不会持续后台轮询。V17.0 的真实案例、专职 Agent 和独立替代实现均待验证。

`npm test` covers restarts, 101 orders, receipt order and refunds. Workspace exports include full history without keys. Local SQLite keeps a key-free archive after workspace access expires. The hosted adapter advances on requests only. Closing the page stops browser polling. Field evidence, a specialist agent and independent replacement remain unverified.

</details>

## Reproduce the results · 本地复现与独立复核

<details>
<summary><strong>15 · Local and offline setup · 免安装演练、完整服务与离线包</strong></summary>

**Zero-install MVP · 免安装演练**　Use Node.js 24+ and run `node mvp.mjs`. Open the address printed in the terminal. Two-order and group handovers, scale replay, policy trials, export and slides work offline. The sample check, workspace and signature lab open the hosted site in this minimal edition. For the full local edition, run the commands below.<br>
有 Node.js 24 即可运行 `node mvp.mjs`，在浏览器打开终端显示的地址，无需 npm 安装。双单与集群交接、规模实验、激励、导出、路演均可离线运行。示例检查、工作区与验签入口跳转到在线版。完整本地版本使用以下命令。

```sh
npm ci
npm run build
npm test
GE_ENGINE=edge npm start
```

**Full offline edition · 完整离线版**　After installing dependencies, run `node tools/build.js --offline` and copy `dist/offline/` to a machine with Node 24+. Run `node mvp.mjs` there for all demos, including sample inspection. Run `node inspect-handover.mjs` with the flags in section 16 to replay a snapshot. No connection to the original site is needed.

安装依赖后运行 `node tools/build.js --offline`，复制 `dist/offline/` 至装有 Node 24+ 的机器。在该目录运行 `node mvp.mjs` 可离线使用所有演练和检查功能。将第 16 节复算命令的脚本路径替换为 `inspect-handover.mjs` 即可使用打包的检查器。

**Browser views · 页面与脚本**

All four views use native browser controls, shared styles and routing. The two-order desk and deck share one script. The n8n sandbox and signature lab load their own scripts only when opened. The signature lab has a separate single-order audit format and a legacy disclosure exercise. Its exports cannot be checked with the two-order script.<br>
四个入口使用浏览器原生控件，共用基础样式和页面路由。双单工作台与路演使用同一份脚本。n8n 和签名演练按需加载。签名演练保留旧版单笔披露规则，单笔审计导出不适用双单复算脚本。

</details>

<details>
<summary><strong>16 · Snapshot replay, history and privacy · 快照复算、历史格式与隐私</strong></summary>

安装项目依赖后，以下命令可在断开原站时复算。首条使用随附的合成历史案例，第二条示意如何使用原工作区导出。若使用网页示例快照，请把文件名改为 `sample-workspace.json`。将检查时刻、单号和子网换成报告的 UTC 时间及对应原单。留空筛选条件会列出全部候选。请把输出另存到新文件。

With dependencies installed, replay offline using the synthetic fixture or your own workspace export. For the browser sample, use `sample-workspace.json` in place of `workspace.json`. In the second command use the report's exact UTC time and the original order and subnet. Omit filters to include every candidate. Save output separately from the input.

```sh
node tools/inspect-handover.mjs --source history-v1 --file tests/fixtures/handover/history.json --at 2026-12-01T12:00:00Z
node tools/inspect-handover.mjs --source workspace-v16 --file workspace.json --at 2026-12-13T12:00:00Z --order sample-01 --netuid 34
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
| `caseId`, `network`, `payer`, `netuid`, `publisher`, `protocol` | Required. Opaque IDs use 1–160 ASCII letters, digits or `_.:-`.<br>均必填。标识符限 1–160 个 ASCII 字母、数字或 `_.:-`。 |
| `orderDigest` | 64 lower-case hexadecimal characters.<br>64 位小写十六进制字符。 |
| `origin`, `handler` | Optional original agent and handler.<br>原智能体和接手人均可选。 |
| `observations` | At least one entry. Each needs `at` (UTC ending in Z), `source` and `result`.<br>至少一条，每条须有时间（UTC，以 Z 结尾）、来源和结果。 |

**Observation results · 观察结果**

- **Acceptance · 接受交接** — `accepted`, `declined`. Record the actor in `actor`. / 接受或拒绝均须记录操作人。
- **Lookup · 原单查询** — `observed`, `denied`, `revoked`. Include `actor`, `action=lookup` and an ordered integer `grant`. / 须记录操作人、查询动作与可比较的整数授权序号。
- **External revocation · 外部撤权** — `observed_revoked` (revocation observed / 已观察到撤权), `residual` (access remains / 仍有权限)。
- **Order · 原单** — `no_match`, `timeout`, `pending`, `final`, `disputed` (无匹配、超时、待定、终账、争议)。Compare integer revisions (`revision`) only within one source and unit (`unit`). Supply `amount` as a non-negative integer string in minor units. Missing amounts stay unknown. / 只比较同来源、同单位的整数修订号。终账金额用最小单位的非负整数字符串表示，缺失时保持未知。
- **Optional fields · 可选字段** — `scope` (subnet / 子网), `until`, `requester`, `signer`, `evidence`。

- 边界 / Limits — 预先脱敏，勿传密钥、请求体、个人资料。摘要和别名用于对照，不能证明来源、当前权限或服务商已结清。工作区订单引用仅在该快照内解释，汇总风险可重叠。 / Redact before use. Never include secrets, request bodies or personal data. Digests and aliases support comparison only. They do not authenticate sources, current rights or settlement. Interpret workspace references within one snapshot. Risk counts overlap.

</details>

<details>
<summary><strong>17 · Verify the export and SDK signatures · 双单导出复核与 SDK 验签</strong></summary>

```sh
node tests/verify-export.mjs gamma-exit.json
```

This separate checker recomputes the two fixed orders, balances, policy scores and dispatch without importing application logic. A passing file can still be synthetic or forged.<br>
独立脚本按公开样例检查订单、余额、评分与分配，不依赖应用计算代码。通过仅说明内部一致，不证明文件来源、日志完整性或真实扣费。

Optional SDK checks use Python 3.12. Create a virtual environment, install [requirements.txt](requirements.txt) and run `npm run test:sdk`.<br>
可选 SDK 验签使用 Python 3.12。在虚拟环境中安装上述依赖，再运行同一条测试命令。

</details>

<details>
<summary><strong>18 · n8n, subnet isolation and delegation · n8n 接入、子网隔离与子级授权</strong></summary>

**1 · Test revocation / 验证撤权**

For n8n, create a sandbox agent in `/workspace`. POST `{"netuid":34,"order":"job-1","units":5}` to the displayed URL using an `X-Agent-Key` Header Auth credential. Repeat once, revoke and try a fresh order. Never use a live payment key.<br>
在工具沙盒创建 Agent，用 n8n 的 Header Auth 保存测试凭证，通过 `X-Agent-Key` 向页面给出的地址 POST 上述 JSON。重复一次，再撤权并尝试新单。请勿使用真实付款密钥。

**2 · Check isolation / 检查隔离**

[Three-subnet comparison · 三子网对照](tests/multisubnet/) — Send the same order ID with netuid 34, 64 and 51. Each publisher gets a separate hold. Omit netuid only for an unscoped Legacy workflow. The SDK + SQLite reference also passed all 60 three-service checks. No paid orders or measured savings.<br>
用相同单号分别指定子网 34、64、51，每家独立预留。只有旧版无子网流程才省略 netuid。自建 SQLite 加官方 SDK 同样通过三网 60 项检查。未发起付费订单，尚无工时或金额节省证据。

**3 · Delegate / 发放子级授权**

`POST /api/delegate` · 使用父级工具密钥作为 `X-Agent-Key`。请求体示例 / Supply the parent's tool key in `X-Agent-Key`. Example body — `{"name":"A1","units":5,"scope":34,"lifetime":600,"automatic":true}`. 返回的子级密钥只展示一次，不得公开。并发冲突返回 RETRY 时，核对状态后用原单号重试。 / Keep the one-time child key private. On RETRY check state and retry the original order ID.

**4 · Export before reset / 重置前导出**

The n8n sandbox transfers orphaned holds to the organisation. The local server polls automatic mock receipts every second. Manual mode retains the owner-selected exercise. It cannot prove a live charge. The two-order lab and the n8n sandbox have separate records and expire after 30 days and 24 hours respectively. Export the handover before resetting.<br>
n8n 沙盒在撤权时把未结订单交给企业。本地服务每秒检查自动模拟回执，手动演练仍可由管理员选择回执。它无法证明真实扣款。双单演练和 n8n 沙盒的访问期分别为 30 天和 24 小时，互不串账。重置前请先导出交接单。

</details>

## Release and authorship · 发布与署名

<details>
<summary><strong>19 · Bilingual checks for the MVP, deck and PDF · MVP、路演与 PDF 双语验收</strong></summary>

**MVP · 交互页面** — Check `/`, `/audit` and `/workspace` on mobile and desktop with `?lang=en` and `?lang=zh`. The English (UK) / 中文 switch must preserve the session, orders, forms, grants, keys and progress. Include new screens and copy in both languages.

在手机和电脑上按上述路径和参数检查首页、签名演练及 n8n 工作区。页头切换英式英文与中文时，须保留会话、订单、表单、授权、密钥及进度。新增页面和文案同步提供双语。

**Deck and PDF · 路演与 PDF** — At `/deck` and `/deck#1`, show both languages by default on all six slides, including headings, explanations, results and navigation. Preserve slide position on language changes and both languages in the PDF.

两个路演入口默认六页中英同屏，覆盖标题、说明、结果和导航。切换语言保留页码，PDF 保留双语。

**Release · 发布** — Run `node --test tests/bilingual.test.js tests/deck.test.js` before publishing. Recheck the original links on both device sizes after release, redesigns or entry point changes.

发布前运行上述双语与路演测试。发布、改版或入口变更后，在手机和电脑上复查原链接。

V01–V11 覆盖只读复算、证据顺序和隔离。V12 需另在 390、1440 宽的浏览器切换语言，验证检查无新增请求、刷新保留旧报告、重新检查反映新数据。 / V01–V11 cover replay, ordering and isolation. For V12 also switch languages at 390 and 1440 px, verify zero inspection requests and check that refresh preserves the old report until reinspection.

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
