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

团队 **Eettsor**　·　成员 **Ethan**

智能越便宜，Agent 越强大，我们就越可能把更多权限交给它。未来真正稀缺的，是**人类对机器经济行为的最终控制权**。

当你叫停一个 Agent，谁能证明它的经济权限已经失效？谁来接手，确保它此前在授权范围内作出的合法承诺得到履行？

**AI Agent 权限撤销与经济责任交接基础设施 · Bittensor SN34 / Yugos**

**为什么要做 Gamma Exit？** 我们希望人能随时收回 Agent 的消费授权，并能查清撤权前的每笔订单由谁继续处理。

**项目起源于什么问题？** 最初的难题是旧 Agent 下单后没收到回执，接手的新 Agent 无法判断重试会不会重复扣费。

**为什么市场需要它？** 多个 Agent 共用企业账户时，团队需要单独停用其中一个的消费权限，同时让其他 Agent 继续工作，并留下可核对的交接记录。

[打开演练](https://gamma-exit-eettsor.right-coati-3274.chatgpt.site/)

在同一个模拟企业账户下，Agent A 发出请求后超时。负责人撤销 A 的新签名权限，Agent B 接手旧单核对。B 要发新单，必须再获得一笔独立额度。

**运行边界**　请求签名和验签使用真实的 sr25519 算法。角色、超时、服务端回执、余额和积分均为模拟数据。应用不连接真实钱包，不向 Yugos 发请求，不购买推理、不消耗 Gamma、不提交链上交易。界面中的 Finney SN34 信息来自代码内的历史注册快照，不随链上状态更新。依赖下载需要网络，托管与数据库可能消耗平台配额。

## 本地运行

使用 Node.js 24 或更高版本。以下命令在仓库根目录运行。仅运行 JavaScript 版本无需 Python。

```sh
npm ci
npm run build
npm test
GE_ENGINE=edge npm start
```

打开 [本地工作台](http://127.0.0.1:4178/)。首次访问会创建演练。切换签名实现前先停止当前服务，重启后重置演练，以免同一份报告混用两套开发身份。

要运行默认的 Bittensor SDK 版本，先完成上面的依赖安装和构建，再在 POSIX 环境中执行以下命令。推荐 Python 3.12。

```sh
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
npm run test:sdk
npm start
```

| 配置 | 用途 |
| --- | --- |
| `PORT` | 默认 4178，本地服务仅监听 `127.0.0.1` |
| `GE_DB` | SQLite 文件路径，默认仓库根目录的 `gamma-exit.sqlite` |
| `GE_ENGINE=edge` | 本地使用 JS 引擎。未设置时通过子进程调用 Python SDK |
| `PYTHON` | 指定解释器。默认优先使用 `.venv/bin/python`，其次为 `python3` |

### 可选的主网只读核对

安装上述 SDK 后，运行 `python tools/verify_registry.py`。脚本访问 Bittensor 的公开 Finney 归档节点，核对历史区块 9,711,702 的区块哈希，并按 SN34 和 [Yugos 的公开服务 hotkey](https://www.yugos.ai/docs/gamma) 计算 Services 存储键，核对注册 URL。成功时输出区块、哈希、子网、发布者与 URL。此检查需要网络，只证明该高度的注册信息，不能证明当前可用性、Agent 身份或实际扣费。工作台不依赖该网络检查。

## 复现一次交接

1. 在「交接工作台」查看旧单 `job-1`。超时后保留预留金额，服务端请求号 `sim-1` 由演练预设。
2. 撤销 A 的权限，再测试 A 新请求。网关将委托代次 `epoch` 从 1 增至 2，旧代次申请在签名前得到 `A_DENIED`。
3. B 可拒收，由负责人暂管，也可接收并核账。接收只改变处理人，订单的 `owner` 仍为 A。核对旧单只构造查询请求，不重发原始推理请求。
4. 先选「缺失」，再选「正常」「重复」「冲突」「修订版」，观察预留和已扣金额。切换情景会改变当前演练的账本。
5. 负责人单独给 B 授额，例如 0.500000 美元。B 发新单时必须仍有至少 0.002000 美元可用。授额本身不扣款。只要预留足够且未冻结，旧单未结清时也可在剩余额度内发新单。
6. 在「审计记录」运行三项反例、复核交接单。导出 JSON 后再重置。报告记录请求摘要、事件和状态，不含可重发的签名，无法单凭报告独立验签或证明服务商已经履约。

### 账本如何变化

金额字段使用整数 `microUSD`，1 美元等于 1,000,000 微美元。以下从初始总额 1,000,000 顺序执行，期间不发 B 的新单。

| 情景 | 预留 `hold` | 累计扣费 `charged` | 账面可用 `available` |
| --- | ---: | ---: | ---: |
| A 超时，随后回执缺失或仍在途 | 2,000 | 0 | 998,000 |
| 第 2 版正常回执 | 0 | 1,200 | 998,800 |
| 重复读取同一版 | 0 | 1,200 | 998,800 |
| 同一版出现两种金额，补回争议预留 | 800 | 1,200 | 998,000 |
| 第 3 版修订为累计 1,500 | 0 | 1,500 | 998,500 |

`app/ledger.js` 核对账户、服务、业务号、请求号、单位、版本和金额边界。更高版本替换累计金额，旧版本不再入账。若已释放的额度被占用，后续争议可能产生 `shortfall`。账本满足 `total + shortfall = hold + charged + available`。余额不符或出现缺口会冻结新支出，风险标记也会使 `spendable` 归零。余额不符由情景触发，没有实时读取服务商余额。

### 10 分复核池

`app/review.js` 在撤权且 B 接收后，从账本生成旧单快照。按当前状态提交得 5 分，复核一致再得 5 分。待核、缺失和争议都可如实披露。重复操作不累加，漏报、虚假结清、自审情景不新增分数。快照字段变化会使旧复核失效并清零，单纯增加查询次数不会清零。

同一位访客可以操作负责人、A、B、提交方和复核方。角色由程序模拟，没有独立身份认证，也没有外部验证者或链上奖励。满分只表示完成了演练中的披露与核对。

## 接口与并发

浏览器使用同源 JSON API。所有 POST 都需要 `Content-Type: application/json` 和 `Idempotency-Key`（8 至 80 位小写字母、数字或连字符），请求体上限 2,048 字节。无参数时发送 `{}`。不要发送真实凭据或客户数据。

- `POST /api/demo/reset` 创建新会话，返回 `state.id` 和 `ge_session` Cookie。每次重置都会新建会话，重置请求本身不去重。Cookie 使用 `HttpOnly` 和 `SameSite=Strict`，HTTPS 下附加 `Secure`。
- 后续请求携带该 Cookie。后续 POST 还需要 `X-Handoff` 等于当前 `state.id`。会话有效期 24 小时。重置切换浏览器使用的会话，旧数据可保留到过期清理。
- 下表的 `H` 代表 `/api/handoffs/{state.id}`。表中逗号分隔的是可选路径或枚举值，每次只选一个。

| 方法与路径 | 参数或结果 |
| --- | --- |
| `GET /api/session` 或 `GET H` | 当前状态。首次加载使用 `GET /api/session?optional=1`，无会话返回空状态 |
| `GET H/report` | 下载 `gamma-exit.json` |
| `POST H/revoke`、`H/probe-a` | 撤权、测试旧委托 |
| `POST H/decline`、`H/accept` | 拒收、接收旧单 |
| `POST H/grant` | `{"amount":500000}`，一次性设定 B 的上限，至少 2,000 微美元且不超过可用额 |
| `POST /api/requests` | `{"job":"job-b-1"}`，新业务号须匹配 `^job-b-[a-z0-9-]{1,52}$` |
| `POST /api/orders/job-1/reconcile` | `scenario` 取 `normal`、`duplicate`、`missing`、`pending`、`conflict`、`corrected`、`mismatch` |
| `POST H/review` | `mode` 取 `submit`、`verify`、`omit`、`false-clear`、`self` |
| `POST H/probe`、`H/exposure` | 运行反例、模拟原钥外泄并冻结 |

同一会话中，已记录的操作键绑定动作和参数。原样重试返回原结果与当前状态，修改内容返回 `409 OP_CONFLICT`。另换操作键也不能重复使用 B 的业务号。一般操作记录达到 128 条后需重置，首次撤权除外。

`app/api.js` 用数据库版本 `v` 做条件更新。先持久化签名中的状态和相关预留，再签名并保存结果。并发冲突时读取最新状态，检查 `RETRY` 或 `IN_FLIGHT`。签名流程中断时保留未决预留，超过 30 秒仍在签名的记录在下一次访问时标记为 `INTERRUPTED`，冻结新支出。数据库写入和外部服务执行之间没有分布式事务。

## 签名与验证范围

本地默认由 `app/sdk_bridge.py` 调用 `app/proof.py` 中的 Bittensor 11.3.11 `http_auth.sign` 和 `http_auth.verify`。边缘版本在 `app/edge-proof.js` 中使用纯 JS。两者各自固定一对公开开发身份，各自环境内 A、B 共享一个发送方。严禁给这些身份充值或授予实际权限。

| 操作 | 离线构造的请求 |
| --- | --- |
| `create` | `POST /v1/chat/completions`，固定示例正文 |
| `lookup` | `GET /v1/receipts/lookup?protocol=chat_completions` |
| `receipt` | `GET /v1/requests/{ref}/receipt` |
| `balance` | `GET /v1/gamma/balance` |

`btauth/1` 待签字节依次包含协议、算法、方法、含查询的请求路径、原始正文 SHA-256、纳秒 nonce、发送方与接收方 SS58，按 LF 分隔，无末尾换行。`digest` 是待签字节的 SHA-256，`body_digest` 仅覆盖正文。创建与查单的业务幂等头由程序本地关联，标为 `bound_key: "local"`。它和浏览器的操作去重键用途不同。

`npm run test:sdk` 运行 Python 签名测试与 `tests/interop.py`。后者通过本机子进程管道，把 JS 构造的四类请求交给 Python SDK 验签，核对路径、正文、头字段、身份与摘要。Python 使用进程内 nonce 记录，边缘版只模拟首次送达，没有跨实例重放缓存。

| 反例 | 返回 true 的含义 |
| --- | --- |
| `late_valid` | 撤权前已签出的请求首次迟到一秒，仍在验签时间窗内 |
| `copy_valid` | 持有开发密钥副本的另一实例仍能签名 |
| `header_not_signed` | 改动业务幂等头后签名依然有效 |

上述结果限定了撤权范围。网关能拒绝新的旧代次签名申请，无法撤回已签请求或使密钥副本失效。报告中的 `globallyRevoked`、`trustedProviderReceipts`、`providerAccountChanged`、`externalLiabilityTransferred` 均为 `false`。

## 存储与构建

- 本地入口为 `server.js`，通过 `app/local.js` 使用 Node 内置 SQLite。启动时建表并清理过期记录，随后每分钟尝试清理。
- `npm run build -- --worker` 生成 `dist/server/index.js` 和 `dist/drizzle/0000_sessions.sql`，构建命令不执行部署。Worker 入口 `app/cloud.js` 需要名为 `DB` 的 D1 绑定，并在空库上应用该迁移。创建会话时分批清理过期记录。两种存储都使用 `sessions(k, v, data, expires)`，数据不会自动跨环境同步。
- 开源依赖包括 React、React DOM、Lucide React、esbuild、`@scure/sr25519`、`@scure/base`、`@noble/hashes` 和 Bittensor SDK。JavaScript 依赖版本见 `package-lock.json`，Python SDK 版本见 `requirements.txt`。各依赖遵循其自身许可证。

协议参考见 [Bittensor Signed requests](https://www.bittensor.com/docs/guides/signed-requests)、[Subnet services](https://www.bittensor.com/docs/guides/services) 和 [Yugos Gamma](https://www.yugos.ai/docs/gamma)。

---

> **Intelligence can be replaced.**<br>
> **Authority must be revocable.**<br>
> **Obligations must survive.**
>
> **智能可以被替换。**<br>
> **授权必须可以收回。**<br>
> **已经形成的责任必须能够延续。**
