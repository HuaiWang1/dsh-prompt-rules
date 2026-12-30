<p align="center">
  <img src="assets/logo.svg" alt="DSH Prompt Rules" width="76" height="76">
</p>

<h1 align="center">DSH Prompt Rules · 提示词规则</h1>

<p align="center">为 DeepSeek Harness 的不同工作区管理提示词，发送前预览哪些规则会生效。</p>

<p align="center">
  <a href="https://github.com/HuaiWang1/dsh-prompt-rules/releases/latest">下载插件</a> ·
  <a href="docs/INSTALL.md">安装指南</a> ·
  <a href="docs/COMPATIBILITY.md">兼容性</a> ·
  <a href="CHANGELOG.md">更新记录</a> ·
  <a href="LICENSE">MIT</a>
</p>

![分组目录与规则编辑器](assets/editor.png)

## 第一次使用

1. 下载 [v0.4.0 安装包](https://github.com/HuaiWang1/dsh-prompt-rules/releases/download/v0.4.0/dsh-prompt-rules-0.4.0.tgz)，保留 `.tgz` 文件。按[安装指南](docs/INSTALL.md)安装到 DSH 桌面版 0.4.1，并在插件列表启用。
2. 打开「设置 → 提示词规则」，点击「新建规则」。例如，名称填「回答结构」，正文填「先用一句话概括结论，再按需要补充依据和下一步建议」。
3. 选择生效范围和优先级。点击「预览」核对追加顺序，返回编辑后保存。

新安装时规则库为空。截图中的分组和规则仅作示例。

## 哪些规则会生效？

| 你想做的事 | 操作 |
| --- | --- |
| 所有项目都使用中文回复 | 把「回答语言」设为全局 |
| 只在某个项目里要求代码附带测试 | 创建「开发」分组，指定工作区，让组内规则继承该范围 |
| 临时关闭一组偏好 | 关闭分组开关，各条规则的开关会保留 |
| 查看草稿会改变什么 | 在预览中切换「当前草稿」和「已保存版本」，或查看「修改对比」 |
| 找回改动前的内容 | 从「历史版本」对比并恢复单条规则或整个版本 |

启用的规则先按范围筛选，再按**高、普通、低**排序。同一优先级按分组和组内顺序排列。正文完全相同的规则只追加一次。未识别工作区的会话仅使用全局规则。

![生效预览与规则顺序](assets/preview.png)

智能体模式和传统模式须通过宿主的兼容性检查。聊天模式保留原始提示词。预览列出插件拟追加的文字和跳过原因，实际组装情况可在「运行状态」查看。

## 备份与隐私

- 本地保留最近 30 个普通历史版本，标记为重要的版本单独保留。历史恢复现有规则时只恢复名称和正文，恢复已删除的规则后默认停用。
- 支持单条规则、分组、完整配置的 JSON 导入导出。完整配置支持合并导入和完整恢复。恢复前自动生成一份本地恢复点。
- 插件不主动请求模型，也不提供云同步。实际生效的规则会随 DSH 的提示词发送给所选模型。请勿在规则中放入密钥或密码，也不要在公开问题中上传个人配置、备份或日志。

## 开发与测试

使用 Node.js 22 或更高版本。构建与核心测试只使用 Node.js 内置模块，运行插件所需的服务由 DSH 提供。

```sh
npm run build
npm test
```

`client.js` 由 `src/product/` 下的界面、样式与共享规则模型生成。桌面设置页的独立交互测试使用 Python、Playwright 和 Microsoft Edge，运行 `python -B tests/settings.py`。该测试使用内存规则库。

遇到问题请[提交 Issue](https://github.com/HuaiWang1/dsh-prompt-rules/issues)，附上 DSH 版本、插件版本和可复现的最小示例。

## 许可

本项目为独立的第三方插件，采用 [MIT 许可证](LICENSE)。DeepSeek Harness 由用户单独安装。
