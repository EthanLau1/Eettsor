# V16 · 规模实验与对照 / Scale tests and controls

2026-12-13 · 本地模拟 / Local simulation · [原始计数 / Counts](scale.json) · [独立题集与失败样本 / Held-out cases and failures](holdout.json) · [查单接口参数快照 / Lookup contract excerpt](lookup.json)

**结论**　相同随机种子重复三轮，三档规模的核账结果一致。十万单中 99,300 笔核清，700 笔保留。自建 SQL 在订单判定和归属上也没有错误。没有证据证明真实用户省时、总成本降低或取得可靠性优势。

**Finding**　Three runs using the same seed agreed at all three sizes. Of 100,000 orders, 99,300 closed and 700 stayed open. The SQL reference also made no classification or ownership errors. Actual labour savings, lower total cost and a reliability advantage remain unproven.

## 复现 / Reproduce

使用 Node 24、Python 3.12 和仓库 requirements.txt 中的依赖。每次新建一个空目录，保留已有试验数据。仅运行浏览器演练时无需 Python。<br>
Use Node 24, Python 3.12 and the dependencies in requirements.txt. Use a new directory for each run to preserve earlier results. The browser demo needs no Python.

```sh
RUN=$(mktemp -d)
python tools/fixtures.py "$RUN" 161213
python tools/controls.py "$RUN"
node tools/stress.mjs "$RUN"
node tools/verify-scale.mjs "$RUN/1000"
node tools/holdout.mjs "$RUN/1000"
```

工作区浏览器验收另用 Playwright 与 Chrome，构建后执行 `python tools/release.py "$RUN/ui"`。PDF 由同一份六页网页内容打印。<br>
For browser checks install Playwright and Chrome and run `python tools/release.py "$RUN/ui"` after building. The PDF prints the same six web slides.

## 方法 / Method

一个模拟组织，单一管理入口。每个身份发出 100 个唯一订单，每笔 1 分。每 10 个身份共享一个父级上限。固定订单密度，故障可重叠，模拟观察窗口为 30 秒。丢失响应的请求按原键重试。先提交 SQLite 事务，再让写入进程以 17 退出，另起进程读取并验证完整快照摘要。父进程只接受这个预期退出码。

One simulated organisation and one management entry point. Each agent submits 100 unique one-credit orders. Each group of ten shares a parent cap. Faults can overlap during the 30-second simulated observation window. Lost responses trigger retries with the original key. The writer commits SQLite, exits with code 17 and leaves the reader to verify the entire snapshot digest in a separate process. Only that expected exit code is accepted for the writer.

本地核心使用临时 Ed25519 密钥签署模拟授权记录，独立脚本不引用产品代码，逐单验签并复核父级、预算、撤权顺序、责任转移和终账。这里没有主网签发。Bittensor sr25519 另在 SDK 组和 n8n 联测中验证。大规模运行采用内存索引与批量持久化，网页工作区采用按会话保存和版本比较。结果不能推算生产 HTTP 并发量、吞吐量或每一笔写入时断电的恢复能力。

The core uses an ephemeral Ed25519 key for simulated grants. A separate script imports no product modules and verifies every signature, ancestor, budget, cutoff, transfer and outcome. There is no mainnet signing. Bittensor sr25519 is exercised separately in the SDK arm and n8n test. Scale runs use in-memory indexes and batch checkpoints. The web workspace stores versioned sessions. These results cannot establish production HTTP concurrency, throughput or recovery from power loss during each write.

| Agent 数 / Agents | 唯一订单 / Unique orders | 随机退出 / Random exits | 含级联失效 / Total stopped | 已核 / Closed | 缺回执 / Missing | 争议 / Disputed | 恢复 / Restored |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 100 | 10,000 | 30 | 50 | 9,930 | 50 | 20 | 10,000 |
| 500 | 50,000 | 150 | 272 | 49,650 | 250 | 100 | 50,000 |
| 1,000 | 100,000 | 300 | 520 | 99,300 | 500 | 200 | 100,000 |

十万单共 110,521 次网关请求。10,000 次丢响应后重试，520 次撤权后尝试和 1 次超额尝试均被拒。2,000 笔延迟，12,244 笔经历模拟查单不可用，51,900 笔经历两次交接。89,300 笔扣 1 分，10,000 笔零费用。未决和争议都留在分母，正确自动核清率为 99,300 / 100,000。0.7% 的缺失与冲突比例由实验设定，所以 99.3% 不能预测真实服务表现。

