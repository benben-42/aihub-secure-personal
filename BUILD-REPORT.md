# v0.1.1 构建和验收

- 基于 v0.1.0 的独立安全核心重构版修改，仅修复自定义 NSIS 安装与兼容迁移，保持现有应用数据目录和会话隔离逻辑。
- Electron 45.8.2，electron-builder 26.18.0，固定依赖未更新；v0.1.0 的静态依赖审计背景仍适用：打包工具依赖当时 8 项风险（1 高、7 中），运行时 app.asar 不携带 node_modules；这不是新的依赖审计。
- Node 全部 9 项测试通过，包括新增安装器源码/配置静态测试；语法检查通过。
- 使用 electron-builder --win --x64 --dir --publish never 构建 Windows x64 应用，再按 scripts/build-installer.cjs 生成编译期卸载清单，由 NSIS 编译 installer.nsi。
- NSIS 模板含欢迎页、安装目录选择页、安装文件页、完成页；上一版缺少目录选择页。
- 安装包通过 7-Zip 完整性测试并提取核对 resources/app.asar；其中 package.json 是 0.1.1，所有 src 文件与通过测试的源码一致。
- 未运行 Windows GUI、没有验证实际安装、更新、卸载及迁移脚本，也未登录真实账号。不应将静态测试/解包校验当作 Windows 实机验收。
- 安装器无商业签名，核对版本发布页 SHA-256，不关闭系统安全防护。
- 最终 Windows x64 安装程序：158,145,716 字节；SHA-256：`1a7d270225d999a8903059533ed193e04e7292e8d42a769a008875fbbcd5c362`。
