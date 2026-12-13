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

**Gamma Exit is building economic continuity infrastructure for autonomous agents on Bittensor.**<br>
**Gamma Exit 致力于为 Bittensor 上的自主 Agent 构建经济责任连续性基础设施。**

## Start here · 项目导览

<details>
<summary><strong>Who follows up when an agent leaves? · Agent 退出后，谁来核清旧账？</strong></summary>

**The handover problem · 交接难题**

A team may need to stop an agent from placing new orders at any time. Revoking access leaves one question open. Who will check the original receipts and reconcile each outstanding charge?

企业需要随时收回 Agent 的下单权限。撤权后，谁来逐笔核对原始回执，查清每笔未结订单的费用？

**How Gamma Exit handles it · Gamma Exit 如何处理**

In the simulation, the organisation takes responsibility for open orders when A loses access. B can accept the reconciliation work without inheriting A’s spending authority.

在模拟演练中，A 的权限被撤销后，企业先接管未结订单。B 可以接手核账，但不会继承 A 的消费权限。

</details>

<details>
<summary><strong>Which order was charged? · 两次响应都丢了，哪笔订单扣了钱？</strong></summary>

**Scenario · 场景**

Agent A submits orders X and Y but receives neither response. The account shows a total charge of **1,200 microUSD**. Before B takes over, can you tell which order incurred the charge?

Agent A 提交了 X 和 Y 两笔订单，两次响应都丢了。账户显示共扣了 **1,200 微美元**。B 接手前，能判断是哪笔订单扣了钱吗？

**What the receipts prove · 回执能证明什么**

The total alone cannot identify the order. If X’s receipt confirms 1,200 microUSD and Y’s receipt is missing, record the charge against X and keep Y’s funds reserved. Release Y’s hold once its final receipt confirms a zero charge.

仅凭总额无法判断。若 X 的回执确认扣费 1,200 微美元，而 Y 的回执仍未查到，就把费用记在 X 名下，继续为 Y 预留资金。等 Y 的最终回执确认扣费为零，再释放这笔预留款。

</details>

<details>
<summary><strong>Try the MVP, explore the tools or view the deck · 体验 MVP、使用工具与查看路演资料</strong></summary>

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

## Handover and reconciliation · 交接与核账演练

<details>
<summary><strong>01 · Inspect a handover · 检查一笔旧单的交接状态</strong></summary>

[检查示例旧单 · Inspect a sample order](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/workspace?example=1)

A 的本地权限已撤，B 已被指定。打开示例即可检查 B 是否接受、能否查原单、费用是否确定、外部权限是否已撤。当前样本缺少接受记录，下一步是请 B 确认接手。可分别导出示例快照和双语报告，关站后使用下方命令复算。

A has lost local access and B has been assigned. Open the example to check acceptance, lookup rights, billing and external revocation. There is no acceptance record, so ask B to confirm. Export both the sample snapshot and the bilingual report. Replay the snapshot offline using the instructions below.

在 [工作区](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/workspace) 的任一订单旁选择「检查交接」。检查读取已载入的快照，分别显示指定、接受、原单查询、计费、外部撤权，以及核对建议。原轮询照常运行。出现「已有更新」时，旧报告仍可导出，选择「重新检查」才生成新结果。原「导出完整记录」仍生成 `workspace.json`。双单演练与工作区各用独立的模拟记录。

In the [workspace](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/workspace), choose **Inspect handover** beside an order. The panel uses the loaded snapshot and separates assignment, acceptance, lookup, billing and external revocation. Polling continues. If records change, the captured bilingual report remains available until you inspect again. **Export all records** still produces `workspace.json`. The two-order exercise and the workspace use separate simulated records.

</details>

<details>
<summary><strong>02 · Two orders, one charge · 两笔订单，一笔扣费</strong></summary>

**Automatic handover · 自动交接**

Choose “Simulate exit and auto-handover”. Grant B 500 separately, spend 100, simulate conflicting charges, retry, supply the final zero bill and spend again. B’s remaining allowance should read 400, 400 and 300. The ledger in section 03 excludes B’s purchases.

选择「模拟 A 退出并自动交接」。单独授予 B 500，消费 100，注入冲突，再试消费，补回零元终账后再消费。B 的剩余额度应依次为 400、400、300。第 03 节的账本不含 B 的独立新单。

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
<summary><strong>03 · Read the ledger · 核对费用、预留与余额</strong></summary>

All amounts below are simulated microUSD. 1,000,000 microUSD equals 1 USD. No wallet or payment required.<br>
下表使用模拟微美元，100 万微美元等于 1 美元。演练无需钱包或付款。

