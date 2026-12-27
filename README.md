# AIHUB Secure · 奔奔自用版 v0.1.0

基于 [WakeCC/AIHUB v1.2.2](https://github.com/WakeCC/AIHUB/tree/v1.2.2) 的多账号工作台理念，重新实现了更小的安全核心。原项目 MIT 许可见 LICENSE；不是原版的逐文件兼容补丁，不迁移其数据库、Cookie 或代理配置。

## 能做什么
- 在主控工作台添加 Muse、ChatGPT、豆包、Claude、Gemini、DeepSeek、Grok 的自有合法账号；通过独立的原生浏览器窗口访问官方页面，每个账号不同的持久会话。
- 正常手动登录，关闭/重开保留会话，打开多个账号后可一键平铺。支持已经允许的官方认证域名；如果网站拒绝嵌入式浏览器或需要新的正规认证域名，请遵从官方流程，不伪装浏览器、不绕过登录限制。实际 Muse 登录及多窗口在 Windows 上仍须验收。
- 台账：选题、网站、栏目期数、责任账号、指令、状态、交付路径；域名和标题相同提示重复，最终由用户确认内容角度。导出不含原始提示词和备注的摘要 JSON。
- 点击「复制并打开」明确复制指令并唤起对应账号窗口。由你亲自确认粘贴和发送。状态均为人工登记，窗口打开不代表任务正在生成，已派发不代表交付。
- 可选本地 MCP：默认关闭，手动启用后只读账号窗口状态及任务摘要。每次启动产生临时 Token，不持久化；关闭后失效。无需配置则不要打开。

## Windows
如果发布包存在，下载 AIHUB-Secure-Setup-0.1.0-x64.exe，校对 SHA-256。该自用安装包未购买商业代码签名证书，因此不能把实际签名或安装器运行情况当作已验证。不要关闭系统安全防护；先检查来源、校验值并在隔离环境安装。
如果只下载源码：安装受支持的 Node.js 22 或以上，PowerShell 进入目录，依次：
```powershell
npm ci
npm run check
npm test
npm start
# 构建 Windows 64 位 NSIS 安装器：
npm run dist:win
```
输出在 dist/，不需要自行关闭 Defender；若出现签名警告，按组织策略验证并决定，不要盲目运行。

## MCP 示例
点击「启用只读 MCP」，复制显示的本次 Token。通过个人本地 MCP 客户端设置 Streamable HTTP URL（http://127.0.0.1:17891/mcp），使用 Authorization: Bearer <本次临时 Token>。客户端兼容性尚需实测；不使用公网隧道、不把 Token 放入共享项目。只有 list_accounts 和 list_tasks，不能发消息、读取会话、读取本地文件或修改台账。

## 数据说明
- 单独的应用数据目录 AIHUB-Secure-Personal，不读原项目、不迁移原登录数据；网页 Cookie 由 Electron 的 Chromium 会话自行存储，程序未提供读出/导出接口。操作系统账户及磁盘仍应受保护。
- 本地 tasks.json 仅保存用户填入的昵称与任务内容；不是加密笔记库，请勿输入密码、验证码、API Key 或敏感工作信息。任务导出不包含 prompt、备注、素材路径。
- 不包含指纹伪装、Cookie 导入导出、非官方协议、代理池、自动提交、自动更新、任意文件读取、静默命令执行等原版高风险功能。
- 网络边界：官方站点普通 Chromium 网络访问；登录窗口限制顶级导航域名，禁止任意外部深链，远程网页没有本地 preload/Node。远程网页的正常资源请求仍由 Chromium 处理，不承诺完全阻止第三方资源加载。
- 中心任务窗口只加载本地内容，启用严格 CSP、sandbox、contextIsolation，敏感 IPC 校验发送来源。网页权限默认拒绝。
- Electron 45.8.2 固定版本；安装依赖时不会自动升级。持续维护需定期复查官方安全公告、更新锁文件、重新验收；安装器未自动联网更新。

## 验收
本地 Node 安全逻辑单元测试覆盖 URL 边界、数据净化、任务查重、落盘、MCP 认证/只读权限、中心 UI CSP 和 IPC 安全配置。通过并不代表没有漏洞；实际 Electron GUI、官方 OAuth、真实账号会话隔离、Windows 安装/卸载须按 SECURITY-TEST.md 做实机测试。

## 构建器说明
`npm run dist:win` 用于 Windows 原生构建（GitHub Actions 也运行此命令）。在 Linux 无 Wine 环境，可先运行 electron-builder 的 Windows --dir 打包，再由可信 NSIS 安装器工具编译根目录的 installer.nsi。这个自定义安装器使用当前 Windows 用户权限，固定安装到 LocalAppData/Programs/AIHUB-Secure，创建快捷方式并提供卸载程序；不会删除网页会话和任务数据，后续可在程序中手动清理账号。具体发行 EXE 以构建报告为准。
