# 安装与使用

## 安装到 DSH 桌面端

1. 确认 DeepSeek Harness 桌面版为 0.4.1。前往 [GitHub Releases](https://github.com/HuaiWang1/dsh-prompt-rules/releases/latest)，在 Assets 中下载 `dsh-prompt-rules-0.4.0.tgz`。无需解压。请将文件保存到长期使用的目录。
2. 如需核验文件，请同时下载同名的 `.sha256` 文件。下方提供 Windows 的校验命令。
3. 使用 DSH 插件管理器安装本地包。如果使用命令行，请先从系统托盘完全退出 DSH，再在安装包所在目录运行下方命令。
4. 打开 DSH，在插件列表启用 **DSH Prompt Rules**。进入「设置 → 提示词规则」。新安装时只有「未分组」目录。

### Windows 命令行

在 PowerShell 中切换到下载目录，执行以下命令核对文件。输出应为 `True`。如果不一致，请重新下载。

```powershell
$file = "dsh-prompt-rules-0.4.0.tgz"
$expected = ((Get-Content -LiteralPath "$file.sha256" -Raw).Trim() -split '\s+')[0]
(Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -eq $expected
```

已配置桌面版 `dsh` 命令的用户可以执行以下安装命令。

```powershell
dsh plugin --profile desktop add (Resolve-Path -LiteralPath ".\dsh-prompt-rules-0.4.0.tgz").Path
```

使用桌面版自带的 `dsh.cmd` 时，也可将命令开头的 `dsh` 换成 `& "你的安装目录\resources\runtime\cli\bin\dsh.cmd"`。无需从 npm 全局安装本插件。

## 创建第一条规则

点击「新建规则」，名称填写「回答结构」，正文填写「先用一句话给出结论，再分点说明依据」。选择优先级和范围，点击「预览」查看顺序与跳过原因。确认后返回编辑并点击「保存」。仅保存草稿不会更改正式内容。

规则名和正文会作为提示词的一部分发给当前会话使用的模型。请勿在规则中存放密码、令牌或其他敏感信息。

## 升级与恢复

- 升级前建议导出完整配置，按需勾选历史、草稿和异常记录。使用 0.3.0 的用户可以先退出 DSH，复制 DSH 数据目录中的 `storages/dsh_prompt_rules.json`，妥善保存副本。
- 直接升级时会迁移现有 0.3.0 规则库。手动恢复时，选择「导入导出 → 导入」，可读入插件导出的 JSON 或原始 0.3.0 规则文件。
- **合并导入**只处理规则和分组。有冲突时可以保留本地、使用导入或两者保留。
- **完整恢复**只替换文件包含的数据。明确为空的数据会在确认后清空。恢复前会自动留存一个本地恢复点。插件的总开关由 DSH 管理。
- 跨设备导入后，请核对工作区关联。无法匹配的范围暂时不生效，手动重新关联后即可使用。

## 常见问题

**设置中找不到入口**　确认安装的是桌面端配置下的插件，并已启用。关闭托盘进程后重新打开应用。

**预览中没有规则**　检查当前会话模式、分组和规则开关、生效范围及正文重复情况。聊天模式保留原始提示词。预览展示预计追加的规则，运行状态记录宿主组装结果。

**暂时不需要插件**　在 DSH 的插件管理器里停用即可。卸载前请单独备份你的规则库。
