# AIHUB Secure · 奔奔自用版 v0.1.4

基于 [WakeCC/AIHUB v1.2.2](https://github.com/WakeCC/AIHUB/tree/v1.2.2) 的多账号工作台理念，重新实现了更小的安全核心。原项目 MIT 许可见 LICENSE；不是原版的逐文件兼容补丁，不迁移其数据库、Cookie 或代理配置。

## 能做什么
- 在主控工作台添加 Muse、ChatGPT、豆包、Claude、Gemini、DeepSeek、Grok 的自有合法账号；通过独立的原生浏览器窗口访问官方页面，每个账号不同的持久会话。
- 正常手动登录，关闭/重开保留会话，打开多个账号后可一键平铺。支持已经允许的官方认证域名；如果网站拒绝嵌入式浏览器或需要新的正规认证域名，请遵从官方流程，不伪装浏览器、不绕过登录限制。实际 Muse 登录及多窗口在 Windows 上仍须验收。
- 台账：选题、网站、栏目期数、责任账号、指令、状态、交付路径；域名和标题相同提示重复，最终由用户确认内容角度。导出不含原始提示词和备注的摘要 JSON。
- 点击「复制并打开」明确复制指令并唤起对应账号窗口。由你亲自确认粘贴和发送。状态均为人工登记，窗口打开不代表任务正在生成，已派发不代表交付。
- 可选本地 MCP：默认关闭，手动启用后只读账号窗口状态及任务摘要。每次启动产生临时 Token，不持久化；关闭后失效。无需配置则不要打开。

## Windows
如果发布包存在，下载 AIHUB-Secure-Setup-0.1.4-x64.exe，校对 SHA-256。该自用安装包未购买商业代码签名证书，因此不能把实际签名或安装器运行情况当作已验证。不要关闭系统安全防护；先检查来源、校验值并在隔离环境安装。
安装时会出现安装目录选择页，默认显示原安装目录；全新安装可以选择其他本地固定磁盘上的空目录，例如 `D:\AIHUB-Secure` 或 `D:\Program Files\AIHUB-Secure`；目标父目录和安装文件夹都可以尚未创建。安装器不会搬迁或删除旧 C 盘程序，也不会删除用户数据。已安装的用户如需同时迁移程序和登录会话/任务，请先关闭应用，再使用经审核的迁移脚本；不要单独复制 v0.1.0 的旧卸载器。

如果只下载源码：安装受支持的 Node.js 22 或以上和官方 NSIS（Windows 上 makensis.exe 通常位于 Program Files (x86)\NSIS），PowerShell 进入解压后的目录，依次：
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
`npm run dist:win` 先以 electron-builder 的 Windows --dir 模式构建，再调用 `npm run build:installer`（由 scripts/build-installer.cjs 从打包后的文件清单生成卸载清单并运行根目录 installer.nsi）。GitHub Actions 使用同一入口；Windows 需安装官方 NSIS，若不在默认位置或 PATH，设置 NSIS_MAKENSIS 为其完整路径。Linux 交叉构建也可提供可信的 makensis 及 NSISDIR 路径。在一般情况下不需要管理员权限。安装器支持自选安装目录，记忆注册表中的当前安装位置；目录必须是本地固定盘下的专用空目录或验证通过的现有 AIHUB Secure 安装。程序安装目录不能覆盖应用数据，不能是链接或重解析点。新路径安装不删除旧 C 盘程序和登录会话、任务数据。卸载器仅删除经过验证的已打包程序文件及生成的快捷方式、安装记录；不递归删除用户选择的文件夹、不清理数据目录。

注意：v0.1.0 是旧版安装器，原本缺少选择目录页；不要将其卸载器单独移到 D 盘运行。v0.1.1 的安装器会把部分尚未存在的路径误判成驱动器根目录，v0.1.2 的原生路径 API 已修复该问题，但仍存在目录属性数值错误，导致 Windows 实装测试失败。请勿使用 v0.1.2 安装或迁移。v0.1.3 已通过 Windows 安装测试并修复此问题。v0.1.4 保留安装器修复，增强独立账号窗口加载、诊断和交互界面。，详见 BUILD-REPORT.md 和 SECURITY-TEST.md。

## v0.1.4 Windows 功能验收
- 支持浅色、深色、跟随系统三种主题，主题偏好本地持久化。
- 独立账号窗口显示加载中、可见页面已打开、网络或平台错误、被阻止跳转等状态，提供明确重试及系统默认浏览器打开官方入口。系统浏览器会话与 AIHUB 中独立账号会话不同，不迁移 cookie、不绕过平台登录保护。
- GitHub Actions 使用原生 Windows 先构建并真实安装 EXE，然后通过外部 Playwright Electron Inspector 启动安装后的程序，测试账号窗口、安全边界、主题切换及重启持久化、任务、复制、摘要导出、MCP 等；合格才上传对应安装器。测试不使用真实账号密码，不自动登录、发送任务或规避平台验证。网站若显示登录验证或拒绝，应如实报告。

## Windows 实测版本（发布说明）

本次发布使用第八轮成功 GitHub Actions 运行生成的原始安装器，不另行重编译。实际通过 22 项 Node 测试、Win32 路径回归、安装/更新/拒绝无关非空目录/卸载保留数据，以及 10 项真实安装后 Electron 功能测试。详见同目录 `BUILD-REPORT.md` 与 `RELEASE-NOTES.md`。

实际公开入口截图：Muse 双账号及重试、ChatGPT、Gemini、Grok 官方登录入口均已显示；豆包显示登录入口及区域限制提示；Claude 显示 Cloudflare 安全验证（HTTP403），DeepSeek 显示人机验证（HTTP405）。未使用私人账号、未通过验证、不保证用户实际登录结果或网络环境相同。

- 安装器 SHA-256：989416287db70eb4405a173499bd9d83159aded1510d5c2631c2080a03bd9040
- Windows 实装验收：https://github.com/benben-42/aihub-secure-personal/actions/runs/52135842152
- 原始安装器与 SHA256SUMS.txt 已从该成功运行的 artifact 下载并校验；对应 QA 截图和结果独立打包。
