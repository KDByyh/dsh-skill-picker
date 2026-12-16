# dsh-skill-picker

[![CI](https://github.com/KDByyh/dsh-skill-picker/actions/workflows/ci.yml/badge.svg)](https://github.com/KDByyh/dsh-skill-picker/actions/workflows/ci.yml)
[MIT 许可证](LICENSE) · [更新日志](CHANGELOG.md) · [开发路线](docs/ROADMAP.md) · [反馈问题](https://github.com/KDByyh/dsh-skill-picker/issues)

**为 DeepSeek Harness（DSH）精简会话中的技能目录。** 如果你装了几十个技能，却只想让模型根据描述自动发现其中几个，可以在发送第一条消息前选出这些技能。所有原本可见的技能名都会保留，未勾选的技能仍可用 `/准确的技能名` 或 `skill` 工具加载。

## 快速开始

需要 DSH ≥ `0.2.0-rc.1`、Node.js ≥ 20，且插件目录能解析 `@deepseek-ai/schemastery` ≥ 0.1.0。当前版本为 **0.7.2**，通过本地目录安装。仓库已包含构建好的浏览器入口。

```sh
git clone https://github.com/KDByyh/dsh-skill-picker.git
cd dsh-skill-picker
node --input-type=module -e "await import('./index.mjs')"
```

如果最后一步提示缺少 `@deepseek-ai/schemastery`，可在克隆目录运行 `npm install --no-save --package-lock=false @deepseek-ai/schemastery` 后重试。本地链接安装不会自动提供这个依赖。浏览器端的 React 和 React DOM 由 DSH 提供。

1. 在 DSH 的「插件 → 添加插件」中选择克隆目录的绝对路径，重启 DSH。
2. 在工作目录中新建会话，发消息前点输入框左侧的「技能」，选择「仅入口」。
3. 搜索一个已安装的技能。点名称查看说明，用左侧复选框选择是否保留描述。等面板确认保存后再发送消息。
4. 首次构建目录后，入口数字显示该会话的锁定结果。例如 `技能 12/76` 表示 76 项可见技能中有 12 项带描述。

## 怎么选档位

| 面板档位 | 保留的描述 | 适用场景 | 示例目录字符数 |
| --- | --- | --- | ---: |
| 全量 `full` | 全部原始描述 | 探索陌生技能、排查调用问题 | 18,670 |
| 仅入口 `entry`（默认） | 仅勾选项 | 日常工作，保留常用技能的用途提示 | 3,914（减少约 79%） |
| 仅名字 `names` | 全部省略 | 已知准确名称，习惯显式调用 | 2,294（减少约 88%） |

示例来自一次包含 76 项技能的历史测量。比例只针对技能目录文本，不能直接推算整轮请求的 token 数或费用。只保留名字时，模型可能更难判断何时使用某个技能。

<details>
<summary>查看「帮我选」使用的 12 个默认技能</summary>

这是固定列表，未安装的项会被忽略。只有「仅入口」可勾选，切换档位会保留已有选择。完整定义见 [DEFAULT_DESCRIBED](src/shape.mjs)。

- `mma-contest-orchestrator`
- `mma-story`
- `office`
- `ppt-master`
- `dsh-doc`
- `mma-web-access`
- `humanizer`
- `video-notes`
- `grill-me`
- `diagnose-windows-sandbox-acl`
- `mma-skill-audit-cleanup`
- `mmz-workflow-orchestrator`

</details>

## 为什么改完勾选，当前会话的数字没变？

**第一次实际构建技能目录时，DSH 会锁定该会话的选择。** 通常发生在首次发送消息时。打开面板、读取状态或保存偏好都不会触发锁定。

例如，你在项目 A 勾选了 `office`，发送消息后又取消勾选。原会话依旧保留它的描述。同目录新开的会话会使用取消勾选后的偏好，项目 B 的设置保持独立。锁定记录会跨 Host 重启保留，升级前没有记录的会话无法还原历史选择。

## 搜索与中文说明

按原名、中文短名、原描述、中文译文或别名搜索。找不到时也可展开默认折叠的「底层优化」。分组开关只影响列表显示。中文词库只用于界面，不改变模型收到的原始描述。

| 词条状态 | 展开后看到的内容 |
| --- | --- |
| 已核对 | 中文译文 |
| 未核对或来源已变化 | 原描述在前，中文说明带复核提示 |
| 已收录但缺少来源 | 原名和「待补充」 |
| 未收录 | 原名和原描述 |

## 常见问题与回滚

- **没有「技能」入口或仍显示旧版**。检查插件是否启用、目录是否正确以及依赖能否加载。重启 DSH 后用 `Ctrl+Shift+R` 强制刷新。
- **保存失败**。检查状态目录是否可写，重试后确认保存结果。若提示已保存但列表刷新失败，可重新打开面板获取列表。
- **首发前后列表有差异**。会话尚未建立 agent 时使用全局列表，之后按会话预设加载。面板只列允许模型调用的技能。
- **想恢复原始目录**。选「全量」，已锁定时再开新会话。彻底停用可在插件管理中禁用或移除插件，保留状态文件。已写入会话历史的目录不会被清除。

## 记录保留

状态文件位于 `%DSH_HOME%\skill-picker\state.json`。没有设置 `DSH_HOME` 时使用 `~/.dsh`。多个 profile 共用同一个 `DSH_HOME` 时会共用这份文件。

`freezes`（会话锁定）最多保留 1000 条，`preferences`（目录偏好）最多保留 500 条。超过上限时按时间删除最旧的记录。记录不再按天数过期，避免一个长期会话在 30 天后重新构建目录、又追加一份替换目录。

## 参与开发

| 位置 | 用途 |
| --- | --- |
| [index.mjs](index.mjs)、[client.js](client.js)、[cordis.patch.yml](cordis.patch.yml) | Host 入口、浏览器生成物和 DSH 加载配置 |
| [src/](src/) | 目录裁剪、快照包装、状态存储、路由和面板源码 |
| [tests/](tests/) | 逻辑、路由、客户端和插件集成测试 |
| [scripts/](scripts/) | 构建、打包检查、目录测量和词库维护 |
| [data/](data/) · [paper/](paper/) · [locale/](locale/) | 展示词库、草稿与来源记录、插件商城多语言文案 |
| [docs/](docs/) | 设计方案、[词库审计](docs/SKILLS-ZH-AUDIT.md)和[改进计划](docs/IMPROVEMENT-PLAN-0.7.md) |

在仓库根目录运行以下命令。基础检查只需 Node.js 和 npm。完整测试和打包检查需要上述 peer 依赖，打包还需要 `tar`。

```sh
npm run test:ci
npm test
npm run pack:check
```

- **改面板**。编辑 [src/client-entry.mjs](src/client-entry.mjs)，运行 `npm run build:client`，将重新生成的 `client.js` 一并提交。用 `npm run check:client` 核对生成物。
- **补词条**。在具备本地技能来源的环境运行 `npm run draft:zh`，填写 [草稿](paper/skills-zh-drafts.json)，依次运行 `npm run apply:drafts`、`npm run audit:skills`、`npm run build:client`。提交前检查[来源记录](paper/skills-zh-sources.json)的差异，避免把本机缺少的来源误标为缺失。
- **测量目录**。在 Windows 上运行 `npm run measure`，读取 `%USERPROFILE%/.dsh/skills`。有效样本数和描述长度会影响结果。

真实 DSH 页面上的首发前保存、锁定提示、跨目录切换、键盘操作和保存反馈仍**未验证**。反馈问题时请附 DSH 版本、操作步骤和预期结果，隐去本机路径和会话标识。
