# One order ID across three subnets · 三个子网共用一个单号

**13 December 2026 · 2026 年 12 月 13 日**<br>
Both the SQLite reference and the Gamma Exit HTTP client passed the same checks. No paid calls, real receipts or measured developer hours were involved.
自建 SQLite 版与 Gamma Exit HTTP 接入版通过同组检查。没有发出付费请求，没有取得真实消费回执，也没有测量开发工时。

## Results · 实测结果

| Cumulative scope / 累计接入 | SDK + SQLite | SDK + Gamma Exit | Local signatures per implementation / 每套本地签名数 |
|---|---:|---:|---:|
| Yugos SN34 | 22/22 | 22/22 | 1 |
| + Chutes SN64 | 40/40 | 40/40 | 2 |
| + Lium SN51 | 60/60 | 60/60 | 3 |

One agent reserves two test credits per publisher under the same ID. A retry cannot trigger another signature. Revocation returns all holds to the owner. The successor takes over follow-up without spending its own credits. Each of the six incorrect receipt pairings fails. Two simulated charges settle and one hold is released. These checks overlap across rows.
同一 Agent 在三个服务商各用同号预留两分。重试不重复签名。撤权后企业接管，再转给新 Agent 跟进，接手方不扣分。六种跨服务回执错配全部拒绝，最终模拟两笔扣费、一笔释放。各行检查有重叠。

| Python source / Python 源码 | SDK + SQLite | SDK + Gamma Exit |
|---|---:|---:|
| Shared SDK test harness / 共用 SDK 验证脚本 | 143 | 143 |
| Integration-specific code / 各自接入实现 | [97](self_built.py) | [58](gamma_client.py) |
| Both files / 两份文件合计 | 240 | 201 |
| Changes to handover logic for providers 2 and 3 / 扩到第二、三家改动的交接逻辑 | 0 | 0 |

The runner counts non-blank lines excluding full-line comments, including imports, docstrings and SQL. Both implementations use the same formatter. The difference is 39 lines (40.2% of the specific implementation, 16.25% including the shared harness). The harness includes test infrastructure. The pre-existing Gamma Exit server is excluded. The reference trusts a single caller and has no HTTP, credential management or production hardening. This comparison measures code written for one exercise. It does not measure engineering time, integration costs for a subnet operator, or savings from running a service.
脚本统计非空、非整行注释的行数，计入导入、文档字符串和 SQL，两套代码采用相同格式化规则。差额 39 行，单看接入实现少 40.2%，计入共用脚本少 16.25%。脚本含测试设施，统计不含已有 Gamma Exit 服务端。自建版只信任单一调用者，未做 HTTP、凭证管理及生产加固。数字只适用于本次练习，不能推算工时、子网收款接入成本或运营节省。

## Reproduce · 复现

Use Node 24+, Python 3.12 and a virtual environment. Run from the repository root. The final command reads six public JSON documents.
使用 Node 24 及以上版本、Python 3.12 和虚拟环境。在仓库根目录执行。最后一条命令读取六份公开 JSON。

```sh
npm ci
npm run build
npm test
python -m pip install -r requirements.txt
python tests/multisubnet/compare.py
```

[SDK harness](contracts.py) checks pinned publishers and Gamma authentication, serves a minimal normalised manifest and the downloaded API descriptions on loopback, then prepares requests using Bittensor 11.3.11. Only ALLOW in the [comparison](compare.py) triggers in-memory development signing and verification. No signed requests leave the process. The SDK's public-host check rejected the original network route. Local loading checks operation shape and signatures only. Public documents can change. Pass a directory containing service34.json, spec34.json and the equivalent 64 and 51 files to replay saved copies.
[SDK 脚本](contracts.py)核对发布者与 Gamma 认证，把精简后的服务声明和下载的接口规范放在本机回环地址。Bittensor 11.3.11 构造请求，[对照脚本](compare.py)仅在放行后用开发身份于内存签名、验签，签名请求不出进程。原网络路径未通过 SDK 公网主机检查。本地加载只验证请求构造与签名。公开规范会变化，可传入目录，内含 service34.json、spec34.json 及编号 64 和 51 对应文件来重放快照。

| Publisher / 发布者 | Service + OpenAPI SHA-256 prefixes / 声明与规范摘要前缀 | SDK operation / 操作 |
|---|---|---|
| [Yugos](https://api.yugos.ai/services.json) | cffebcb28b321d50 · e026604d2f21a507 | createChatCompletion |
| [Chutes](https://api.chutes.ai/gamma/services.json) | 325afa274455658e · 5f3877527fac6e31 | createChatCompletion |
| [Lium](https://lium.io/api/gamma/service.json) | 47e43f1e266fe20b · ca6877b3ae4564f7 | rentBySpec |

## Limits · 适用边界

[Bittensor services](https://www.bittensor.com/docs/guides/services), [KubeTEE SN90](https://github.com/KubeTEE-AI/litellm/pull/94) and [Lium](https://lium.io/api/gamma/service.json) already cover key operations. [Yugos](https://www.yugos.ai/docs/errors) documents retry and receipt handling. A cross-provider follow-up queue remains useful to test. No unique advantage, customer loss or case for compulsory adoption has been demonstrated.
Bittensor 已有服务和密钥管理规范，KubeTEE SN90 和 Lium 已声明创建、列出、撤销密钥。Yugos 已说明重试和回执流程。跨服务未结订单交接仍值得检验，本次没有证明独家优势、真实用户损失或强制采用的必要性。

The workspace stores one simulated account per owner and one pinned publisher per subnet. The agent limit is shared. Old unscoped orders stay separate as Legacy. A simulated release cannot stop a Lium pod. A Chutes balance does not identify an individual charge. Missing provider evidence must leave the real order open. The exercise does not transfer contractual liability, revoke independent keys or demonstrate cheaper Gamma payment acceptance.
工作区按所有者隔离模拟账户，每个子网固定一个发布者，Agent 额度跨网共用。旧无范围订单保留为 Legacy。模拟释放不会停止 Lium 实例，Chutes 余额无法单独证明某笔扣款。真实订单缺少服务商证据时应保留待核对。测试不转移合同责任、不撤销独立密钥，也没有证明子网接入 Gamma 收款更便宜。