| Evidence · 证据 | Confirmed · 已核费用 | Reserved · 预留 | Internal balance · 内部余量 |
| --- | ---: | ---: | ---: |
| Two open orders · X、Y 均待查 | 0 | 4,000 | 996,000 |
| X confirmed, Y missing · X 已核，Y 无回执 | 1,200 | 2,000 | 996,800 |
| Y finalised at zero · Y 终账为零 | 1,200 | 0 | 998,800 |
| X 1,200 + Y 700 ≠ 1,200 · Both disputed / 双单争议 | 0 | 4,000 | 996,000 |

Each row starts from the same 1,000,000 microUSD budget. The last two rows are alternative outcomes for Y. With a zero bill, release Y’s hold. If the receipts total 1,900 against an account charge of 1,200, keep both orders open and freeze new spending.

每行都按 1,000,000 微美元的初始预算计算。末两行是 Y 的两种可能结果。零元终账可释放 Y 的预留。如果两张回执合计 1,900，账户却只扣了 1,200，则两笔都保留待查，并冻结新消费。

</details>

<details>
<summary><strong>04 · Group handover · 集群交接与分支撤权</strong></summary>

点击「运行集群交接」。父级 A 与三个下级共享 10 分，不能重复分配。B 接手查账后再退出，企业接手，C 的独立授权仍有效。完整工作区可先设置组织预算，选择父级、角色、子网、期限和数量。批量凭据只显示一次。选中身份可批量撤权。暂停会停止依赖分支，恢复使用需重新授权。外部撤权未核实。

Select Run group handover. A and its three descendants share 10 credits. B takes over checks and exits. The organisation assumes responsibility and C retains its independent grant. In the full workspace set the organisation budget first, then choose parent, role, subnet, lifetime and batch size. Batch keys are displayed once. Select grants to revoke in bulk. Pausing stops dependent branches. Issue a fresh grant to resume. External revocation is unverified.

</details>

<details>
<summary><strong>05 · Scale test · 千个智能体与十万笔模拟订单</strong></summary>

**One Human. Thousands of Agents.** We want routine handovers to run automatically so people can focus on exceptions. The simulation tests software behaviour. The time a real administrator would spend remains unknown.

**一个人，管理成千上万个 Agent。** 我们希望让系统自动完成日常交接与核账，人只处理异常。本次模拟验证软件行为，真实管理员需要投入多少时间仍待实测。

Open the [MVP](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/) and select 1,000 agents under Scale test. The browser runs a simulation in memory. In the separate signed SQLite test, 99,300 of 100,000 simulated orders closed automatically. The remaining 500 missing receipts and 200 disputes kept 700 credits reserved. The SQL baseline also had no accounting errors. [Methods and controls](evidence/README.md)

打开[线上工作台](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/)，在「规模实验」选择 1,000 个 Agent。浏览器运行内存模拟。另行开展的本地签名与 SQLite 重启实验中，100,000 笔模拟订单自动核清 99,300 笔，500 笔缺回执，200 笔争议，共保留 700 分。自建 SQL 对照也没有错账。[复现与对照](evidence/README.md)

</details>

## Design and alternatives · 设计依据与替代方案

<details>
<summary><strong>06 · Why Bittensor? · 为什么从 Bittensor 切入</strong></summary>

Bittensor · Tools and Infrastructure / 工具与基础设施 · SN34 Yugos · SN64 Chutes · SN51 Lium

