> **Intelligence can be replaced.**<br>
> **Authority must be revocable.**<br>
> **Obligations must survive.**
>
> **智能可以被替换。**<br>
> **授权必须可以收回。**<br>
> **已经形成的责任必须能够延续。**

# Gamma Exit

**Gamma Exit helps teams on Bittensor revoke an agent’s spending authority while keeping someone responsible for every open order.**<br>
**Gamma Exit 帮助 Bittensor 上的团队收回 Agent 的消费权，让每笔未结订单都有人负责核清。**

Bittensor · Tools & Infrastructure · **Prototype with simulated billing / 模拟计费原型**

[MVP · 双单演练](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/) · [Demo Deck · 六页路演](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/deck#1) · [PDF · 下载路演稿](Gamma-Exit-Deck.pdf) · [n8n · 工具沙盒](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/workspace) · [Signature lab · 签名演练](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/audit)

## Why handover matters · 为什么需要交接

A team shares a paid service account across agents. Agent A sends two requests, **X** and **Y**. Both responses time out. The account shows a charge of **1,200 microUSD**. A is gone. Which order should the team close?

一个团队让多个 Agent 共用付费服务账户。A 发出 **X、Y** 两笔请求，两次响应都超时了。账户显示共扣 **1,200 微美元**。A 已退出，团队能结清哪一笔？

The total could mean **1,200 + 0**, **0 + 1,200** or **500 + 700**. A replacement needs the original order references and the authority to investigate. It can do that work without permission to place new orders.

**1,200 + 0、0 + 1,200、500 + 700** 都符合总数。接手者需要原单标识和查账权限。查清旧账，无须同时获得下新单的权力。

**Vision · One Human. Thousands of Agents.** Our goal is to make routine handovers automatic so people can focus on exceptions. The two-order demo is a simulation. The scale test is planned.

**愿景 · 一个人，管理成千上万个 Agent。** 我们希望让系统自动处理日常交接，人只处理异常。当前演练使用两笔模拟订单，规模化能力仍待验证。

## Try it in 30 seconds · 30 秒体验

Use the **MVP** link above. No wallet or payment required. If you have tried it before, export any records you want to keep before resetting.<br>
点击页首 **MVP · 双单演练**，无需钱包或付款。如果已经演练过，重置前请先导出需要保留的记录。

| Action · 操作 | What to look for · 观察结果 |
| --- | --- |
| 1. Select **Revoke A’s access**, then **Test A’s spending**. <br> 撤销 A，再测试 A 新消费。 | The organisation takes over both orders. The gateway rejects A’s new request. <br> 企业接管两笔旧单，网关拒绝 A 的新请求。 |
| 2. Select **Give B read-only access**. <br> 选择「B 只读接手」。 | B can investigate both orders. Its spending allowance is still zero. <br> B 可以查账，消费额度仍为零。 |
| 3. Select **Check both orders**. <br> 选择「查询两笔原单」。 | X cost 1,200. Y has no receipt. The ledger still reserves 2,000 for Y. <br> X 已核费 1,200。Y 缺回执，仍预留 2,000。 |
| 4. Select **Supply final zero bill**. <br> 选择「补回零元终账」。 | The hold drops to zero. The confirmed charge stays at 1,200. <br> 预留归零，已核费用仍为 1,200。 |

For a different outcome after step 3, select **Simulate conflicting charges**. To test a false clearance while Y is missing, select **Simulate joint false clearance**.<br>
也可在第 3 步后选择「模拟金额冲突」，或在 Y 缺回执时选择「双人虚报结清」，观察无证据的结清请求如何被拒绝。

## Missing, zero or disputed? · 缺回执、零费用，还是有争议？

The two-order exercise at [`01ac5c1`](https://github.com/EthanLau1/Eettsor/tree/01ac5c15e4a1f989ada6f30042bc118be987b3d3) starts with a budget of 1,000,000 microUSD (1 USD) and reserves 2,000 per order. The last two rows are alternative outcomes for the same requests. All figures are simulated microUSD.

以提交 `01ac5c1` 为准，双单演练的初始预算为 1,000,000 微美元（1 美元），每单预留 2,000。最后两行是同一组原单的两种分支。表中金额均为模拟微美元。

| Evidence · 证据 | Confirmed · 已核 | Held · 预留 | Balance · 账面余量 |
| --- | ---: | ---: | ---: |
| Only the account total is known · 仅知账户总扣费 | 0 | 4,000 | 996,000 |
| X confirmed, Y missing · X 已核，Y 缺回执 | 1,200 | 2,000 | 996,800 |
| Y finalised at zero · Y 终账为零 | 1,200 | 0 | 998,800 |
| X 1,200 + Y 700 ≠ 1,200 · X first / 先处理 X | 1,200 | 2,000 | 996,800 |

**Known limitation · [Reconciliation code / 核账源码](https://github.com/EthanLau1/Eettsor/blob/01ac5c15e4a1f989ada6f30042bc118be987b3d3/app/exit.js).** In the conflict branch, spending is marked frozen. The balance column shows the ledger balance, even when frozen. Processing X first confirms 1,200. Reversing the order in a local replay confirms 700. Neither sequence establishes which receipt is wrong.

**已知限制。** 冲突分支显示冻结，表中仍列出账面余量。先处理 X 会确认 1,200，本地反向回放却确认了 700。处理顺序无法证明哪张回执有误。

**V14 target.** Dispute both orders, confirm 0 and hold 4,000 in either order until the evidence agrees. Separately grant B a budget and demonstrate a successful purchase, a blocked purchase during the freeze and a successful purchase after correction. A rejection at zero allowance alone cannot prove a freeze works.

**V14 验收目标。** 证据一致前，两单均进入争议，确认 0、保留 4,000，调换顺序结果相同。另给 B 独立额度，依次验证正常消费、冻结时拒绝、修正后恢复。仅凭零额度下的拒绝，无法证明冻结生效。

## How it works · 核心机制

- **Authority · 授权** — Record who may spend and when that permission ends. Requests signed earlier can still incur charges.<br>
  记录谁能消费、权限何时终止。此前已签发的请求仍可能产生费用。
- **Ownership · 跟进责任** — Keep the original agent on the order. The organisation handles it until a successor accepts the work. If B declines, the organisation remains responsible.<br>
  订单保留原委托人。企业先兜底，继任者接受后再移交。B 拒领时由企业继续跟进。
- **Evidence · 核账依据** — Look up the original request. Even two reviewers agreeing to close Y cannot replace its missing receipt.<br>
  按原请求标识查账。即使两位复核者都同意结清 Y，也不能替代缺失的回执。

**Planned interface · 规划接口**

The proposed workflow is `delegate()` → `authorize()` → `revoke()` → `takeover()` → `reconcile()` → `verify()`. These names describe the planned workflow. The runnable entry points are below.

规划中的统一接口依次负责授权、预留与签发、撤权、接管、核账和复核。当前可运行的入口见下文。

## Why Bittensor · 为什么选择 Bittensor

A Bittensor hotkey identifies the signing key. If A and B share it, the signature alone cannot tell the team which internal delegation authorised an order. Gamma Exit adds the original agent, order reference, revocation point and current handler to the record.

Bittensor 的 hotkey 标识签名身份。当 A 和 B 共用它时，仅凭签名无法区分订单来自哪次内部授权。Gamma Exit 将原 Agent、订单标识、撤权截止点和当前跟进人关联起来。

The [Yugos receipt API](https://api.yugos.ai/v1/gamma/openapi.json) requires the `protocol` query parameter and the original `idempotency-key` header. A successful lookup can return `null`, leaving the amount unknown. The two-order exercise simulates this lookup.<br>
Yugos 查询回执需要 `protocol` 查询参数和原 `idempotency-key` 请求头。即使查询成功也可能返回 `null`，此时费用仍未知。双单演练模拟这一查询过程。

The sandbox separates orders by subnet and provider identity. Try the same order ID on **SN34 Yugos**, **SN64 Chutes** and **SN51 Lium**. Each gets a separate hold. The agent’s credit limit spans all three. These are simulated holds. No provider funds move.

沙盒按子网和服务商身份区分订单。在 **SN34 Yugos、SN64 Chutes、SN51 Lium** 使用同一单号，三家分别预留，共享该 Agent 的积分上限。这里只模拟记账，不划转服务商资金。

[Sandbox code · 沙盒源码](app/workspace.js) · [Provider list · 服务商配置](app/services.js) · [Gamma guide · Gamma 指南](https://www.bittensor.com/docs/guides/gamma) · [Yugos billing · 服务计费](https://www.yugos.ai/docs/gamma) · [Retry guidance · 重试说明](https://www.yugos.ai/docs/errors)

## Run locally and verify · 开发者本地运行与复核

For the online demo, use the links at the top. To run locally, use **Node.js 24+** and choose one of the following commands from the repository root.<br>
在线体验请使用页首入口。仅本地运行需要 **Node.js 24+**，在仓库根目录选择以下一种启动方式。

**Two orders and slides · 双单演练与路演**

```sh
node mvp.mjs
```

After the server starts, copy the address printed in the terminal into your browser. Use `/` for the exercise and `/deck#1` for the slides. No npm packages are required. In this mode, n8n and the signature lab open the hosted site.<br>
服务启动后，将终端显示的地址复制到浏览器。默认路径 `/` 打开演练，路径 `/deck#1` 打开路演。无需安装 npm 依赖。此模式下，n8n 和签名演练会跳转到在线站点。

**Full local application · 完整本地应用**

```sh
npm ci
npm run build
npm test
GE_ENGINE=edge npm start
```

**Offline check · 离线复核** — Export the two-order record as `gamma-exit.json`. Run this from the repository root, adjusting the export path as needed.<br>
在双单工作台导出 `gamma-exit.json`。从仓库根目录执行下列命令，文件名可替换为实际路径。

```sh
node tests/verify-export.mjs gamma-exit.json
```

The [offline checker](tests/verify-export.mjs) verifies the fixed orders, balances, scores and task assignments without importing the application logic. A pass establishes internal consistency only. It cannot authenticate a provider, prove a payment or detect every omitted event. The signature lab uses a separate single-order format.

[复核脚本](tests/verify-export.mjs)独立复算固定样例的订单、余额、评分与任务分配。通过仅说明内部一致，无法证明服务商身份、真实付款或日志完整性。签名演练使用独立的单笔格式。

<details>
<summary><strong>n8n and Python SDK · n8n 与 Python SDK</strong></summary>

Create a test agent with at least 5 credits in the n8n workspace linked above or locally at `/workspace`. In n8n Header Auth, set the header name to `X-Agent-Key` and its value to the sandbox key. POST the following JSON to the displayed `/api/gateway` endpoint. Never enter wallet keys.

在页首的 n8n 工具沙盒或本地 `/workspace` 创建至少有 5 积分的测试 Agent。在 n8n 中使用 Header Auth，设置请求头 `X-Agent-Key`，值为沙盒密钥。向页面给出的 `/api/gateway` 地址 POST 以下 JSON。请勿输入钱包私钥。

```json
{"netuid":34,"order":"job-1","units":5}
```

Expect `ALLOW` on a fresh order and `REPLAY` on an identical retry. Revoke the agent and send a new order ID to check for `DENY_REVOKED`. Omit `netuid` only for legacy requests without a subnet.

新单应返回 `ALLOW`，原样重试应返回 `REPLAY`。撤权后换新单号，应返回 `DENY_REVOKED`。仅旧版无子网请求可省略 `netuid`。

For optional SDK checks, use an activated Python 3.12 virtual environment. The [interoperability test](tests/interop.py) verifies signatures using the [pinned Bittensor SDK](requirements.txt).

可选 SDK 检查需要先激活 Python 3.12 虚拟环境。[互操作测试](tests/interop.py)使用[锁定版本的 Bittensor SDK](requirements.txt)验签。

```sh
python -m pip install -r requirements.txt
npm run test:sdk
```

</details>

## Benchmarks · 压力测试与基线

**Existing comparison · 已有对照** — The [three-subnet exercise](tests/multisubnet/) reports **60/60 checks for both** SDK + SQLite and SDK + Gamma Exit. It covers retries, handover and mismatched receipts. A well-built internal gateway and script may do just as well. This test measured neither staff time nor live settlement.

[三子网实验](tests/multisubnet/)记录显示，SDK 加自建 SQLite、SDK 加 Gamma Exit **均通过 60/60 项检查**，覆盖重试、交接和回执错配。成熟的内部网关与脚本也可能做到相同结果。这项实验没有测量人工工时或真实结算。

### V16 targets · V16 待测目标

| Test · 项目 | Target · 目标 |
| --- | --- |
| Simulated workload · 模拟负载 | 1 administrator, 1,000 agents, 100,000 orders <br> 1 名管理员、1,000 个 Agent、100,000 笔订单 |
| Faults · 故障 | Terminate 30% of agents and drop 10% of order responses · 随机终止 30% 的 Agent，丢弃 10% 的订单响应 |
| Automatic reconciliation · 自动核账 | ≥99% correct without human intervention · 无需人工且正确结清的比例 ≥99% |
| Budget and authority · 预算与权限 | 0 overspends or unauthorised signatures after revocation on controlled paths · 超支、受控路径撤权后违规签发均为 0 |
| Accounting · 账务 | 0 duplicate charges, duplicate settlements, incorrect closures or order-dependent outcomes · 重复扣账、重复结算、错误结清、顺序导致结果改变均为 0 |
| Handover · 交接 | 0 lost or unassigned obligations and 0 manual actions for routine handovers · 责任丢失、无人跟进、正常交接人工操作均为 0 |
| Restart · 重启 | Recover 100% of persisted records, checking owners and balances · 恢复 100% 已持久化记录，逐笔核对负责人和余额 |

Fix the observation window and random seed before testing. Divide independently verified, automatically closed orders by **all unique signed orders**. Pending and disputed orders stay in the denominator. A lost response can be recovered by lookup. If evidence never arrives, keep the hold and report the actual rate.

测试前固定观察窗口和随机种子。自动核账率的分子是窗口内无需人工且经独立复核正确结清的订单数，分母为**全部已签发的唯一订单数**，包含未决和争议订单。响应丢失后仍可能查回回执。若证据始终不足，应继续冻结相应预留，如实报告实际核账率。

Compare **btcli / SDK**, **provider tools**, **an internal gateway with a database and scripts**, and **Gamma Exit** under the same permissions, evidence and faults. Vary agent counts and measure integration hours, manual actions per 1,000 orders, management time per 1,000 agents, recovery time, false approvals, false freezes and operating cost. Include outages, late receipts, concurrent revocation and a second handover.

在相同权限、证据和故障下，对照 **btcli / SDK、服务商原生工具、自建网关与数据库脚本、Gamma Exit**。分档增加 Agent 数量，比较接入工时、每千单人工操作次数、每千个 Agent 管理时间、恢复时间、误放行、误冻结与运行成本。覆盖服务离线、回执延迟、并发撤权和接管者再次退出。

## Evidence and limits · 已有证据与边界

| Evidence · 证据 | What it covers · 能说明什么 |
| --- | --- |
| [Handover tests · 交接测试](tests/exit.test.js) | Revocation, fallback, read-only takeover and missing receipts in a fixed simulation. <br> 固定模拟样例中的撤权、企业兜底、只读接手与缺失回执。 |
| [n8n log · 联测日志](tests/custody/n8n-localnet.txt) · [Method · 复现步骤](tests/custody/) | n8n 2.50.9, Subtensor localnet subnet 2 and a mock provider. No mainnet payment. <br> n8n 2.50.9、Subtensor 本地开发链子网 2 和模拟服务商，未使用主网付款。 |
| [Signing tests · 签名测试](tests/interop.py) | SDK verification of locally generated request signatures. A copied key or previously signed request can remain usable outside the gateway. <br> SDK 验证本地请求签名。已复制的密钥或已签请求仍可能在网关之外生效。 |

**Scope of control.** An internal handover changes who follows up. The demo leaves the payer, provider credentials and service balance unchanged. Record local revocation and provider confirmation separately.

**控制范围。** 内部交接改变的是谁负责跟进。演练不会改变付款主体、服务商凭证或服务余额。本地停签与服务商撤权确认需要分别记录。

**Sandbox limits in [`01ac5c1`](https://github.com/EthanLau1/Eettsor/blob/01ac5c15e4a1f989ada6f30042bc118be987b3d3/app/workspace.js).** The n8n workspace uses owner-selected synthetic receipts, allows 12 agent records and 100 orders, and retains the latest 60 events. Revoked identities still count. Workspace sessions last 24 hours. The separate [two-order session](app/session.js) lasts 30 days and keeps up to 64 recent events. Export before resetting.

**沙盒限制。** 该提交的 n8n 工作区由管理员选择模拟回执，最多保存 12 个 Agent 身份和 100 笔订单，仅保留最近 60 条事件。撤权后身份仍占名额。工作区会话有效期为 24 小时。独立的[双单演练会话](app/session.js)有效期为 30 天，最多保留最近 64 条事件。重置前请先导出。

<details>
<summary><strong>Who gets the next check? · 谁获得下一批核账任务？</strong></summary>

[Two policies](app/race.js) independently classify 12 fixed synthetic cases in one process. Each role competes against a 50-point reference. Agreement earns no bonus. The winner runs eight priority checks and the other policy runs two shadow checks. Scores affect read-only tasks only.

[两套策略](app/race.js)在同一进程内独立判断 12 个固定合成案例，各自与 50 分的参考策略竞争。双方一致没有额外奖励。胜者执行 8 次优先核账，另一套策略执行 2 次旁路复核。评分只影响只读任务分配。

| Strategy · 策略 | Score · 得分 | Unsafe clearances · 误放行 | Assigned · 分配 |
| --- | ---: | ---: | --- |
| Clear all · 全结清 | −20 | 8 | 2 shadow · 只读旁测 |
| Hold all or dispute all · 全挂起或全争议 | 20 | 0 | 2 shadow · 只读旁测 |
| Treat missing as zero · 缺回执当零 | 50 | 1 | 2 shadow · 只读旁测 |
| Check evidence · 逐单核证 | 60 | 0 | 8 priority · 优先任务 |

Correct +5, ordinary error 0, unsafe clearance −5. Priority requires beating the reference, at least 3 correct per class of 4, and zero unsafe clearances. [Tests](tests/race.test.js) cover these rules. The exercise does not establish reduced losses or independent operator performance. No tokens are awarded.

正确 +5，普通误判 0，危险放行 −5。获得优先任务须超过参考分、每类 4 题至少答对 3 题且零误放行。[测试](tests/race.test.js)覆盖上述规则。演练不证明损失下降或独立运营者的表现，也不发放代币。

</details>

## Contribute and follow the roadmap · 参与验证与路线图

Can your existing workflow resolve the same orders with less work? [Share a reproducible case](https://github.com/EthanLau1/Eettsor/issues) with the version, redacted inputs, expected result, actual result and manual steps. Use synthetic data or records you have permission to share. Exclude credentials and personal data.

你的现有流程能否用更少的操作核清同一批订单？欢迎[提交可复现案例](https://github.com/EthanLau1/Eettsor/issues)，附版本、脱敏输入、预期结果、实际结果及人工步骤。请使用模拟数据或获准公开的记录，移除凭据与个人信息。

**Planned milestones · 计划中的里程碑**

| Version · 版本 | Acceptance criterion · 验收标准 |
| --- | --- |
| **V14** | Reconcile both orders independently of input order. Automate handover and mock lookup. Recover records after restart. <br> 双单核账与输入顺序无关，自动交接并查询模拟回执，重启后能恢复记录。 |
| **V15** | Enforce a shared budget under concurrent spending. Revoke dependent grants only. Replace agents without losing open orders. <br> 并发消费不突破共享预算，级联撤销依赖授权，替换 Agent 后未结订单仍可追踪。 |
| **V16** | Reproduce the scale test and compare all four approaches. Publish failures and human effort alongside results. <br> 复现规模实验与四组对照，随结果公开失败案例与人工投入。 |
| V17 | Trace authorised SN34 / Yugos orders to real receipts, including unresolved charges, refunds and revisions. <br> 用获授权的 SN34 / Yugos 真实订单核对回执，覆盖未决、退款与修订。 |
| V18 | Let an external developer reproduce the workflow using bilingual documentation, Python SDK, API, MCP or n8n. <br> 外部开发者可依据双语文档，通过 Python SDK、API、MCP 或 n8n 复现流程。 |
| V19 | Verify the same rules with a second independent live provider. SN90 / KubeTEE is the first candidate. <br> 在第二家独立真实服务商验证同一套规则，优先评估 SN90 / KubeTEE。 |
| V20 | Seek sustained use by at least two independent teams before proposing upstream integration. <br> 争取至少两个独立团队持续使用，再提出上游集成建议。 |

**Agents can disappear. Authority must be revocable. Obligations must survive.**<br>
**智能体可以消失。授权必须可以收回。已经形成的责任必须延续。**

Our long-term goal is economic continuity for autonomous agents on Bittensor. We have yet to establish adoption, savings or the need for a separate verification network.

长期目标是让 Bittensor 上自主 Agent 的经济责任在退出后仍能延续。实际采用、成本节省和独立验证网络的价值均待证明。

---

[Source repository · 源码仓库](https://github.com/EthanLau1/Eettsor) · [Proposal permalink · 提案原址](https://github.com/EthanLau1/Eettsor/blob/main/README.md)

Team **Eettsor** · Member **Ethan**<br>
团队 **Eettsor** · 成员 **Ethan**
