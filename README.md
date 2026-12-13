> **Intelligence can be replaced.**<br>
> **Authority must be revocable.**<br>
> **Obligations must survive.**
>
> **智能可以被替换。**<br>
> **授权必须可以收回。**<br>
> **已经形成的责任必须能够延续。**

# Gamma Exit

> **Can you really turn off an AI Agent?**<br>
> **你真的能够关掉一个 AI Agent 吗？**

Team **Eettsor** · Member **Ethan**<br>
团队 **Eettsor**　·　成员 **Ethan**

**Infrastructure for revoking AI agent authority and handing over financial responsibilities · Bittensor SN34 / Yugos**<br>
**AI Agent 权限撤销与经济责任交接基础设施 · Bittensor SN34 / Yugos**

[Open the agent console](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/) · [View the case study](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/deck)<br>
[打开 Agent 管理台](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/) · [看案例演示](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/deck)

[n8n + Subtensor verification · 查看网关撤权联测记录](tests/custody/n8n-localnet.txt)

*Click a heading to expand or collapse it. · 点击标题展开或收起。*

---

<details>
<summary><strong>Project overview · 项目概述</strong></summary>

As intelligence becomes cheaper and agents become more capable, we give them more authority. What grows scarce is **people’s ultimate control over the economic decisions machines make**. When we stop an agent, how can we prove it can no longer spend money and make sure someone honours the commitments it was authorised to make?

当智能越来越便宜、Agent 越来越强大、我们交给它的权限越来越多，真正稀缺的将是**人类对机器经济行为的最终控制权**——叫停 Agent 时，如何证明它不能再花钱，又让此前在授权范围内作出的合法承诺有人接手、继续履行？

**Why build Gamma Exit?** Gamma Exit helps a team stop an outgoing agent from initiating new spending through a controlled gateway and assign each outstanding order to someone who will reconcile it.

**为什么要做 Gamma Exit？** Gamma Exit 帮助团队阻止旧 Agent 通过受控入口发起新消费，并为每笔未结订单指定核账负责人。

**What prompted the project?** If a paid request from Agent A times out just before Agent B takes over, how can B check whether the provider charged for it without placing a second order?

**项目起源于什么问题？** Agent A 发出付费请求后超时，恰好此时换成 Agent B 接手，B 怎样才能在不重复下单的情况下查清原单是否扣费？

</details>

<details>
<summary><strong>Why now? · 为什么是现在？</strong></summary>