There were 110,521 gateway requests including 10,000 retries after lost responses. All 520 attempts after revocation and one excess order were refused. Delays affected 2,000 orders, simulated lookup unavailability affected 12,244 and 51,900 changed hands twice. 89,300 cost one credit and 10,000 cost zero. Pending and disputed orders stay in the denominator. Correct automatic closures were 99,300 / 100,000. The test fixes the missing and conflicting share at 0.7%, so 99.3% cannot predict live performance.

浏览器另用 JavaScript 生成随机样本，命令行使用 Python。种子相同，排列不同。浏览器千 Agent 演练中 300 个随机退出引起 508 项授权失效，命令行为 520。浏览器只复跑内存核心，未模拟 SQLite 重启或私钥签名。

The browser uses a JavaScript generator and the CLI uses Python. The same seed yields different permutations. For 1,000 agents the browser stops 508 grants including descendants, compared with 520 in the CLI. Browser replay covers the in-memory core only, excluding SQLite restart and cryptographic signing.

## 四组证据 / Four arms

各组共享输入摘要和模拟证据，按能执行的步骤记录。以下时间分别对应不同任务，不能据此排名。<br>
All arms share an input digest and simulated evidence. Timings cover different tasks and cannot support a ranking.

| 组别 / Arm | 十万单任务 / Work on 100,000 orders | 结果 / Outcome |
|---|---|---|
| A · Bittensor SDK 11.3.11 | 开发身份离线签名验签 / Offline development signing and verification | 100,000 次成功，无交接计分 / verified, handover unscored |
| B · Yugos lookupReceipt | 依据留存的服务商接口，用 SDK 准备原键查单请求并回放模拟字段 / Prepare original-key lookups using the saved provider contract and replay synthetic fields | 100,000 次构造，真实管理台与权限待测 / prepared, live console and access untested |
| C · Python + SQLite | 独立 SQL 计算额度、责任移交和最终分类，重开数据库 / Independent SQL limits, reassignment, final labels and database reopen | 0 笔归属或分类错误 / ownership or label errors |
| D · Gamma Exit | 受控预留、撤权、二次交接、重启、重放与独立验签 / Reservations, revocation, successor loss, restart, replay and independent checks | 0 超支、违规签发、重扣、重结、错结、误冻结、丢单、无主、顺序差异 / zero overspends, illegal signatures, duplicate charges or settlements, false closures or freezes, losses, unowned orders or ordering differences |

D 组最后一轮快照 43,470,848 字节，重启加载、校验、重建索引用时约 159 毫秒。完整计时和 C 组数据库大小见 scale.json。正常交接过程 C、D 都无需人工操作，每千单均为 0 次。真实接入工时、每千 Agent 管理时间、异常处置工时与额外货币成本均未测。工作区的「记录人工时间」按钮只记录主动开始与结束之间的时长，导出 manualSeconds。禁止把无人值守脚本耗时当作人的工时。

D’s final checkpoint used 43,470,848 bytes. Loading, verification and reindexing took about 159 ms. See scale.json for timings and SQL storage size. C and D both performed routine handovers with zero manual actions per thousand simulated orders. Real integration hours, management time per thousand agents, exception work and monetary running costs are unmeasured. The workspace timer exports only manually timed intervals as manualSeconds. Unattended execution time cannot measure labour.

独立题集与原 12 题分开。空回执当零的策略误放 500 笔，全部争议的策略误冻 99,300 笔。逐单核证与确定性基线均无错，暂未显示引入激励的收益。外部策略可在 holdout 命令后追加 JSON 文件路径，按原始顺序提供 clear、hold 或 dispute 的数组。仅允许看 inputs.ndjson，truth.ndjson 留给复算方。无真实策略运营者或真实损失数据。

The separate evaluation set excludes the original twelve trials. Treating missing as zero wrongly cleared 500. Disputing everything wrongly froze 99,300. The evidence policy and deterministic reference both made zero errors, leaving incentives unjustified by this sample. Append a JSON file path to the holdout command for an external array of clear, hold or dispute verdicts in input order. Give the candidate only inputs.ndjson and reserve truth.ndjson for checking. No independent real-world operators or loss data were tested.
