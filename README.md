> **Agents can disappear.**<br>
> **Authority must be revocable.**<br>
> **Obligations must survive.**
>
> **智能体可以消失。**<br>
> **授权必须可以收回。**<br>
> **已经形成的责任必须延续。**

# Gamma Exit

**Gamma Exit is building economic continuity infrastructure for autonomous agents on Bittensor.**<br>
**Gamma Exit 致力于为 Bittensor 上的自主 Agent 构建经济责任连续性基础设施。**

Teams need to be able to revoke an agent’s spending authority at any time. Every open order must still have someone responsible for checking the original receipts and accounting for the charge.

企业需要随时收回 Agent 的消费授权。即使 Agent 已经退出，每笔未结订单仍须有人负责跟进，直到依据原始回执核清费用。

Bittensor · Tools and Infrastructure · SN34 Yugos · SN64 Chutes · SN51 Lium

[Try the MVP · 双单演练](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/) · [Demo deck · 六页路演](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/deck#1) · [n8n sandbox · 工具沙盒](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/workspace) · [Signature lab · 签名演练](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/audit)

Agent A sent two requests. Both responses disappeared. The account shows a total charge of 1,200 microUSD. Could you prove which order incurred the charge before B takes over?

A 发出了两笔请求，两次响应都丢了。账户共扣了 1,200 微美元。B 接手前，你能证明是哪一笔扣了钱吗？

[Download all six slides · 下载六页路演 PDF](Gamma-Exit-Deck.pdf)

## Try the handover · 交接实验

All amounts below are simulated microUSD. 1,000,000 microUSD equals 1 USD. No wallet or payment required.<br>
下表使用模拟微美元，100 万微美元等于 1 美元。演练无需钱包或付款。

| Evidence · 证据 | Confirmed · 已核费用 | Reserved · 预留 | Internal balance · 内部余量 |
| --- | ---: | ---: | ---: |
| Two open orders · X、Y 均待查 | 0 | 4,000 | 996,000 |
| X confirmed, Y missing · X 已核，Y 无回执 | 1,200 | 2,000 | 996,800 |
| Y finalized at zero · Y 终账为零 | 1,200 | 0 | 998,800 |

1. Revoke A. The organization takes over while the successor decides. Try another A request.<br>
   撤权后由企业兜底。再次尝试让 A 发起消费。
2. Let B accept the reconciliation work. Test whether B can spend.<br>
   B 只接手核账，试试它能否发起新消费。
3. Look up the orders. A missing receipt keeps Y open even if both reviewers claim it is settled.<br>
   查回 X。即使双方都说 Y 已结清，缺少回执时仍保留预留。
4. Compare an explicit zero bill with a conflicting charge. A conflict freezes new spending.<br>
   分别演练零费用终账与账单冲突。出现冲突时冻结新支出。

## Why Bittensor · 为什么需要这层控制

[Bittensor Gamma](https://www.bittensor.com/docs/guides/gamma) lets a coldkey move unspent deposits. [Yugos](https://www.yugos.ai/docs/gamma) credits a service balance to a hotkey. Moving a deposit cannot reclaim that balance. A shared hotkey alone cannot distinguish an organization’s internal agents.

链上存款可以迁移，已入账的服务余额仍关联原 hotkey。共用一把签名钥时，服务商无法仅凭该签名识别企业内部的 A 和 B。

The [Gamma API](https://api.yugos.ai/v1/gamma/openapi.json) already supports receipt lookup by protocol and the original idempotency key. A null response leaves the charge unknown. Gamma Exit links a business request to its delegation and preserves a responsible handler after revocation.

Yugos 原生支持按协议与原幂等键查回执。空结果不能证明零扣费。Gamma Exit 把业务委托与原单关联，让旧授权终止后仍有人负责查账。[重试规则 · Retry guidance](https://www.yugos.ai/docs/errors)

## Incentives · 谁获得下一批核账任务

[Two policies](app/race.js) independently classify the same 12 synthetic cases. Each receives only the case evidence when deciding. Score each answer against a preset reference. Agreement earns no bonus.

交接与复核程序分别判断同一批 12 个合成案例。每类 4 题，按事先标注的参考答案独立计分。双方一致没有额外奖励。

| Strategy · 策略 | Score · 得分 | Unsafe clearances · 误放行 | Assigned · 分配 |
| --- | ---: | ---: | --- |
| Clear all · 全结清 | −20 | 8 | 2 shadow · 只读旁测 |
| Hold all / dispute all · 全挂起或全争议 | 20 | 0 | 2 shadow · 只读旁测 |
| Treat a missing receipt as zero · 空回执当零 | 50 | 1 | 2 shadow · 只读旁测 |
| Check evidence · 逐单核证 | 60 | 0 | 8 priority · 优先任务 |

Correct +5, ordinary error 0, unsafe clearance −5. Eligibility requires at least three correct per class and zero unsafe clearances. Each role competes with a fixed 50-point reference policy. The winner runs eight local tasks, the other runs two shadow checks.

正确 +5，普通误判 0，危险放行 −5。每类至少答对 3 题且无误放行才有资格。每个角色与固定 50 分的参考策略竞争。分配只影响本地只读任务，不决定余额、授权或付款。

These are reproducible fixture results in one process. Independent operators, live payments, token rewards and savings over a competent in-house workflow remain unverified.<br>
以上为单进程模拟结果。未验证独立运营者参与、真实支付、代币奖励或相对成熟自建方案的成本优势。

## What can replace it? · 为什么还要一层交接工具

A gateway, the same original keys, a durable queue and a good reconciliation script may match this workflow. Compare old-agent authorizations after revocation, unsupported clearances, and human steps per handover on identical evidence. No customer savings are claimed.<br>
原生查单、持久队列、企业网关和自建脚本有可能做到相同结果。我们的可检验价值是把撤权截止点、旧单原委托、接手人、预留及未决依据集中到一份可复算的交接单。应在同一批订单、相同查询权限下对照撤权后违规签发、误结清和人工步骤，企业降本尚未证实。

**One Human. Thousands of Agents.** The goal is to automate routine handovers and reconciliation so people only handle exceptions. V14 focuses on unattended handovers, V15 on delegated authority and shared budgets, and V16 on testing whether one administrator can manage 1,000 agents and 100,000 simulated orders. These are targets for the next phase.

**一个人，管理成千上万个 Agent。** 我们希望让系统自动完成日常交接与核账，人只处理异常。下一阶段，V14 聚焦无人值守交接，V15 聚焦多级授权与共享预算，V16 将验证一名管理员能否管理 1,000 个 Agent 和 100,000 笔模拟订单。这些都是待验证的目标。

## Reproduce · 本地运行

**Zero-install MVP · 免安装演练**　Use Node.js 24+ and run `node mvp.mjs`. Open the address printed in the terminal. The two-order handover, policy trials, export and slides work offline. Optional n8n and signature labs open the hosted site.<br>
有 Node.js 24 即可运行 `node mvp.mjs`，在浏览器打开终端显示的地址，无需 npm 安装。双单交接、激励、导出、路演均可离线运行。n8n 与验签入口跳转到在线版。完整本地版本使用以下命令。

```sh
npm ci
npm run build
npm test
GE_ENGINE=edge npm start
```

**Check the two-order MVP export · 复算双单工作台导出的交接单**

```sh
node tests/verify-export.mjs gamma-exit.json
```

This separate checker recomputes the two fixed orders, balances, policy scores and dispatch without importing application logic. A passing file can still be synthetic or forged.<br>
独立脚本按公开样例检查订单、余额、评分与分配，不依赖应用计算代码。通过仅说明内部一致，不证明文件来源、日志完整性或真实扣费。

Optional SDK checks use Python 3.12. Create a virtual environment, install [requirements.txt](requirements.txt) and run `npm run test:sdk`.<br>
可选 SDK 验签使用 Python 3.12。在虚拟环境中安装上述依赖，再运行同一条测试命令。

For n8n, create a sandbox agent in `/workspace`. POST `{"netuid":34,"order":"job-1","units":5}` to the displayed URL using an `X-Agent-Key` Header Auth credential. Repeat once, revoke and try a fresh order.<br>
在工具沙盒创建 Agent，用 n8n 的 Header Auth 保存测试凭证，向页面给出的地址发送上述 JSON。重复一次，再撤权并尝试新单。请勿使用真实付款密钥。

[Three-subnet comparison · 三子网对照](tests/multisubnet/) — Send the same order ID with netuid 34, 64 and 51. Each publisher gets a separate hold. Omit netuid only for an unscoped Legacy workflow. The SDK + SQLite reference also passed all 60 three-service checks. No paid orders or measured savings.<br>
用相同单号分别指定子网 34、64、51，每家独立预留。只有旧版无子网流程才省略 netuid。自建 SQLite 加官方 SDK 同样通过三网 60 项检查。未发起付费订单，尚无工时或金额节省证据。

The n8n sandbox transfers orphaned holds to the organization. An owner selects a synthetic receipt before settling. It cannot prove a live charge. The two-order lab and the n8n sandbox have separate records and expire after 30 days and 24 hours respectively. Export the handover before resetting.<br>
n8n 沙盒在撤权时把未结订单交给企业。管理员先选择模拟回执，再按单号和金额核销。它无法证明真实扣款。双单演练和 n8n 沙盒分别保存 30 天和 24 小时，互不串账。重置前请先导出交接单。

## Limits · 验证边界

[Localnet log](tests/custody/n8n-localnet.txt) · [Reproduction steps](tests/custody/) · [Pairwise policy tests](tests/race.test.js)

All four views use native browser controls. The two-order desk and deck share one script. The n8n sandbox and signature lab load their own scripts only when opened. The signature lab has a separate single-order audit format and a legacy disclosure exercise.<br>
四个入口共用基础样式和页面路由。双单工作台与路演使用同一份脚本。n8n 和签名演练按需加载。签名演练保留旧版单笔披露规则，单笔审计导出不适用双单复算脚本。

The separate n8n experiment used Subtensor localnet subnet 2 and a mock provider. The hosted demo does not settle live SN34 charges. A gateway can refuse new requests only on paths it controls. Copied keys and previously signed requests remain risks.

独立 n8n 联测使用 Subtensor 本地链子网 2 和模拟服务商。在线演示没有真实 SN34 结算。网关只能控制经它发起的新授权，不能追回已签请求或让其他私钥副本失效。内部责任交接不会自动改变对外付款义务。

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
