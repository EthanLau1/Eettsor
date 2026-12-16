# Gamma Exit V17.0 · Full offline demo / 完整离线演练

The pages and images are built into `mvp.mjs`. A separate `dist/web/` folder is no longer required. Keep `THIRD-PARTY-LICENSES.txt` with the programme when sharing it.<br>
网页和图片已包含在 `mvp.mjs` 内，不再需要 `dist/web/` 文件夹。转交程序时请保留 `THIRD-PARTY-LICENSES.txt` 许可文件。

Run `node mvp.mjs` with Node 24+. Open the printed address, normally `http://127.0.0.1:4198/`. The ledger stays in this folder as `gamma-exit.sqlite`. Open **Walkthrough** at `/deck#1` for all six slides. The separate printable PDF is included in `Gamma-Exit-MVP.zip`. The three steps are **Connect wallet → Connect agent → Review spending**. The wallet is optional. It filters local bills by address and never signs or transfers funds.

用 Node 24+ 运行 `node mvp.mjs`，打开终端显示的网址，默认是 `http://127.0.0.1:4198/`。账本保存在本目录的 `gamma-exit.sqlite`。打开「使用演示」`/deck#1` 可查看全部六页。单独的打印版 PDF 在 `Gamma-Exit-MVP.zip` 里。三步是「连接钱包 → 接入 Agent → 审批和查账」。可以跳过钱包。钱包只用地址筛选本地账单，不签名、不转账。

Slides 3–6 open order GX-P-103. Choose Review next to Atlas, Approve and set aside 12 credits, Stop agent and take over this bill, Simulate a zero bill, then Confirm no charge and restore budget. The budget goes 268 → 256 → 268. Choose Check bill to see Activity. Only test credits are used. Both gateway views share one browser workspace for 24 hours. Never import secrets.

第 3–6 页可打开 GX-P-103。点 Atlas 旁的「审核」，依次选「同意，先留出 12 积分」「停用 Agent，旧单我来查」「模拟收到 0 积分账单」「确认没扣费，放回预算」。预算从 268 降到 256，又回到 268。点「查账」看「处理记录」。只用测试积分。个人与企业接入的 Agent 共用当前浏览器 24 小时工作区。不要导入密钥。

Select **Handover → Inspect a sample order** to export a snapshot and bilingual report. Press Ctrl+C to stop.

点击「交接演练 → 检查示例旧单」导出快照与双语报告。按 Ctrl+C 停止服务。

Copy sample-workspace.json here and use the report's exact UTC value for --at. The second example uses a separate synthetic history. Both work after the server stops.

将 sample-workspace.json 放入本目录，并将 --at 换成报告中的 UTC 检查时刻。第二条命令使用独立合成历史。关停服务后两条命令均可运行。

```sh
node inspect-handover.mjs --source workspace-v16 --file sample-workspace.json --at 2026-12-13T12:00:00Z
node inspect-handover.mjs --source history-v1 --file history.json --at 2026-12-01T12:00:00Z
```

Matching output demonstrates repeatability only. Live access and independent takeover remain unverified.

复算一致只证明结果可重现。真实查询权限和第三方接管仍待验证。
