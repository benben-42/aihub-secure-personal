# AIHUB Secure v0.1.5 验收报告
基于已经实测通过的 v0.1.4 源码；对照上游 664b8eb 和 fd5c193。
- 安全移植：对照自用账号窗口左右并排（仅两个显式选择的已打开窗口），自然数字排序。
- 不引入上游任意 EXE 运行、PowerShell ExecutionPolicy Bypass、窗口标题模糊枚举与操作、私有协议及自动转发。
- 本地 25 项测试通过，包含窗口 ID 白名单、重复与未打开拒绝、负坐标多屏/奇数宽度、排序、原有安全与登录功能。
- 真实 Windows 安装后完整验收通过（2026-12-28）。25 项 Node 测试、10 个实际功能阶段、Win32 安装路径、升级卸载均通过。双窗实际测试中三窗打开，两个选择窗口正确并排、第三不移动；拒绝重复与未打开的账号。

CI首轮发现构建依赖锁文件中的 duplexer2 版本为不存在的 0.1.5（HTTP 404）。npm 官方元数据和下载的 tarball 均确认实际正确版本 0.1.4，原锁定 SHA512 完全相同；unzipper 0.12.5 官方依赖约束也为 ~0.1.4。仅校正版本号和 URL，未替换校验摘要或使用非官方镜像。

[CI 通过记录](https://github.com/benben-42/aihub-secure-personal/actions/runs/52199298951)；源码提交 f590552efd5a6e9b8381d98ebbb2fb7e1b9caf5d；完整源码 ZIP SHA256 27ebb779e8e532bcbf8594fb58eef3299ab688ab6f3002178e9dba71065cfe3c；安装器 SHA256 a257901419bb4173de024cd5d42cbb2149e714380eec556f689d57755716fb91。

平台实际登录入口：两套 Muse 及重试、ChatGPT、Claude、Gemini、Grok、豆包均显示入口；豆包提示区域限制，DeepSeek 出现平台人机验证（HTTP 405）。未使用个人账号登录，非已登录测试，也未绕过验证。
