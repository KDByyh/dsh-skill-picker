# dsh-skill-picker

仓库：https://github.com/KDByyh/dsh-skill-picker

`dsh-skill-picker` 是 DeepSeek Harness 的技能目录插件。它保留当前会话可见的全部技能名称，只调整哪些技能描述进入目录。取消勾选不会禁用技能：仍可输入 `/准确的技能名`，或让模型用 `skill` 工具显式加载。

## 三种档位

| 档位 | 名称 | 描述 |
| --- | --- | --- |
| `full` | 全部保留 | 保留全部原始描述，等同 DSH 原生目录 |
| `entry`（默认） | 全部保留 | 只保留勾选项的描述 |
| `names` | 全部保留 | 不附带任何描述 |

只有 `entry` 档可以勾选。切到其他档位不会清空已勾选项，切回来仍在。默认勾选的 12 项：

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

一次包含 76 项技能的本机测量：目录文本从 `full` 的 18,670 字符降到 `entry` 的 3,914 字符（约 79%），`names` 为 2,294 字符（约 88%）。这些数字只统计目录文本，不是整轮请求，也不是计费 token。

## 用起来

输入栏左侧有一个「技能」chip，显示当前会话目录里真正带描述的技能数，例如 `技能 12/76`。点开可以搜索、切换档位、勾选描述。面板会说明三件事：名字一条不删；未描述的技能仍可按名加载；锁定后的改动只给新会话。

面板按 `skills-zh.json` 显示中文短名和原始技能名，搜索同时匹配中文、原名、原描述、中文译文和别名。技能分成「扩展功能」和「底层优化」两组，底层默认折叠，展开开关只影响列表显示。词库在构建时嵌入 `client.js`，不参与描述裁剪，也不写入目录偏好或冻结记录。词库没覆盖的技能回退到原名和原描述。每个技能默认只占一行 38px：左边复选框只管勾选，其余部分是展开按钮，点开后显示原名和说明。说明按词库的核对状态显示：已核对的译文单独显示；未核对的改写先给原描述，再标出「未核对的中文说明」；本机没有 `SKILL.md` 的条目只显示原名和「待补充」，不按名字猜用途。收起时详情不在 Tab 序里；触屏设备上整行高 44px。

发送首条消息之前即可打开面板并保存。发送首条消息时，目录按当时的选择构建。打开面板、读取状态、保存偏好都不会触发锁定。

## 锁定与按目录保存

会话在第一次真正构建技能目录时锁定档位和勾选。锁定后：

- 当前会话的 chip 显示锁定结果，不再跟随面板里的新选择。
- 继续改档或改勾选只影响同一工作目录中新建的会话。
- 其他目录互不影响。
- 重建 Host 后，锁定记录仍然有效。

升级前就存在、没有锁定记录的会话，无法还原它当时的选择。这是迁移限制。

偏好按工作目录保存，路径做了统一：Windows 盘符大小写、斜杠方向、尾斜杠、根目录、空格和中文路径都会归一到同一个键。

## 记录保留

状态文件位于 `%DSH_HOME%\skill-picker\state.json`。没有设置 `DSH_HOME` 时使用 `~/.dsh`。多个 profile 共用同一个 `DSH_HOME` 时会共用这份文件。

`freezes`（会话锁定）最多保留 1000 条，`preferences`（目录偏好）最多保留 500 条。超过上限时按时间删除最旧的记录。记录不再按天数过期，避免一个长期会话在 30 天后重新构建目录、又追加一份替换目录。

## 安装与回滚

本包版本为 `0.7.0`。通过 DSH 的「插件 → 添加插件」选择这个目录的绝对路径安装。不要手动改 profile 的 `package.json`，也不要把源码复制进 profile 的 `node_modules`。本地目录安装后需要重启 DSH 才会加载新的 Host 和浏览器代码。

本地 link 安装不会把 peerDependency 自动装进这个目录。当前开发目录用 `node_modules\@deepseek-ai\schemastery` junction 指向 profile 里的同名包，Host 才能解析 `@deepseek-ai/schemastery`。删掉这个 junction 后，已安装的插件会在加载时找不到依赖。

回滚时用插件管理禁用或移除插件，或退回旧版本。保留用户的 `state.json`。把档位调成 `full` 只恢复目录详细度，不会卸载插件，也撤不掉已经写入会话历史的目录。

## 已知限制

- 会话还没有建立 agent 时，面板读取技能列表会退回不带 scope 的全局层。首条消息之后目录按会话的 agent preset 层发布，两边的技能集合可能不同。
- 面板只列 `modelInvocable` 的技能，和实际发布的目录保持一致。`disable-model-invocation` 的技能不会出现在面板里，但仍可按名显式调用。
- 词库 103 条：本机装的 92 项技能全部有中文短名和摘要，另 11 条对应的技能在本机没有安装。已核对状态的只有 5 条，其余 87 条是待核对的草稿，82 条带完整中文译文，21 条的原文本来就是中文、不再重复翻译。面板会把草稿标成「未核对的中文说明」。逐条来源和内容指纹在 `paper/skills-zh-sources.json`，核对结论在 `paper/SKILLS-ZH-AUDIT.md`，草稿工作单在 `paper/skills-zh-drafts.json`。词库没覆盖的技能展开后显示原描述，不做在线翻译。
- 浏览器端需要 `react` 和 `react-dom` 从 DSH 的模块表提供；本插件不捆绑 React。

## 开发验证

在项目根目录运行，使用本机 DSH 运行时自带的 Node。逐条看退出码。

```powershell
$node = 'C:\Users\20475\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe'
& $node test.mjs
& $node route-test.mjs
& $node client-test.mjs
& $node smoke.mjs
& $node measure.mjs
& $node scripts/build-client.mjs --check
& $node scripts/apply-drafts.mjs --check
& $node scripts/pack-check.mjs
```

`client.js` 是生成物，源文件是 `client-entry.mjs`。改完源文件运行 `node scripts/build-client.mjs`，`--check` 会在两者不一致时失败。构建还会读 `paper/skills-zh-sources.json`，词库里有条目没有对应的来源记录时直接失败。

词库的日常流程：`scripts/draft-zh.mjs` 对照本机技能文档列出没有中文条目的技能（`--check` 在覆盖不全时失败），把中文写进 `paper/skills-zh-drafts.json` 后用 `scripts/apply-drafts.mjs` 提升进 `skills-zh.json`，再用 `scripts/audit-skills.mjs` 刷新来源记录。前两个脚本依赖本机安装内容，所以不在 `npm test` 里；`apply-drafts.mjs --check` 只比对仓库内两个文件，跟着 `npm test` 跑。

`smoke.mjs` 需要能解析 `@deepseek-ai/schemastery`。开发区用 junction 指向本机 profile 里的同名包即可，不要把 `node_modules` 提交进仓库。`pack-check.mjs` 按 `files` 清单打包、解压，再从解压后的目录逐个 import 入口。

真实页面里的 chip 显示、搜索、键盘操作和保存反馈仍需在安装后验证；逻辑测试通过不等于页面验证通过。

## 许可证

MIT，见 [LICENSE](LICENSE)。


