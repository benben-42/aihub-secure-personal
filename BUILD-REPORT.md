# v0.1.2 构建和验收

- v0.1.1 根因：NSIS 内建 `GetFullPathName` 对部分尚不存在的路径返回空字符串，造成后续长度校验误报驱动器根目录。详见 [NSIS 官方文档](https://nsis.sourceforge.io/Reference/GetFullPathName)。
- 修复为 [Win32 GetFullPathNameW](https://learn.microsoft.com/windows/win32/api/fileapi/nf-fileapi-getfullpathnamew)，通过独立缓冲区及返回值严格检查，允许新建父目录和含空格路径。保留重解析点、文件冲突、注册路径/标识、应用数据隔离和精确卸载清单保护。
- Electron 45.8.2、electron-builder 26.18.0 与 v0.1.0/v0.1.1 相同，固定依赖未变；不是新的依赖审计。应用安全核心和数据格式不变。
- 语法检查通过。12 项 Node 测试全部通过，包括独立的 Windows 路径词法模型（16 个代表性输入：C:/D: 驱动器根、包含空格/中文的普通路径、尚不存在的多级路径、相对路径、UNC、别名等）及匹配生产 NSIS 路径函数的源码检查。
- NSIS 编译实际四页安装器（欢迎、目录、安装、结束）。额外编译无文件系统写入/删除的 Windows 原生路径测试工具，执行时会调用和实际安装器完全相同的 Win32 解析函数。
- 新增 GitHub Actions Windows 验收：运行原生路径测试工具，再安装至含空格、父目录尚不存在的固定磁盘子目录，校验 EXE、ASAR、注册表版本和路径，重新安装到原位置，验证拒绝非空目录、卸载保留无关文件和应用数据。该 Windows workflow 尚未运行。
- Linux 云端无 Windows/Wine，不冒充安装器真实运行成功；PowerShell smoke 脚本通过语法解析，不代表 Windows 执行。最终包保持预发布。
- 7-Zip 完整性测试通过，提取的 app.asar 与打包阶段 SHA-256 完全一致（3c9cebaa1df7c657633eba49d11200cfe94e678fd63983c244ff2cb7526ae801），源码内容一致，package.json 版本为 0.1.2。
- 最终 Windows x64 应用安装程序：158,146,641 字节；SHA-256：`02430186084fc3f8dbfd7d73178f20ec07f49042d6b376df9d77b0eceff6cce2`。
- 安装器无商业代码签名；核对发布页 SHA-256 并保留系统防护，不保证绝对安全。

## Windows CI 构建路径修订
首次 Windows Actions 构建已经通过 12 项 Node 测试和 Electron x64 目录打包，但 NSIS 3.13 在相对路径 include 查找报错而未进入实际安装测试。修订版将编译期清单写到 installer.nsi 旁边、使用固定编译目录，强制 UTF-8，并使用 Windows 风格本地文件路径；不修改安装器运行期逻辑，也不替换原已校验发布 EXE 的 SHA-256。新增独立 Windows published EXE smoke 工作流，通过公开版本下载地址校验原 EXE 固定哈希后执行实际安装测试。是否通过以 Windows Actions 最新结果为准。