Agents can already pay for APIs within a budget. But a team can replace an agent faster than a provider can confirm its last charge. [Yugos advises checking the original request before retrying](https://www.yugos.ai/docs/errors). **If A loses access at 10:01 and the bill arrives at 10:05, who checks it?**

Agent 已经能在预算内付费调用 API。团队换掉一个 Agent 时，服务商可能还没确认最后一笔扣费。[Yugos 建议重试前先核查原请求](https://www.yugos.ai/docs/errors)。**如果 10:01 撤销了 A 的权限，10:05 才收到账单，谁来核对？**

</details>

<details>
<summary><strong>Competitive landscape · 竞争格局</strong></summary>

| Alternative<br>现有方案 | What it controls<br>已解决的问题 | What to check at handover<br>交接时还要确认什么 |
| --- | --- | --- |
| [Coinbase Wallet MCP](https://docs.cdp.coinbase.com/ai-agents/coinbase-for-agents/wallet-mcp) | Eligible agents get a spending limit and an expiring signing grant.<br>符合条件的 Agent 可设置支出上限和有期限的签名授权。 | Who follows up on orders authorised before expiry?<br>授权到期前批准的订单由谁跟进？ |
| [LiteLLM](https://docs.litellm.ai/docs/proxy/virtual_keys) | Virtual keys control model access and track spending.<br>虚拟密钥控制模型访问并追踪支出。 | Can B find A’s original request without resubmitting it?<br>B 能否找到 A 的原请求，避免重复下单？ |
| [Bittensor Gamma](https://www.bittensor.com/docs/guides/gamma) + [Yugos](https://www.yugos.ai/docs/gamma) | Moving the deposit cuts off the old hotkey’s access to those funds.<br>迁走链上存款后，旧 hotkey 无法再动用这笔存款。 | What credit remains with the provider under the old hotkey?<br>旧 hotkey 在服务商处还有多少已入账余额？ |
| [Gamma Exit sandbox](app/workspace.js)<br>Gamma Exit 沙盒 | The gateway rejects A’s new requests and preserves open orders.<br>网关拒绝 A 的新请求，保留未结订单。 | Check that A remains on record, B takes over follow-up and the transfer leaves B’s budget unchanged.<br>核对原授权仍记在 A 名下，B 接手跟进，交接前后 B 的额度不变。 |

</details>

<details>
<summary><strong>Market opportunity · 市场机会</strong></summary>

**Who might pay?** Start with platform teams whose agents share a billing account and frequently change hands. We would test a subscription per shared account with the engineering lead who pays for manual reconciliation. Teams that rarely have an unresolved order may be better served by their existing gateway and a spreadsheet.

**谁可能付费？** 首先面向多个 Agent 共用一个计费账户、经常交接任务的平台团队。我们计划向承担人工核账成本的工程负责人验证按共享账户订阅的意愿。若未结订单很少，现有网关加一张表格可能已经够用。

**What would justify a purchase?** Compare the same timed-out orders under both workflows. Count orders left without an owner, duplicate charges and staff time. A paid pilot only makes sense if the expected savings exceed integration and subscription costs. Willingness to pay remains unverified.

**什么情况下值得买？** 用同一批超时订单比较两种流程，统计无人跟进的订单数、重复扣费金额和核账工时。只有预计节省的成本超过接入费和订阅费，才值得开展付费试点。目前尚未验证付费意愿。

</details>

<details>
<summary><strong>Why Bittensor SN34 and Yugos? · 为什么选择 Bittensor SN34 / Yugos</strong></summary>

[Yugos’s Gamma documentation](https://www.yugos.ai/docs/gamma) links the account balance to the customer’s hotkey, which signs paid requests. [Bittensor’s signing protocol](https://www.bittensor.com/docs/guides/signed-requests) authenticates the signer. If A and B share one signing identity, the signature alone cannot tell the two agents apart.

[Yugos 的 Gamma 文档](https://www.yugos.ai/docs/gamma)说明，账户余额与客户 hotkey 关联，付费调用由该密钥签名。[Bittensor 的签名协议](https://www.bittensor.com/docs/guides/signed-requests)验证请求的签名身份。若 A 和 B 共用同一个签名身份，单看该签名无法区分企业内部的两个 Agent。

Gamma Exit therefore checks authority **before the organisation signs a request**. In a live deployment, the organisation must retain sole control of the signing key, authenticate A and B separately and check every paid request. Connecting a wallet or asking an agent to check its own permissions once is insufficient. An agent with a copy of the key or another payment route could bypass the gateway.

因此，Gamma Exit 把控制点放在**企业签发请求之前**。实际部署需要企业独占签名密钥，分别认证 A 和 B，并让每笔付费请求都经过授权检查。仅连接钱包或让 Agent 自愿查询一次权限，不能建立这种控制。持有密钥副本或另有支付渠道的 Agent 仍可能绕过这个入口。

```text
Owner revokes authority → Old delegation is revoked → Gateway refuses new signing requests from A
负责人撤权 → 旧委托失效 → A 的新签名申请被拒绝

Outstanding order stays on the ledger → B checks it → Reconcile it or keep the dispute open
旧单继续留账 → B 接手查询 → 核清或保留争议

Owner grants a separate limit → B may request signatures within the available budget
负责人另行授额 → B 在可用预算内申请新签名
```

**Scope of the simulation.** The preset scenario uses real sr25519 signatures and verification. Roles, timeouts, provider receipts, balances and points are simulated. The application does not connect to a live wallet, send requests to Yugos, buy inference, spend Gamma or submit on-chain transactions. The Finney SN34 details come from a historical registry snapshot stored in the code. They do not track the live chain. Downloading dependencies requires internet access. Hosting and database usage may count towards platform quotas.

**运行边界**　预设案例的请求签名和验签使用真实的 sr25519 算法。角色、超时、服务端回执、余额和积分均为模拟数据。应用不连接真实钱包，不向 Yugos 发请求，不购买推理、不消耗 Gamma、不提交链上交易。界面中的 Finney SN34 信息来自代码内的历史注册快照，不随链上状态更新。依赖下载需要网络，托管与数据库可能消耗平台配额。

</details>

---

<details>
<summary><strong>Can an agent bypass the gateway? · Agent 能绕过网关付款吗？</strong></summary>

**Adding an HTTP Request node gives the agent another route.** Gamma Exit can enforce revocation only when the gateway controls the payment key and the agent has no other way to pay.

**加一个 HTTP Request 节点，只是多给 Agent 一条路。** 要让撤权生效，Gamma Exit 必须控制付款签名，且 Agent 不能另走其他付款渠道。

#### Moving an existing agent · 如何接管已有 Agent 的付款权限

1. Remove the old payment tools and credentials from n8n. Revoke direct API keys with their issuers and stop automatic top-ups to the old hotkey.<br>
   在 n8n 中移除旧付款工具和对应的 Credentials，到发证方吊销直连 API 密钥，停止给旧 hotkey 自动充值。
2. Have the gateway generate a fresh hotkey and keep its private key inside the signer. The owner uses the coldkey to authorise `gamma move` for the remaining deposit, then checks both balances after finalisation.<br>
   由网关生成新 hotkey，私钥留在签名器内。资金所有者用 coldkey 授权 `gamma move`，迁走旧存款的全部余额，等链上最终确认后核对两边余额。
3. Give n8n only a limited gateway credential. Restrict network access so it cannot reach billing or administration directly. Keep payment keys out of new agents from day one.<br>
   n8n 只领取网关的受限工具凭证。隔离网络，阻断直连计费服务和管理接口的路径。新 Agent 从第一天起就不接触付款私钥。

```text
Owner / 资金所有者 ── authorises / 授权 ──▶ Gamma Exit ── signs / 代签 ──▶ Service / 计费服务
                                               ▲
n8n Agent ───────── requests / 申请消费 ─────────┘
n8n Agent ───────── direct / 直接付款 ──────────✕
```

#### What we verified · 实测结果

We ran n8n 2.50.9 against an isolated gateway and a mock billing service on a local Subtensor network (subnet 2). The gateway used the same hotkey for the on-chain prepayment and the signed service request. The public console uses test credits only.

本次联测使用真实 n8n 2.50.9、独立网关、官方 Subtensor 本地开发链（子网 2）和模拟计费服务。网关用同一把新钥完成链上预付和服务请求签名。公开管理台仍是积分沙盒，未接入主网 SN34 结算。

| Check · 验证项 | Observed result · 实测结果 |
| --- | --- |
| Old hotkey · 旧钥付款 | Paid 0.1 test Gamma before migration. The node rejected the same call afterwards and gave no specific reason.<br>迁移前支付 0.1 测试 Gamma。迁移后节点拒绝了旧钥签署的相同付款调用，未细分原因。 |
| Gateway hotkey · 网关新钥 | Received 99.5961903 test Gamma, paid 0.1 and held 99.4961903 at finalised block 2525.<br>迁入 99.5961903 测试 Gamma，成功支付 0.1，最终区块 2525 余额为 99.4961903。 |
| Direct access · 绕过网关 | From the n8n container, the billing service was unreachable (`ENETUNREACH`) and the gateway’s management path returned HTTP 404.<br>从 n8n 容器直连计费服务时网络不可达，访问网关的管理路径返回 HTTP 404。 |
| Request and retry · 首单与重试 | `ALLOW` → `REPLAY`. The Bittensor SDK verified the signature. The mock service charged once.<br>首单通过，重试未重复扣费。Bittensor SDK 独立验签通过。 |
| Revocation · 撤权 | n8n returned `DENY_REVOKED` on retry. A fresh order from the same container was also denied.<br>撤权后 n8n 重试原单被拒，同一容器换新单号也被拒。 |
| Handover · 旧单交接 | B took over follow-up. A remained the original authoriser and B’s allowance stayed intact.<br>B 接手跟进，原授权记录仍归 A，模拟核销未占用 B 的新额度。 |

[Run log · 实测原始记录](tests/custody/n8n-localnet.txt) · [Code and reproduction steps · 源码与复现步骤](tests/custody/)

**Remaining risk.** Moving an [on-chain deposit](https://www.bittensor.com/docs/guides/gamma) cannot reverse a [Yugos prepayment](https://www.yugos.ai/docs/gamma). Anyone holding a copy of the old key may still spend the old service balance. Treat that exposure as unresolved until the provider confirms it is no longer spendable.

**旧余额风险仍在。** 迁移 [Bittensor 链上存款](https://www.bittensor.com/docs/guides/gamma)无法收回[已向 Yugos 支付的 Gamma](https://www.yugos.ai/docs/gamma)。持有旧私钥副本的人仍可能使用旧账户的服务余额。在确认这笔余额无法继续使用前，不能宣称已全面撤权。

</details>

<details>
<summary><strong>Test with your own n8n assistant · 用自己的 n8n 助手测试</strong></summary>

1. Enter a name and a credit limit, for example ‘Translation assistant’ and 100. Select ‘添加并授权’ (Add and authorise). Save the sandbox key in an n8n Header Auth credential. **The key is shown only once.** Each workspace lasts 24 hours and supports up to 12 agents and 100 orders. Never enter a live key.<br>
   填名称和积分上限，例如翻译助手、100。点「添加并授权」，保存仅显示一次的沙盒密钥到 n8n 的 Header Auth 凭据。每个工作区 24 小时有效，最多 12 个 Agent 和 100 笔订单。不要填真实密钥。
2. In [n8n’s HTTP Request tool](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.httprequest/), select POST and paste the URL from the console. Choose Generic Credential Type → Header Auth. Set Name to `X-Agent-Key` and Value to the sandbox key. Enable Send Body, choose JSON → Using JSON and paste `{"order":"job-1","units":5}`.<br>
   在 [n8n AI Agent 的 HTTP Request 工具](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.httprequest/) 选 POST，粘贴页面提供的 URL。认证选 Generic Credential Type → Header Auth，Name 填 `X-Agent-Key`，Value 用上一步的密钥。启用 Send Body，选择 JSON → Using JSON，粘贴 `{"order":"job-1","units":5}`。
3. Run the node and select ‘刷新记录’ (Refresh records) in the console. Only `ALLOW` creates a new reservation. `REPLAY` does not reserve credits twice. Revoke the agent’s authority and retry. Expect `DENY_REVOKED`. Close the settings, add a second assistant and assign the outstanding order to it for follow-up. The account owner then reconciles the order using the simulated outcome.<br>
   执行节点，管理台点「刷新记录」。只有 `ALLOW` 新增预留，`REPLAY` 不重复扣减。撤权后重试应得到 `DENY_REVOKED`。关闭配置，添加第二个助手，在旧单上指定跟进人，再由负责人按模拟结果核销。
4. The console uses `/api/workspace` to manage a separate ledger for this browser. External tools can only request test credits via `POST /api/gateway`. No payment is made and no external request is signed. A live deployment would require revoking existing direct credentials, isolating the signing service and restricting other payment routes. Configuring this tool alone cannot enforce revocation across all routes.<br>
   管理台调用 `/api/workspace` 管理本浏览器的独立账本。外部工具只能通过 `POST /api/gateway` 申请测试积分。没有实际支付或外部签名。真实接管要求先吊销既有直连凭证，隔离签名服务并限制其他付款渠道，单独配置这个工具无法保证全局撤权。

</details>

<details>
<summary><strong>Run the separate handover simulation · 独立演练</strong></summary>

**You do not need a wallet.** Open the preset scenario to see an order from A that has timed out. Revoke A’s authority and check that the gateway refuses a new request. Have B accept the outstanding task and reconcile the order. Give B a separate spending limit only if it needs to place new orders.

**第一次使用不用连接钱包。** 打开预设案例，你会看到 A 有一笔已超时的模拟订单。撤销 A 的权限并测试拦截，让 B 接收待办、核对旧单。只有需要 B 发起新消费时，才单独授予额度。

| Question<br>你要确认什么 | What to check<br>在演练中看什么 | What this establishes<br>能得出的结论 |
| --- | --- | --- |
| Can A still place orders?<br>A 还能下新单吗？ | After revocation, test A. Look for `A_DENIED` with an empty `proofs` array.<br>撤权成功后测试 A，事件为 `A_DENIED`，本次 `proofs` 为空 | This gateway refused the old delegation before signing. Previously signed requests may still be valid.<br>这个入口在签名前拒绝了旧委托，已签出的请求仍可能有效 |
| What happened to the money?<br>超时的那笔钱去哪了？ | Choose ‘缺失’ (Missing). The ledger keeps 2,000 microdollars in reserve. Choose ‘正常’ (Normal), then ‘重复’ (Duplicate). The total charge stays at 1,200 microdollars.<br>选「缺失」，旧单仍预留 2,000 微美元，再选「正常」和「重复」，累计只扣 1,200 微美元 | The local ledger preserves the reservation and prevents duplicate entries. Only evidence from the provider can establish the actual charge.<br>本地账本保留未决金额并去重，真实扣费仍需服务商证据 |
| What did B take over?<br>B 接手了什么？ | Export the handover report. Before granting B a spending limit, check `originalAuthorization: A`, `handler: B` and `capRemaining: 0`.<br>导出交接单，查看 `originalAuthorization: A`、`handler: B` 和授额前的 `capRemaining: 0` | B takes over follow-up and reconciliation. The original authorisation record and the party responsible for payment remain unchanged.<br>B 接手跟进与核账，原始授权记录和对外付款主体不变 |

</details>

<details>
<summary><strong>Reproduce a handover in the preset scenario · 复现一次交接</strong></summary>

1. In the handover console, inspect `job-1`. Its reservation remains in place after the timeout. The simulation supplies the provider request ID `sim-1` in advance.<br>
   在「交接工作台」查看旧单 `job-1`。超时后保留预留金额，服务端请求号 `sim-1` 由演练预设。
2. Revoke A’s authority and test a new request from A. The gateway increments the delegation `epoch` from 1 to 2. It returns `A_DENIED` for the old epoch before signing.<br>
   撤销 A 的权限，再测试 A 新请求。网关将委托代次 `epoch` 从 1 增至 2，旧代次申请在签名前得到 `A_DENIED`。
3. B may decline, leaving the account owner temporarily responsible, or accept and reconcile the order. Acceptance changes only the handler. The order’s `owner` remains A. Reconciliation constructs queries without resubmitting the original inference request.<br>
   B 可拒收，由负责人暂管，也可接收并核账。接收只改变处理人，订单的 `owner` 仍为 A。核对旧单只构造查询请求，不重发原始推理请求。
4. Select ‘缺失’ (Missing), then ‘正常’ (Normal), ‘重复’ (Duplicate), ‘冲突’ (Conflict) and ‘修订版’ (Revised). Watch the amounts reserved and charged. Each selection updates the current ledger.<br>
   先选「缺失」，再选「正常」「重复」「冲突」「修订版」，观察预留和已扣金额。切换情景会改变当前演练的账本。
5. The account owner grants B a separate spending limit, for example US$0.500000. B needs at least US$0.002000 available for a new order. Granting a limit incurs no charge. If outstanding commitments are covered and spending is not frozen, B may use the remaining budget before the old order is settled.<br>
   负责人单独给 B 授额，例如 0.500000 美元。B 发新单时必须仍有至少 0.002000 美元可用。授额本身不扣款。只要预留足够且未冻结，旧单未结清时也可在剩余额度内发新单。
6. In ‘审计记录’ (Audit log), run the three counterexamples and review the handover report. Export the JSON before resetting. The report contains request digests, events and state, but no reusable signatures. It cannot on its own support independent signature verification or prove that the provider fulfilled the order.<br>
   在「审计记录」运行三项反例、复核交接单。导出 JSON 后再重置。报告记录请求摘要、事件和状态，不含可重发的签名，无法单凭报告独立验签或证明服务商已经履约。

</details>

<details>
<summary><strong>How the ledger changes · 账本如何变化</strong></summary>

Amounts are integers in `microUSD`. One US dollar equals 1,000,000 microdollars. Follow the sequence below from an opening balance of 1,000,000 without placing any new orders through B.

金额字段使用整数 `microUSD`，1 美元等于 1,000,000 微美元。以下从初始总额 1,000,000 顺序执行，期间不发 B 的新单。

| Scenario<br>情景 | Reserved `hold`<br>预留 `hold` | Cumulative charges `charged`<br>累计扣费 `charged` | Available balance `available`<br>账面可用 `available` |
| --- | ---: | ---: | ---: |
| A times out. The receipt is missing or the request is still pending.<br>A 超时，随后回执缺失或仍在途 | 2,000 | 0 | 998,000 |
| Normal receipt, revision 2<br>第 2 版正常回执 | 0 | 1,200 | 998,800 |
| The same revision is read again<br>重复读取同一版 | 0 | 1,200 | 998,800 |
| Two amounts appear for the same revision. The disputed difference is reserved again.<br>同一版出现两种金额，补回争议预留 | 800 | 1,200 | 998,000 |
| Revision 3 sets the cumulative charge to 1,500.<br>第 3 版修订为累计 1,500 | 0 | 1,500 | 998,500 |

`app/ledger.js` checks the account, service, business order ID, request ID, unit, revision and amount limits. A later revision replaces the cumulative charge. Earlier revisions cannot add further charges. If released funds have since been used, a dispute can create a `shortfall`. The ledger maintains `total + shortfall = hold + charged + available`. A balance mismatch or shortfall freezes new spending. A risk flag also sets `spendable` to zero. The mismatch is simulated. The application does not fetch a live provider balance.

`app/ledger.js` 核对账户、服务、业务号、请求号、单位、版本和金额边界。更高版本替换累计金额，旧版本不再入账。若已释放的额度被占用，后续争议可能产生 `shortfall`。账本满足 `total + shortfall = hold + charged + available`。余额不符或出现缺口会冻结新支出，风险标记也会使 `spendable` 归零。余额不符由情景触发，没有实时读取服务商余额。

</details>

<details>
<summary><strong>How the ten review points work · 10 分复核池</strong></summary>

Once A’s authority has been revoked and B accepts the task, `app/review.js` takes a snapshot of the old order. An accurate submission earns five points. A matching review earns five more. Pending, missing and disputed outcomes can all be disclosed honestly. Retries, omissions, false claims of settlement and self-review earn no extra points. A change to a snapshot field invalidates the review and resets the score. Additional queries alone do not.

`app/review.js` 在撤权且 B 接收后，从账本生成旧单快照。按当前状态提交得 5 分，复核一致再得 5 分。待核、缺失和争议都可如实披露。重复操作不累加，漏报、虚假结清、自审情景不新增分数。快照字段变化会使旧复核失效并清零，单纯增加查询次数不会清零。

One visitor can act as the account owner, A, B, the submitter and the reviewer. These roles are simulated, without independent authentication, external validators or on-chain rewards. A full score means only that the disclosure and review exercise is complete.

同一位访客可以操作负责人、A、B、提交方和复核方。角色由程序模拟，没有独立身份认证，也没有外部验证者或链上奖励。满分只表示完成了演练中的披露与核对。

</details>

---

<details>
<summary><strong>Run locally · 本地运行</strong></summary>

Use Node.js 24 or later. Run the following commands from the repository root. The JavaScript-only version does not require Python.

使用 Node.js 24 或更高版本。以下命令在仓库根目录运行。仅运行 JavaScript 版本无需 Python。

```sh
npm ci
npm run build
npm test
GE_ENGINE=edge npm start
```

Open the [local console](http://127.0.0.1:4178/) to create your own workspace. Open the [preset scenario](http://127.0.0.1:4178/#demo) for the handover exercise below. Before switching signing implementations, stop the server. After restarting, reset the simulation to avoid mixing two sets of development identities in one report.

打开 [本地工作台](http://127.0.0.1:4178/)。首页是自建工作区。访问 [预设案例](http://127.0.0.1:4178/#demo) 进入以下演练。切换签名实现前先停止当前服务，重启后重置演练，以免同一份报告混用两套开发身份。

For the default Bittensor SDK implementation, first install the dependencies and build the project as above. Then run these commands in a POSIX environment. We recommend Python 3.12.

要运行默认的 Bittensor SDK 版本，先完成上面的依赖安装和构建，再在 POSIX 环境中执行以下命令。推荐 Python 3.12。

```sh
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
npm run test:sdk
npm start
```

| Setting<br>配置 | Purpose<br>用途 |
| --- | --- |
| `PORT` | Defaults to 4178. The local server listens only on `127.0.0.1`.<br>默认 4178，本地服务仅监听 `127.0.0.1` |
| `GE_DB` | Path to the SQLite file. Defaults to `gamma-exit.sqlite` in the repository root.<br>SQLite 文件路径，默认仓库根目录的 `gamma-exit.sqlite` |
| `GE_ENGINE=edge` | Use the JavaScript engine locally. If unset, the server invokes the Python SDK in a subprocess.<br>本地使用 JS 引擎。未设置时通过子进程调用 Python SDK |
| `PYTHON` | Select the interpreter. By default, the server tries `.venv/bin/python` first, then `python3`.<br>指定解释器。默认优先使用 `.venv/bin/python`，其次为 `python3` |

</details>

<details>
<summary><strong>Optional read-only mainnet check · 可选的主网只读核对</strong></summary>

After installing the SDK, run `python tools/verify_registry.py`. The script queries a public Bittensor Finney archive node and checks the hash of block 9,711,702. It derives the Services storage key from SN34 and [Yugos’s published service hotkey](https://www.yugos.ai/docs/gamma), then checks the registered URL. On success it prints the block number, hash, subnet, publisher and URL. This online check establishes only what was registered at that block. It cannot confirm current availability, agent identity or charges. The console runs without it.

安装上述 SDK 后，运行 `python tools/verify_registry.py`。脚本访问 Bittensor 的公开 Finney 归档节点，核对历史区块 9,711,702 的区块哈希，并按 SN34 和 [Yugos 的公开服务 hotkey](https://www.yugos.ai/docs/gamma) 计算 Services 存储键，核对注册 URL。成功时输出区块、哈希、子网、发布者与 URL。此检查需要网络，只证明该高度的注册信息，不能证明当前可用性、Agent 身份或实际扣费。工作台不依赖该网络检查。

</details>

<details>
<summary><strong>Preset scenario API and concurrency · 预设演练的接口与并发</strong></summary>

The preset scenario uses a same-origin JSON API. Each POST in this section requires `Content-Type: application/json` and an `Idempotency-Key` of 8–80 lower-case letters, digits or hyphens. The body is limited to 2,048 bytes. Send `{}` when there are no parameters. Never submit live credentials or customer data. The workspace and gateway above use separate rules.

预设演练使用同源 JSON API。本节的 POST 请求 都需要 `Content-Type: application/json` 和 `Idempotency-Key`（8 至 80 位小写字母、数字或连字符），请求体上限 2,048 字节。无参数时发送 `{}`。不要发送真实凭据或客户数据。 上文的工作区和网关使用单独的规则。

- `POST /api/demo/reset` creates a new session and returns `state.id` and a `ge_session` cookie. Each reset creates a fresh session, even on retry. The cookie uses `HttpOnly` and `SameSite=Strict`, with `Secure` added over HTTPS.<br>
  `POST /api/demo/reset` 创建新会话，返回 `state.id` 和 `ge_session` Cookie。每次重置都会新建会话，重置请求本身不去重。Cookie 使用 `HttpOnly` 和 `SameSite=Strict`，HTTPS 下附加 `Secure`。
- Send the cookie with subsequent session requests. Subsequent POST requests also require `X-Handoff` to match the current `state.id`. A session lasts 24 hours. Resetting switches the browser to a new session. Previous data may remain until the expired session is cleared.<br>
  后续请求携带该 Cookie。后续 POST 还需要 `X-Handoff` 等于当前 `state.id`。会话有效期 24 小时。重置切换浏览器使用的会话，旧数据可保留到过期清理。
- In the table, `H` stands for `/api/handoffs/{state.id}`. Where paths or values are separated by commas, choose one at a time.<br>
  下表的 `H` 代表 `/api/handoffs/{state.id}`。表中逗号分隔的是可选路径或枚举值，每次只选一个。

| Method and path<br>方法与路径 | Parameters or result<br>参数或结果 |
| --- | --- |
| `GET /api/session` or `GET H`<br>`GET /api/session` 或 `GET H` | Current state. On first load, `GET /api/session?optional=1` returns a null state if no session exists.<br>当前状态。首次加载使用 `GET /api/session?optional=1`，无会话返回空状态 |
| `POST /api/demo/connect` | Send `{}` to obtain a read-only `path` and its expiry time `expires`. A session reuses the same link for up to 15 minutes. Restart the exercise after expiry.<br>发送 `{}` 获取只读地址 `path` 和到期时间 `expires`。同一会话复用原链接，最长 15 分钟，过期后需重新开始演练 |
| `GET /api/check-a/{state.id}` | The read-only URL needs no cookie. It returns only the simulation flag, the decision for A and whether the check incurred a charge. Expired links return `410`.<br>只读链接例外，无需 Cookie。仅返回模拟标记、A 的允许或拒绝决定及本次检查是否收费，链接失效返回 `410` |
| `GET H/report` | Download `gamma-exit.json`.<br>下载 `gamma-exit.json` |
| `POST H/revoke`, `H/probe-a`<br>`POST H/revoke`、`H/probe-a` | Revoke authority or test the old delegation.<br>撤权、测试旧委托 |
| `POST H/decline`, `H/accept`<br>`POST H/decline`、`H/accept` | Decline or accept responsibility for the outstanding order.<br>拒收、接收旧单 |
| `POST H/grant` | `{"amount":500000}` sets B’s limit once. The minimum is 2,000 microdollars and the limit cannot exceed the available balance.<br>`{"amount":500000}`，一次性设定 B 的上限，至少 2,000 微美元且不超过可用额 |
| `POST /api/requests` | `{"job":"job-b-1"}`. Each new business order ID must match `^job-b-[a-z0-9-]{1,52}$`.<br>`{"job":"job-b-1"}`，新业务号须匹配 `^job-b-[a-z0-9-]{1,52}$` |
| `POST /api/orders/job-1/reconcile` | Set `scenario` to `normal`, `duplicate`, `missing`, `pending`, `conflict`, `corrected` or `mismatch`.<br>`scenario` 取 `normal`、`duplicate`、`missing`、`pending`、`conflict`、`corrected`、`mismatch` |
| `POST H/review` | Set `mode` to `submit`, `verify`, `omit`, `false-clear` or `self`.<br>`mode` 取 `submit`、`verify`、`omit`、`false-clear`、`self` |
| `POST H/probe`, `H/exposure`<br>`POST H/probe`、`H/exposure` | Run the counterexamples or simulate key exposure and freeze spending.<br>运行反例、模拟原钥外泄并冻结 |

Within a session, each recorded idempotency key is bound to an action and its parameters. An identical retry returns the original result and the current state. Changes return `409 OP_CONFLICT`. A new key does not permit reuse of B’s business order ID. After 128 recorded operations, reset the exercise. The first revocation remains available. Resets and read-only link creation do not count towards this limit.

同一会话中，已记录的操作键绑定动作和参数。原样重试返回原结果与当前状态，修改内容返回 `409 OP_CONFLICT`。另换操作键也不能重复使用 B 的业务号。一般操作记录达到 128 条后需重置，首次撤权除外。重置和生成只读链接不进入该操作记录表。

`app/api.js` uses database version `v` for conditional updates. It saves the signing state and any reservation before signing, then stores the result. On contention, read the latest state and check for `RETRY` or `IN_FLIGHT`. Revocation can also return `IN_FLIGHT` while signing is under way. Revocation takes effect when the database commits it, not when the user clicks the button. Interrupted signing leaves pending reservations in place. On the next session access, any signing operation outstanding for more than 30 seconds is marked `INTERRUPTED` and new spending is frozen. No distributed transaction spans the database and an external service.

`app/api.js` 用数据库版本 `v` 做条件更新。先持久化签名中的状态和相关预留，再签名并保存结果。并发冲突时读取最新状态，检查 `RETRY` 或 `IN_FLIGHT`。签名进行中，撤权也可能收到 `IN_FLIGHT`。以撤权成功落库为分界，不能把点击按钮的时间视为生效时间。签名流程中断时保留未决预留，超过 30 秒仍在签名的记录在下一次访问时标记为 `INTERRUPTED`，冻结新支出。数据库写入和外部服务执行之间没有分布式事务。

</details>

<details>
<summary><strong>Legacy read-only API · 旧版只读接口</strong></summary>

The preset scenario retains the read-only check documented in the API table below for existing integration tests. Use the POST tool above in the new console. The read-only endpoint reports simulated state only. It cannot reserve credits or replace the authorisation check at signing time.

预设演练保留了下表中的只读检查 API，供已有集成测试使用。新版管理台请使用上面的 POST 工具。只读接口仅查询模拟状态，不能预留积分，也不能代替签名时的授权检查。

</details>

<details>
<summary><strong>Scope of signing and verification · 签名与验证范围</strong></summary>

By default, `app/sdk_bridge.py` calls the Bittensor 11.3.11 `http_auth.sign` and `http_auth.verify` functions via `app/proof.py`. The edge implementation uses JavaScript in `app/edge-proof.js`. Each implementation has its own fixed pair of public development identities. Within each environment, A and B share a sender. **Never fund these identities or grant them live permissions.**

本地默认由 `app/sdk_bridge.py` 调用 `app/proof.py` 中的 Bittensor 11.3.11 `http_auth.sign` 和 `http_auth.verify`。边缘版本在 `app/edge-proof.js` 中使用纯 JS。两者各自固定一对公开开发身份，各自环境内 A、B 共享一个发送方。严禁给这些身份充值或授予实际权限。

| Operation<br>操作 | Request constructed offline<br>离线构造的请求 |
| --- | --- |
| `create` | `POST /v1/chat/completions` with a fixed sample body<br>`POST /v1/chat/completions`，固定示例正文 |
| `lookup` | `GET /v1/receipts/lookup?protocol=chat_completions` |
| `receipt` | `GET /v1/requests/{ref}/receipt` |
| `balance` | `GET /v1/gamma/balance` (simplified offline path without the `hotkey` query parameter in the official example)<br>`GET /v1/gamma/balance`（离线简化路径，未带官方示例中的 `hotkey` 查询参数） |

The `btauth/1` signing payload contains, in order, the protocol, algorithm, HTTP method, path including the query string, SHA-256 hash of the raw body, nonce in nanoseconds, and sender and recipient SS58 addresses. Fields are separated by LF with no trailing newline. `digest` is the SHA-256 hash of the signing payload. `body_digest` covers only the body. The application links the business idempotency header to creation and lookup requests locally, marked `bound_key: "local"`. This header serves a different purpose from the browser’s operation key.

`btauth/1` 待签字节依次包含协议、算法、方法、含查询的请求路径、原始正文 SHA-256、纳秒 nonce、发送方与接收方 SS58，按 LF 分隔，无末尾换行。`digest` 是待签字节的 SHA-256，`body_digest` 仅覆盖正文。创建与查单的业务幂等头由程序本地关联，标为 `bound_key: "local"`。它和浏览器的操作去重键用途不同。

`npm run test:sdk` runs the Python signing tests and `tests/interop.py`. The latter pipes four types of JavaScript request to the Python SDK in a local subprocess for signature verification. It checks paths, bodies, headers, identities and digests. Python tracks nonces in memory within the process. The edge implementation simulates first delivery only and has no replay cache shared across instances.

`npm run test:sdk` 运行 Python 签名测试与 `tests/interop.py`。后者通过本机子进程管道，把 JS 构造的四类请求交给 Python SDK 验签，核对路径、正文、头字段、身份与摘要。Python 使用进程内 nonce 记录，边缘版只模拟首次送达，没有跨实例重放缓存。

| Counterexample<br>反例 | What a result of `true` means<br>返回 true 的含义 |
| --- | --- |
| `late_valid` | A request signed before revocation arrives for the first time one second late and still falls within the verification window.<br>撤权前已签出的请求首次迟到一秒，仍在验签时间窗内 |
| `copy_valid` | Another instance holding a copy of the development key can still sign.<br>持有开发密钥副本的另一实例仍能签名 |
| `header_not_signed` | The signature remains valid after the business idempotency header changes.<br>改动业务幂等头后签名依然有效 |

The gateway can reject new signing requests under an old delegation. It cannot recall signed requests or invalidate copies of a key. The report sets `globallyRevoked`, `trustedProviderReceipts`, `providerAccountChanged` and `externalLiabilityTransferred` to `false`.

上述结果限定了撤权范围。网关能拒绝新的旧代次签名申请，无法撤回已签请求或使密钥副本失效。报告中的 `globallyRevoked`、`trustedProviderReceipts`、`providerAccountChanged`、`externalLiabilityTransferred` 均为 `false`。

</details>

<details>
<summary><strong>Storage and build process · 存储与构建</strong></summary>

- The local entry point is `server.js`. It uses Node’s built-in SQLite support via `app/local.js`. The server creates the tables and clears expired records on start-up, then attempts to clear expired records every minute.<br>
  本地入口为 `server.js`，通过 `app/local.js` 使用 Node 内置 SQLite。启动时建表并清理过期记录，随后每分钟尝试清理。
- `npm run build -- --worker` generates `dist/server/index.js` and `dist/drizzle/0000_sessions.sql` without deploying them. The Worker entry point `app/cloud.js` requires a D1 binding named `DB`. Apply the migration to an empty database. Expired records are cleared in batches when sessions are created. Both back ends use `sessions(k, v, data, expires)`. Data does not synchronise automatically between environments.<br>
  `npm run build -- --worker` 生成 `dist/server/index.js` 和 `dist/drizzle/0000_sessions.sql`，构建命令不执行部署。Worker 入口 `app/cloud.js` 需要名为 `DB` 的 D1 绑定，并在空库上应用该迁移。创建会话时分批清理过期记录。两种存储都使用 `sessions(k, v, data, expires)`，数据不会自动跨环境同步。
- Open-source dependencies include React, React DOM, Lucide React, esbuild, `@scure/sr25519`, `@scure/base`, `@noble/hashes` and the Bittensor SDK. See `package-lock.json` for JavaScript versions and `requirements.txt` for the Python SDK version. Each dependency is subject to its own licence.<br>
  开源依赖包括 React、React DOM、Lucide React、esbuild、`@scure/sr25519`、`@scure/base`、`@noble/hashes` 和 Bittensor SDK。JavaScript 依赖版本见 `package-lock.json`，Python SDK 版本见 `requirements.txt`。各依赖遵循其自身许可证。

Protocol references include [Bittensor signed requests](https://www.bittensor.com/docs/guides/signed-requests), [subnet services](https://www.bittensor.com/docs/guides/services) and [Yugos Gamma](https://www.yugos.ai/docs/gamma).

协议参考见 [Bittensor Signed requests](https://www.bittensor.com/docs/guides/signed-requests)、[Subnet services](https://www.bittensor.com/docs/guides/services) 和 [Yugos Gamma](https://www.yugos.ai/docs/gamma)。

</details>

---

<details>
<summary><strong>What evidence is still needed for a live deployment? · 从演练走向真实接入，还缺哪些证据？</strong></summary>

| Question<br>需要验证的事 | Current evidence<br>当前实现与依据 | Acceptance criteria before deployment<br>上线前的验收条件 |
| --- | --- | --- |
| Does revocation cover every spending route?<br>撤权能否覆盖全部付费路径 | The [authorisation check](app/flow.js) and [API concurrency controls](app/api.js) use simulated roles. [API tests](tests/api.test.js) cover refusal of the old delegation, rejection of B before authorisation and expiry of the read-only link.<br>[授权判断](app/flow.js)与[接口并发控制](app/api.js)使用模拟角色。[接口测试](tests/api.test.js)检查旧委托被拒、B 未授额被拒和只读地址失效 | Authenticate each role independently. Ensure agents cannot sign directly. During concurrent revocation, distinguish requests signed before revocation from those refused after it took effect.<br>独立认证各角色，确认 Agent 无直接签名能力，并在并发撤权时逐笔区分撤权前已签与生效后拒绝的请求 |
| Can an order be recovered if no response arrives?<br>完全没收到响应时能否找回订单 | The [ledger](app/ledger.js) preassigns `sim-1`. The [Yugos API reference](https://www.yugos.ai/docs/api) explains how to retain a request ID and retrieve a receipt. It does not establish that a Gamma account can recover an order by business ID alone.<br>[账本](app/ledger.js)预置 `sim-1`。[Yugos API 参考](https://www.yugos.ai/docs/api)说明了如何保存请求号和读取回执，不能据此推定 Gamma 账户在丢失请求号时也能按业务号找回原单 | Test both cases on the same provider account, with and without a request ID. If no unique match is found, retain the reservation, refer the case for manual review and prevent automatic resubmission.<br>用同一服务账户验证有请求号和无请求号两条路径。找不到唯一匹配时保留预留、转人工核查，禁止自动重发 |
| Do charges match the provider’s records?<br>账单是否与服务商一致 | [Ledger tests](tests/ledger.test.js) cover duplicate, conflicting and revised synthetic receipts. Revision rules are simulation assumptions. [Interoperability tests](tests/interop.py) check signed bytes, not acceptance by the provider.<br>[账本测试](tests/ledger.test.js)验证合成回执的重复、冲突与修订。版本号和修订规则是演练假设。[互操作测试](tests/interop.py)验证签名字节，未验证服务端接受请求 | Check the query string and signature against `/v1/gamma/balance?hotkey=…` in the [Yugos Gamma example](https://www.yugos.ai/docs/gamma). The offline example omits this parameter. Match each receipt to the balance movement, accounting separately for other spending.<br>以 [Yugos Gamma 示例](https://www.yugos.ai/docs/gamma)中的 `/v1/gamma/balance?hotkey=…` 核对查询串和签名。当前离线样例未带该参数。需将服务商实际回执与余额变动逐笔核对，并排除同期其他消费 |
| Can a third party verify the handover?<br>交接能否由第三方复核 | The [review logic](app/review.js) and [tests](tests/review.test.js) check a simulated disclosure. The same application generates the report without an independent witness.<br>[复核逻辑](app/review.js)和[复核测试](tests/review.test.js)检查模拟清单。报告由同一应用生成，缺少独立见证 | Separate the identities confirming the handover, retain traceable records of authorisations, receipts and disputes, and verify that subsequent alterations can be detected.<br>由不同身份确认交接，保留可追溯的授权、回执和争议处理记录，并验证事后改动可以被识别 |

**Willingness to pay for Gamma Exit as a standalone product remains unproven.** Start with teams whose agents share a billing account. Compare Gamma Exit with their existing gateway and manual reconciliation using the same timed-out orders. Measure duplicate charges, missed orders, reconciliation time and integration costs. Establish who, if anyone, would pay. Simulation scores provide no evidence of demand.

**团队是否愿意为独立的 Gamma Exit 产品付费，仍待验证。** 优先面向已有多个付费 Agent 共用账户的团队。用同一批超时订单对比现有网关加人工对账与 Gamma Exit，记录重复扣费、漏单、核账用时和接入成本，再确认谁愿意付费。演练积分不能证明客户需求。

</details>

<details>
<summary><strong>Current limitations, gaps and outstanding work · 当前限制、缺憾与未完成事项</strong></summary>

**Scope today.** The [agent workspace](app/workspace.js) lets an external tool reserve test credits. The preset scenario signs sample requests offline. These are separate exercises. Neither sends a paid request to Yugos or moves real funds.

**当前限制。** [自建工作区](app/workspace.js)允许外部工具预留测试积分，预设案例则在本地对示例请求签名。两者是独立演练，都不会向 Yugos 发起付费请求或划转真实资金。

**What the evidence cannot establish.** A refusal at this gateway cannot invalidate a copied key or recall an already signed request. In the preset scenario, the original order comes with a simulated request ID, so recovery after a complete loss of the response remains unproven. Assigning a new handler records who follows up. It does not transfer liability or prove that the bill was paid.

**目前的缺憾。** 网关拒绝新请求，无法让密钥副本失效或追回已签请求。预设案例中的旧单已有模拟请求号，尚未证明在完全收不到响应时也能找回原单。指定新处理人只记录谁负责跟进，不会转移对外付款责任，也不能证明账单已结清。

**Outstanding work.** The next milestone is an independently verifiable handover on a single provider account. It requires separate agent identities, exclusive control of signing, recovery and reconciliation against live receipts and balances, and independently verifiable records. A paid pilot with teams is still needed to measure the costs and benefits.

**尚未完成。** 下一步要在同一服务商账户下完成可独立核验的交接。仍需分别认证各 Agent、确保签名权由企业独占、找回在途订单并用真实回执和余额逐笔核账，留下可供第三方复核的记录。项目还需通过付费团队试点衡量实际成本与收益。

</details>

---

> **Intelligence can be replaced.**<br>
> **Authority must be revocable.**<br>
> **Obligations must survive.**
>
> **智能可以被替换。**<br>
> **授权必须可以收回。**<br>
> **已经形成的责任必须能够延续。**

Team **Eettsor** · Member **Ethan**<br>
团队 **Eettsor**　·　成员 **Ethan**