[Bittensor Gamma](https://www.bittensor.com/docs/guides/gamma) lets a coldkey move unspent deposits. [Yugos](https://www.yugos.ai/docs/gamma) credits a service balance to a hotkey. Moving a deposit cannot reclaim that balance. A shared hotkey alone cannot distinguish an organisation’s internal agents.

Bittensor Gamma 允许 coldkey 迁移尚未使用的链上存款。在 Yugos，已入账的服务余额仍关联原 hotkey。共用一把签名钥时，服务商无法仅凭该签名识别企业内部的 A 和 B。

The [Gamma API](https://api.yugos.ai/v1/gamma/openapi.json) already supports receipt lookup by protocol and the original idempotency key. A null response leaves the charge unknown. Gamma Exit links a business request to its delegation and preserves a responsible handler after revocation.

Yugos 原生支持按协议与原幂等键查回执。空结果不能证明零扣费。Gamma Exit 把业务委托与原单关联，让旧授权终止后仍有人负责查账。[重试规则 · Retry guidance](https://www.yugos.ai/docs/errors)

</details>

<details>
<summary><strong>07 · Who receives the next checks? · 谁获得下一批核账任务</strong></summary>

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
<summary><strong>08 · Alternatives · 竞品与自建方案对照</strong></summary>

| Option · 方案 | Handover question · 交接时要核实什么 |
| --- | --- |
| Wallet permissions · 钱包授权 | When signing rights expire, who follows up on earlier orders?<br>签名权限到期后，谁跟进此前的订单？ |
| Model gateway · 模型网关 | Can B retrieve A’s receipt without submitting a new request for service?<br>B 能否在不重复下单的情况下取回 A 的回执？ |
| Gamma and Yugos · 链上存款与服务余额 | After the deposit moves, what credit remains tied to the old hotkey?<br>存款迁移后，旧 hotkey 仍关联多少服务余额？ |
| Gamma Exit sandbox · 交接沙盒 | Can B take over reconciliation without inheriting A’s spending power?<br>B 能否只接手核账，不继承 A 的消费权？ |

A gateway, the same original keys, a durable queue and a good reconciliation script may match this workflow. Gamma Exit brings the revocation time, original delegation, handler, holds and unresolved evidence into one reproducible report. With equal lookup rights, compare old-agent authorisations after revocation, unsupported clearances, and human steps per handover on identical evidence. No customer savings are claimed.<br>
原生查单、持久队列、企业网关和自建脚本有可能做到相同结果。我们的可检验价值是把撤权截止点、旧单原委托、接手人、预留及未决依据集中到一份可复算的交接单。应在同一批订单、相同查询权限下对照撤权后违规签发、误结清和人工步骤，企业降本尚未证实。

</details>

<details>
<summary><strong>09 · Potential buyers and pilot criteria · 潜在客户与付费试点条件</strong></summary>

**Who might pay?** Start with platform teams whose agents share a billing account and frequently change hands. We would test a subscription per shared account with the engineering lead who pays for manual reconciliation. Teams that rarely have an unresolved order may be better served by their existing gateway and a spreadsheet.

**谁可能付费？** 首先面向多个 Agent 共用一个计费账户、经常交接任务的平台团队。我们计划向承担人工核账成本的工程负责人验证按共享账户订阅的意愿。若未结订单很少，现有网关加一张表格可能已经够用。

**What would justify a purchase?** Compare the same timed-out orders under both workflows. Count orders left without an owner, duplicate charges and staff time. A paid pilot only makes sense if the expected savings exceed integration and subscription costs. Willingness to pay remains unverified.

**什么情况下值得买？** 用同一批超时订单比较两种流程，统计无人跟进的订单数、重复扣费金额和核账工时。只有预计节省的成本超过接入费和订阅费，才值得开展付费试点。目前尚未验证付费意愿。

</details>

## Setup and verification · 本地运行与验证

<details>
<summary><strong>10 · Run locally or offline · 本地运行与离线打包</strong></summary>

**Zero-install MVP · 免安装演练**　Use Node.js 24+ and run `node mvp.mjs`. Open the address printed in the terminal. Two-order and group handovers, scale replay, policy trials, export and slides work offline. The sample check, workspace and signature lab open the hosted site in this minimal edition. For the full local edition, run the commands below.<br>
有 Node.js 24 即可运行 `node mvp.mjs`，在浏览器打开终端显示的地址，无需 npm 安装。双单与集群交接、规模实验、激励、导出、路演均可离线运行。示例检查、工作区与验签入口跳转到在线版。完整本地版本使用以下命令。

```sh
npm ci
npm run build
npm test
GE_ENGINE=edge npm start
```

**Full offline edition · 完整离线版**　After installing dependencies, run `node tools/build.js --offline` and copy `dist/offline/` to a machine with Node 24+. Run `node mvp.mjs` there for all demos, including sample inspection. Run `node inspect-handover.mjs` with the flags in section 11 to replay a snapshot. No connection to the original site is needed.

安装依赖后运行 `node tools/build.js --offline`，复制 `dist/offline/` 至装有 Node 24+ 的机器。在该目录运行 `node mvp.mjs` 可离线使用所有演练和检查功能。将第 11 节复算命令的脚本路径替换为 `inspect-handover.mjs` 即可使用打包的检查器。

</details>

<details>
<summary><strong>11 · Replay a snapshot · 离线复算交接快照</strong></summary>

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

V01–V11 覆盖只读复算、证据顺序和隔离。V12 需另在 390、1440 宽的浏览器切换语言，验证检查无新增请求、刷新保留旧报告、重新检查反映新数据。 / V01–V11 cover replay, ordering and isolation. For V12 also switch languages at 390 and 1440 px, verify zero inspection requests and check that refresh preserves the old report until reinspection.

</details>

<details>
<summary><strong>12 · History format and privacy · 历史记录格式与脱敏要求</strong></summary>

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
<summary><strong>13 · Verify an export · 独立复核双单导出与 SDK 验签</strong></summary>

**Check the two-order MVP export · 复算双单工作台导出的交接单**

```sh
node tests/verify-export.mjs gamma-exit.json
```

This separate checker recomputes the two fixed orders, balances, policy scores and dispatch without importing application logic. A passing file can still be synthetic or forged.<br>
独立脚本按公开样例检查订单、余额、评分与分配，不依赖应用计算代码。通过仅说明内部一致，不证明文件来源、日志完整性或真实扣费。

Optional SDK checks use Python 3.12. Create a virtual environment, install [requirements.txt](requirements.txt) and run `npm run test:sdk`.<br>
可选 SDK 验签使用 Python 3.12。在虚拟环境中安装上述依赖，再运行同一条测试命令。

</details>

<details>
<summary><strong>14 · Connect n8n · 接入 n8n 并测试三子网隔离</strong></summary>

For n8n, create a sandbox agent in `/workspace`. POST `{"netuid":34,"order":"job-1","units":5}` to the displayed URL using an `X-Agent-Key` Header Auth credential. Repeat once, revoke and try a fresh order. Never use a live payment key.<br>
在工具沙盒创建 Agent，用 n8n 的 Header Auth 保存测试凭证，通过 `X-Agent-Key` 向页面给出的地址 POST 上述 JSON。重复一次，再撤权并尝试新单。请勿使用真实付款密钥。

[Three-subnet comparison · 三子网对照](tests/multisubnet/) — Send the same order ID with netuid 34, 64 and 51. Each publisher gets a separate hold. Omit netuid only for an unscoped Legacy workflow. The SDK + SQLite reference also passed all 60 three-service checks. No paid orders or measured savings.<br>
用相同单号分别指定子网 34、64、51，每家独立预留。只有旧版无子网流程才省略 netuid。自建 SQLite 加官方 SDK 同样通过三网 60 项检查。未发起付费订单，尚无工时或金额节省证据。

`POST /api/delegate` · 使用父级工具密钥作为 `X-Agent-Key`。请求体示例 / Supply the parent's tool key in `X-Agent-Key`. Example body — `{"name":"A1","units":5,"scope":34,"lifetime":600,"automatic":true}`. 返回的子级密钥只展示一次，不得公开。并发冲突返回 RETRY 时，核对状态后用原单号重试。 / Keep the one-time child key private. On RETRY check state and retry the original order ID.

The n8n sandbox transfers orphaned holds to the organisation. The local server polls automatic mock receipts every second. Manual mode retains the owner-selected exercise. It cannot prove a live charge. The two-order lab and the n8n sandbox have separate records and expire after 30 days and 24 hours respectively. Export the handover before resetting.<br>
n8n 沙盒在撤权时把未结订单交给企业。本地服务每秒检查自动模拟回执，手动演练仍可由管理员选择回执。它无法证明真实扣款。双单演练和 n8n 沙盒的访问期分别为 30 天和 24 小时，互不串账。重置前请先导出交接单。

</details>

<details>
<summary><strong>15 · Evidence and limits · 验证证据与适用边界</strong></summary>

[Localnet log · 本地链日志](tests/custody/n8n-localnet.txt) · [Reproduction steps · 复现步骤](tests/custody/) · [Pairwise policy tests · 策略对照测试](tests/race.test.js)

All four views use native browser controls, shared styles and routing. The two-order desk and deck share one script. The n8n sandbox and signature lab load their own scripts only when opened. The signature lab has a separate single-order audit format and a legacy disclosure exercise. Its exports cannot be checked with the two-order script.<br>
四个入口使用浏览器原生控件，共用基础样式和页面路由。双单工作台与路演使用同一份脚本。n8n 和签名演练按需加载。签名演练保留旧版单笔披露规则，单笔审计导出不适用双单复算脚本。

The separate n8n experiment used Subtensor localnet subnet 2 and a mock provider. The hosted demo does not settle live SN34 charges. A gateway can refuse new requests only on paths it controls. Copied keys and previously signed requests remain risks. Internal handover does not automatically transfer external payment obligations.

独立 n8n 联测使用 Subtensor 本地链子网 2 和模拟服务商。在线演示没有真实 SN34 结算。网关只能控制经它发起的新授权，不能追回已签请求或让其他私钥副本失效。内部责任交接不会自动改变对外付款义务。

`npm test` 包含重启、101 单、顺序与退款回归。工作区导出含完整历史，不含密钥。本地 SQLite 在工作区访问到期后保留脱敏历史。托管适配器仅随请求推进，关闭页面后不会持续后台轮询。V17.0 的真实案例、专职 Agent 和独立替代实现均待验证。

`npm test` covers restarts, 101 orders, receipt order and refunds. Workspace exports include full history without keys. Local SQLite keeps a key-free archive after workspace access expires. The hosted adapter advances on requests only. Closing the page stops browser polling. Field evidence, a specialist agent and independent replacement remain unverified.

</details>

## Vision, release checks and authorship · 项目愿景、发布检查与原创声明

<details>
<summary><strong>16 · From Bittensor to the agent economy · 从 Bittensor 到智能体经济</strong></summary>

**Built for Bittensor. Designed for the agent economy.**

**为 Bittensor 而构建，为智能体经济而设计。**

As Bittensor evolves into an open marketplace for intelligence, autonomous agents may become both consumers and providers of economic services.

随着 Bittensor 向开放的智能市场演进，自主智能体可能同时成为经济服务的消费者与提供者。

The lifetime of an agent may be measured in seconds. The economic obligations it creates may last far longer.

一个智能体的生命周期可能只有几秒钟，而它所产生的经济责任可能持续得更久。

Gamma Exit starts with Bittensor’s Gamma and subnet services. Its core principles — revocable authority, persistent obligations and verifiable handover — could extend to AI service platforms, cloud infrastructure, enterprise agent systems and other Web3 payment networks.

Gamma Exit 从 Bittensor 的 Gamma 与子网服务出发。其核心原则——授权可撤销、责任可延续、交接可验证——未来有潜力延伸至 AI 服务平台、云计算基础设施、企业智能体系统及其他 Web3 支付网络。

**Our ambition is to help Bittensor pioneer an open standard for economic continuity in the agent economy.**

**我们的愿景是推动 Bittensor 率先探索智能体经济中经济责任连续性的开放标准。**

*Cross-platform applicability and independent adoption remain to be validated.*

*跨平台适用性及独立第三方采用仍有待验证。*

</details>

<details>
<summary><strong>17 · Deck and PDF checks · 六页路演与 PDF 双语验收</strong></summary>

The public `/deck` and `/deck#1` links must show Chinese and British English together on all six slides by default. This applies to headings, explanations, results and navigation. Keep both languages in the PDF. Language switches must retain the current slide. Check with `node --test tests/deck.test.js` before publishing. Then verify the original links on mobile and desktop.

公开链接 `/deck` 和 `/deck#1` 默认中英同屏，六页标题、正文、结果和导航都要有中文与英式英文。无需参数或手动切换。切换语言保留页码，PDF 同样保留双语。发布前运行 `node --test tests/deck.test.js`，再用原链接检查手机和电脑显示。

</details>

<details>
<summary><strong>18 · MVP release checks · MVP 双语发布验收</strong></summary>

首页、签名演练和 n8n 工作区必须持续提供中文和英式英文，页头保留 English (UK) / 中文切换。切换不能重置订单、表单、授权、密钥或演练进度。新增页面和文案须同时交付两种语言。Deck 默认中英同屏。改版或更换入口后也要执行这些检查。

The dashboard, signature demo and n8n workspace must support Chinese and British English (en-GB). Keep the language switch in the header and preserve the current session, orders, forms, permissions, keys and exercise progress. Repeat after redesigns or entry point changes. Ship new screens and copy in both languages. Keep the public deck bilingual by default.

Run `node --test tests/bilingual.test.js tests/deck.test.js` before publishing. Check /, /audit and /workspace on mobile and desktop, including ?lang=en and ?lang=zh, then verify the public links again.

发布前运行 `node --test tests/bilingual.test.js tests/deck.test.js`。在手机和电脑上检查 `/`、`/audit`、`/workspace`，分别验证 `?lang=en` 和 `?lang=zh`，发布后复查原公开链接。

</details>

<details>
<summary><strong>19 · Originality &amp; AI Disclosure · 原创声明与 AI 使用说明</strong></summary>

Gamma Exit was conceived and led by Ethan, who is responsible for the product vision, core concepts, design decisions and overall project direction.

Gamma Exit 由 Ethan 原创构思并主导，负责产品愿景、核心理念、设计决策及项目整体方向。

AI tools, assisted with technical research, architecture exploration, software development, testing and documentation.

AI 工具参与了技术研究、架构探索、软件开发、测试及文档编写。

Ethan retains final decision-making authority and responsibility for the project.

Ethan 对项目拥有最终决策权并承担项目责任。

</details>
