# 接手：dsh-skill-picker（0.7.2，MVP 已实现）

写给下一个对话。这份文件假设你没有本次对话的历史，只按文件执行。

上一轮任务（把 C 盘工作区副本导入 E 盘仓库、先单独提交基线、再按验收矩阵实现）**已经做完**，当初的实现前调查记录在 git 历史的 `6d50a4f` 版 `AGENTS.md` 里，需要考古时用 `git show 6d50a4f:AGENTS.md`。

现在只剩两类工作：**真实页面核验**，以及可选的**发布收尾**。文件里标「已实测」的都附了命令或文件位置；标「未验证」的不要当成已实现。

用户的长期要求，继续有效：

- 需要安装插件或修改 DSH profile 时**先问**，不要自己装。
- 没有在真实页面验证过的功能，必须明确写成「未验证」。
- 不在 C 盘改代码；C 盘那份只是历史基线，只读。

---

## 1. 一句话状态

- 仓库 `<仓库根目录>`，分支 `main`，源码版本 `0.7.2`（HEAD 见 `git log`；工作树状态和是否已推送看 `git status -sb`）。
- 0.5.1 来自外部 PR #2（`xuanranq/feat/zh-compact-rows`，提交 `4ac7149`）：只动词库、版本号、README 一行和生成物 `client.js`，没有改代码和测试。改动是把词库从 17 条扩到 28 条、每条都加 `descriptionZh`。
- profile 以 `"dsh-skill-picker": "link:<仓库绝对路径>"` 挂载，`node_modules\dsh-skill-picker` 是指向仓库的 junction，历史安装记录为 `0.7.0`，当前安装版本未验证。
- 功能面全部落地：`conversation.input.left` 的「技能」chip 和面板、`GET/PUT /dsh-skill-picker/state`、包装 `ctx.skills.snapshot` 按目录和会话裁描述。
- 逻辑测试与打包检查全绿（2026-12-05 实跑，逐条 exit 0）。真实页面上的显示、点击、保存反馈**没有由 agent 验证**：本会话没有浏览器控制权。
- 面板演进：0.3.0 独立样式表（`PANEL_CSS`）加分档控件；0.4.0 中文词库、扩展/底层分组和折叠开关；0.5.0 单项 38px 紧凑行、点开看详情、`descriptionZh` 完整译文；0.5.1 把词库扩到 28 条、每条都有 `descriptionZh`。几何和滚动行为都用 headless Chrome 量过，同样不等于线上验证。
- 0.6.0 让词库可信度进入构建和展示：展示文本仍在 `data/skills-zh.json`，状态与来源在 `paper/skills-zh-sources.json`，构建时合并并校验；面板按 `verified / inferred / stale / missing` 决定详情内容。0.7.0（A2）把词库从 28 条扩到 103 条：本机 92 项技能全部有中文短名和摘要，新条目一律 `inferred`。研发方向在 `docs/ROADMAP.md`，执行步骤在 `docs/IMPROVEMENT-METHOD.md`。

---

## 2. 产品契约（已定，不要重新讨论）

### 2.1 三档语义

| 档位 | 目录里保留什么 | 用途 |
| --- | --- | --- |
| `full` | 全部技能的全部原始描述 | 回到 DSH 原生行为，出问题一键退回 |
| `entry` | 全部技能的**名字**，只有勾选项保留描述 | 默认档，主要省上下文的方式 |
| `names` | 全部技能的**名字**，一条描述都不留 | 极致省，靠名字和显式调用 |

三档都保留原本对模型可见的名字。切档不能清空 `entry` 的勾选，来回切一次再切回来勾选要还在。

### 2.2 默认勾选的 12 项

顺序和拼写以 `src/shape.mjs` 的 `DEFAULT_DESCRIBED` 为准：`mma-contest-orchestrator`、`mma-story`、`office`、`ppt-master`、`dsh-doc`、`mma-web-access`、`humanizer`、`video-notes`、`grill-me`、`diagnose-windows-sandbox-acl`、`mma-skill-audit-cleanup`、`mmz-workflow-orchestrator`。

这 12 条就是「帮我选」的全部实现，没有推荐算法。默认项里有的技能在别的机器上可能没装，`scripts/measure.mjs` 会打印 `not installed (ignored)`，属正常。

### 2.3 锁定规则

会话在**第一次真正构建目录**时冻结选择，此后重载 Host 也保持。冻结之后改选择只影响该目录后续新建的会话，界面上必须说清楚。

读状态、开关面板、GET、PUT 都不触发冻结。冻结只发生在 `snapshot()` 被真实调用且带会话身份的时候。首次构建之前，改动要立刻影响当前会话——这是主路径。

升级前就存在的会话没有冻结记录，无法还原当时的选择，这是迁移限制，不要伪造历史。

### 2.4 明确不做

不做使用统计、自动学习、别名解析、硬禁用或卸载、改每个 `SKILL.md` 的原生字段、fork `dsh-tool-skill`、压缩历史、为勾选去改配置 YAML。

取消勾选的意思是「模型看不到这个技能的描述」，不是「技能不可用」。`/准确的技能名` 和 `skill` 工具显式加载照旧。

### 2.5 名字必须全留

本机技能之间有大量不带前缀的互相引用（正文写 `story-long-write`，实际叫 `mma-story-long-write`）。删名字会让模型再也找不到正确的调用名，所以三档都保留完整名字集。任何「只列 12 个」的简化都是错的。

---

## 3. 代码地图

| 文件 | 职责 |
| --- | --- |
| `index.mjs` | 插件入口。`inject = ['skills']`，包 `ctx.skills.snapshot`，注册路由，可选 `ctx.inject(['webServer','connection'])` |
| `src/wrap.mjs` | 只做 registry 层包装，无 DSH 依赖。fail-open，disposer 只在自己仍是当前 wrapper 时还原 |
| `src/shape.mjs` | 纯裁剪逻辑 + `DEFAULT_DESCRIBED`，无依赖，可单独测 |
| `src/store.mjs` | 状态文件读写，无 DSH 依赖。`.tmp` + `rename`，promise 队列串行化 |
| `src/route.mjs` | `GET/PUT /dsh-skill-picker/state` 的纯逻辑，返回 `{status, headers, body}`，便于脱离 Host 测 |
| `src/cwd.mjs` | `canonicalCwd()`。UI 和 Host 共用这一个规范化函数，别再各写一份 |
| `src/client-entry.mjs` | 浏览器侧源文件：chip、面板、`PANEL_CSS`、`panelAnchor()`、`findSkillGroups()`、`skillDetails()`、单项组件 `SkillItem` |
| `client.js` | **生成物**，由 `scripts/build-client.mjs` 从 `src/client-entry.mjs` 产出，不要手改 |
| `data/skills-zh.json` | 展示词库，103 条（本机 92 项技能全覆盖 + 11 项本机没装）。只存展示文本（中文短名、摘要、可选译文、别名、`group`）；状态和来源来自 `paper/skills-zh-sources.json`，构建时合并。不参与裁剪，也不进状态文件 |
| `scripts/build-client.mjs` | 产出 `client.js`。校验词条字段和来源记录，把状态并进词库后嵌入；缺记录、状态非法或缺来源时直接失败 |
| `scripts/draft-zh.mjs` | 列出没有中文条目的技能，保留已写文案；`--check` 在覆盖不全时失败。读本机安装内容，不在 `npm test` 里 |
| `scripts/apply-drafts.mjs` | 把 `paper/skills-zh-drafts.json` 里有文案的草稿提升进 `data/skills-zh.json`；`--check` 只比对仓库内两个文件，跟着 `npm test` 跑 |
| `scripts/pack-check.mjs` | 按 `files` 打包、解压、逐个 import 入口 |
| `scripts/audit-skills.mjs` | 对照本机技能文档刷新词库来源记录；只写 `paper/skills-zh-sources.json`，`--check` 只报告漂移 |
| `docs/ROADMAP.md` / `docs/IMPROVEMENT-METHOD.md` | 研发方向与执行步骤；`docs/SKILLS-ZH-AUDIT.md` 是 A0 审计结论，`paper/skills-zh-sources.json` 是逐条来源与指纹，`paper/skills-zh-drafts.json` 是草稿工作单 |
| `tests/test.mjs` / `tests/route-test.mjs` / `tests/client-test.mjs` / `tests/smoke.mjs` | 17 / 26 / 13 / 13 项断言；`tests/smoke.mjs` 需要能解析 `@deepseek-ai/schemastery` |
| `scripts/measure.mjs` | 量目录字符数，不依赖 DSH |
| `cordis.patch.yml` | bundle patch，`id` 必须与包名一致，不能写行尾注释 |
| `locale/*.json`、`icon.svg` | 插件商城展示元数据，界面文案不在这里（文案在 `src/client-entry.mjs` 的 `TEXT`） |

`client.js` 外形：`window.__ModuleLoader__.load({ id, factory })`，factory 内 `require('react')`，导出 `{ inject: ['slots'], apply(ctx) }`。`package.json` 的 `dsh.client.inject` 写**包名**（客户端依赖），服务名写在插件对象的 `inject` 里。

---

## 4. 已实测的框架事实

以下都是本次实现中从已安装插件和真实调用点读出来、并写进代码的，换 DSH 版本时值得再核一次。

- `dsh-tool-skill` 的调用点是 `ctx.skills.snapshot({ cwd, signal, scope: agent })`。`cwd` 在顶层，会话身份在 `input.scope.session.header`：`header.id` 是 sessionId，`header.cwd` 是同一目录，`header.origin === 'subagent'` 才是子代理（fork 也可能有父会话，不能用「有 parentSession」判断）。`src/wrap.mjs` 两处 cwd 都取。
- `ctx.connection.admit(request)` 返回 `undefined`（放行）或带 `rejection` 的对象，`rejection` 是 401 / 403。路由先准入再读 body。
- `browser.webServer.register({ kind: 'exact', path, handler })` 可用；handler 自己解析查询串。
- `ctx.skills.list({ cwd, scope: agent })` 存在且**不经过**被包装的 `snapshot`，所以面板读到的是原始描述。`ctx.get('agents')?.get(sessionId)` 取不到时退回不带 scope 的调用，不抛错。
- 客户端 slot `conversation.input.left` 在会话作用域，props 里有 `sessionId` 和 `useSessions`；cwd 用 `useSessions(s => s.byId[sessionId]?.cwd)` 取。覆盖层要 portal 到 `document.body`。
- 主题 token 用 DSH 自己的：`--dsw-alias-bg-base`、`bg-layer-1`、`bg-layer-2`、`bg-overlay`（不透明）、`border-l1/l2`、`brand-primary`、`label-primary/secondary`、`state-error/idle/success/warn-primary`、`--dsw-specific-sidebar-fill`。
- 本地 link 安装不会自动装 peerDependency。开发目录需要 `<仓库根目录>\node_modules\@deepseek-ai\schemastery` 这个 junction 指向 profile 里的同名包，Host 才能解析。`node_modules` 不提交。

---

## 5. 关键实现决策与踩过的坑

- **只裁描述，不删名字**。`shapeSkills` 保留 `name`、顺序、`invocation`、快照元数据和完整性标记，只改 `description`。真正装了新技能时照常发布，锁定的是「选择」不是注册表。
- **冻结只在一个地方**：`index.mjs` 的 `resolve()`。GET 无论如何不能创建冻结，否则打开面板就会改动活会话。
- **首次冻结优先**：`store.freeze()` 发现已有记录就原样返回，后来的调用改不了已构建的会话。
- **冻结记录不再按天过期**。上一版有 30 天 TTL，会让开了很久的会话在重新构建目录时又追加一份替换目录。现在按数量淘汰：`freezes` 上限 1000，`preferences` 上限 500，旧的先掉。`src/store.mjs` 顶部注释写了原因。
- **`defaultSelection` 传函数**，路由每次现取配置，避免面板显示的新会话默认值和实际冻结值不一致。
- **`canonicalCwd` 单点**：Windows 盘符大小写、斜杠方向、尾斜杠、根目录、空格、中文路径都归到同一个键。UI 和 Host 必须都调它，历史上就是这里不一致导致「设了不生效」。
- **fail-open 是真的 fail-open**：解析或裁剪抛错就返回未裁剪快照。测试里有专门用例，别为了断言变绿放宽条件。
- **`ctx.effect` 卸载时 `restore()`**，且只在自己仍是当前 wrapper 时还原，不会覆盖别人装的更新 wrapper。
- **面板锚定用像素算，不用 CSS 百分比**：`panelAnchor(rect, viewport)` 宽上限 400、高上限 600，上方空间不足 320 就翻到下方，左右夹紧、最小宽 240，并且不再保留 120px 高度下限（那只会在小视口把面板顶出屏幕）。短面板靠 `data-compact` 切到中段滚动；窗口 resize 时重算。
- **不要再把档位放回 `display:grid; gridTemplateColumns:'16px auto'`**。0.2.1 的 bug 就是它：第三个子元素（说明文字）被自动排进 16px 宽的 radio 列，一个字一行。0.3.0 改成 `.sp-segments` 里的三个等宽 `label`，说明单独一行；面板样式全部在 `PANEL_CSS`，组件只挂 class，不再写内联样式对象，也不再给 token 留字面色回退。
- **词库只影响显示**：`data/skills-zh.json` 按原名精确匹配，勾选、React key、保存和计数仍用原始 `{name, description}`；没覆盖的技能回退原名与原描述。分组用词库里的 `group` 精确判定，`SYSTEM_PREFIXES` 首版为空（`dsh-doc` 面向用户，ACL 诊断没有前缀），前缀只作为兜底。折叠开关只改浏览器 state，不发 PUT，`inert` 负责把收起的行移出 Tab 序。
- **单项是并列控制区，不是整行可勾选**（0.5.0）：左边 `label` 只包复选框，右边原生 `button` 负责展开，详情用 `0fr → 1fr` 的 grid 折叠，收起时 `inert`。整行高度用 `min-height: 38px`（触屏 44px）撑开，不给整行绑第二个展开事件；0.4.0 那种把整行包进 label 的 86px 双语行已经删掉，`.sp-row/.sp-bilingual/.sp-summary` 这些类不要再加回来。
- **密度靠布局挤出来，不靠缩小热区**：档位和搜索并排（`.sp-toolbar`，容器窄了自动折行），首次构建提示并进档位说明那行，底层技能数量写进开关标签。584px 面板因此从 2 行可见变成约 7.6 行（2026-12-05 headless 实量）。
- **词库展示按核对状态走**（0.6.0）：`data/skills-zh.json` 只存文本，状态与来源在 `paper/skills-zh-sources.json`，构建时合并进 `client.js`。`skillDetails()` 的分支是：`verified` 只显示已核对译文；`inferred` 先显示原描述，改写文本放在「未核对的中文说明」标题下；`stale` 换成「来源已变化，待复核的中文说明」；`missing` 只显示原名和「待补充」，行内也不显示中文短名。没有状态的行走 `verified` 分支，保持词库外技能原有的行为。
- **构建会挡住没有来源的说法**：`scripts/build-client.mjs` 在缺记录、状态非法，或 `verified`/`inferred`/`stale` 没有来源路径与指纹时报错。改动词库后先跑 `scripts/audit-skills.mjs` 再构建，别绕过这道校验。
- **审计事实**（A0，2026-12-09）：28 条里 5 条逐句对应（`office`、`ppt-master`、`dsh-doc`、`mmz-workflow-orchestrator`、`diagnose-windows-sandbox-acl`，已确认 `verified`），12 条按用途改写、会丢细节（例如 `mma-contest-orchestrator` 的 baseline/replay/AUTO·COLLAB·LOCK，`mma-story` 的 Dashboard 与触发词，`grill-me` 的「仅点名触发」），11 条在本机找不到同名技能。
- **词库覆盖和流程**（A2，0.7.0）：103 条覆盖本机 92 项技能，其中 82 条带译文、21 条原文已是中文只留摘要。日常流程是 `draft-zh.mjs` 列缺口并保留已写文案 → 把中文写进 `paper/skills-zh-drafts.json` → `apply-drafts.mjs` 提升进 `data/skills-zh.json` → `audit-skills.mjs` 生成 `inferred` 记录 → `build-client.mjs` 嵌入。draft 和 audit 读本机安装内容，不进 CI；apply-drafts 只比对仓库内文件，跟着 `npm test` 跑。新条目默认落在「扩展功能」组，是否把 `mmz-*`/`mmy-*`/`playwright-*` 这类基础设施归入「底层优化」还没定。
- **`save` 的依赖收窄到 `hasState` 布尔**：`save` 只读 `state === null`，收紧后引用在重载之间稳定，`memo` 过的行才不会被整体重渲染。别改回 `[..., state, ...]`，也别写忽略函数变化的自定义比较器。
- **`private: true`** 挡着 npm 发布，是有意的。要发布再单独决定，别顺手删。
- **`engines.dsh` 是 `>=0.2.0-rc.1`**，DSH 版本不满足会挡安装。

---

## 6. 已完成与未验证

| 项目 | 状态 | 证据 |
| --- | --- | --- |
| 三档裁剪、名字全留、元数据不变 | 逻辑通过 | `tests/test.mjs`、`tests/route-test.mjs` |
| 按目录记忆、路径规范化各种形态 | 逻辑通过 | `tests/test.mjs` |
| 首次构建冻结、首冻优先、PUT 不覆盖锁定 | 逻辑通过 | `tests/test.mjs`、`tests/smoke.mjs` |
| 子代理空目录、fork 正常、匿名快照透传、注销复原 | 逻辑通过 | `tests/smoke.mjs` |
| fail-open 只在异常时发生 | 逻辑通过 | `tests/test.mjs` |
| HTTP 400/404/405/413/415、GET 不创建冻结、PUT 落盘 | 逻辑通过 | `tests/route-test.mjs` |
| chip 注册进 `conversation.input.left`、生成物不漂移 | 逻辑通过 | `tests/client-test.mjs`、`build-client --check` |
| 面板布局（档位横排、不溢出、两种滚动模式） | 本地 headless 量过几何 | `.dsh-preview/panel-{wide,open,narrow,dark}.png` |
| 中文展示、分组折叠、`inert`、单滚动区 | 本地 headless 量过几何 + 逻辑测试 | `tests/client-test.mjs`、`.dsh-preview` |
| 单项 38px 紧凑行、单个展开、收起 `inert`、窄窗折行 | 本地 headless 量过几何 + 逻辑测试 | `tests/client-test.mjs`、`.dsh-preview/panel-{wide,expanded,narrow,min}.dom.html` |
| 详情按状态展示（verified/inferred/stale/missing），缺状态走老分支 | 逻辑通过 | `tests/client-test.mjs` 的 `skillDetails` 用例 |
| 词库与来源记录一一对应、构建挡住无来源的译文 | 通过 | `tests/client-test.mjs`、`scripts/build-client.mjs` 校验 |
| 词库覆盖本机全部 92 项技能，构建校验通过 | 通过 | `data/skills-zh.json`（103 条）、`build-client --check`、`draft-zh --check` |
| 0.5.1 词库审计 A0（28 条逐项对照来源与指纹） | 通过 | `docs/SKILLS-ZH-AUDIT.md`、`paper/skills-zh-sources.json`、`scripts/audit-skills.mjs` |
| A2 草稿流程（draft → apply → audit → build）可重复 | 通过 | `paper/skills-zh-drafts.json`、`apply-drafts --check`、`tests/client-test.mjs` |
| 长中文短名在窄窗不溢出、行高仍 38px | 本地 headless 量过几何 | `.dsh-preview/panel-{wide,min}.png` |
| 译文的还原度 | 5 条逐句对应、12 条改写、11 条本机无来源 | 审计结论；`--check` 自洽 |
| 打包后入口全部可 import | 通过 | `pack-check.mjs`（15 个文件） |
| 真实页面：chip 显示、搜索、勾选、键盘、保存反馈、锁定提示 | **未验证** | 无浏览器控制权 |
| Host 冷启动后首读、并发读写 | **未验证** | — |
| CI 首次运行 | 未确认 | `.github/workflows/ci.yml` |

`scripts/measure.mjs` 当前量级（76 项技能，仅目录文本，不是整轮请求，也不是计费 token）：`full` 18,670 字符，`entry` 3,914（约 -79%），`names` 2,294（约 -88%）。

---

## 7. 下一步（按顺序）

1. 让用户刷新页面核验。旧样式按 Ctrl+Shift+R，仍是旧的就重启 DSH 再刷新。本机没有 `pnpm run dev:web` 监听，客户端改动不会热更新，只能重建产物后刷新。
2. 走一遍人工清单（见第 10 节），把结果写回这份文件。不要凭推测把「未验证」改成「通过」。
3. 确认 CI 首跑是否绿。`tests/smoke.mjs` 和 `pack-check.mjs` 依赖本机 DSH 与 schemastery，所以没进 `test:ci`。
4. 可选，需要用户点头才做：打 `v0.7.0` tag 和 GitHub Release、补仓库 description/topics、决定要不要去掉 `private` 发布到 npm。
5. 词库方向：A0 审计、A1 状态与展示、A2 草稿生成都已完成；现在是 5 条 `verified`、87 条 `inferred`、11 条 `missing`。接下来可选：把 87 条逐项核对后转 `verified`（重点看 `mmz-*`/`mmy-*` 的译文是否忠于原文），决定 `mmz-*`/`mmy-*`/`playwright-*` 是否归入「底层优化」组，或做 A3 变更检测。

---

## 8. 用户数据

- 状态文件位于 `$DSH_HOME/skill-picker/state.json`，默认在 `~/.dsh` 下。偏好和会话冻结记录都是真实用户数据。
- **不要删除、不要重写、不要在测试里碰它**。所有存储测试用独立临时路径。
- 多个 profile 共用同一个 `DSH_HOME` 就会共用这份文件。

---

## 9. 安装、升级、回滚

- 当前用本地 link 安装，profile 里是 `link:<仓库绝对路径>`。装/改 profile 前先问用户。
- 安装走「插件 → 添加插件」，选这个目录的绝对路径。不要手动改 profile 的 `package.json`，不要覆盖 ASAR，不要把源码复制进 `node_modules`。
- 改行为或清单就要升版本号，否则分不清装的是哪一份。README 里的版本号跟着改。
- 装完必须再核一遍功能，不能只看工具说成功。
- 回滚：用插件管理禁用或移除，保留 `state.json`。把档位调成 `full` 只恢复目录详细度，不等于卸载，也撤不掉已经写进会话历史的目录。

---

## 10. 人工核验清单（真实页面）

| 场景 | 必须看到 |
| --- | --- |
| 首发前 | 一条消息都没发也能打开面板、搜索、改档、勾选并保存；chip 数字跟着变 |
| 首发时 | 第一条消息的目录反映刚才的选择；chip 进入锁定态显示锁定结果 |
| 首发后 | 再改选择只影响该目录的新会话；旧会话的 chip 不变，面板写明这一点 |
| 换目录 | 另一个工作目录不受影响；同目录开新会话拿到新选择 |
| 重启 Host | 三条冻结记录仍然正确 |
| 面板 | 档位和搜索同一行、说明不竖排、列表可滚动、不压住输入框和 chip；Esc 关闭并把焦点还给 chip；窄窗口自动折行、不溢出；亮暗主题都正常 |
| 单项 | 每行约 38px；点文字或箭头只展开这一项，复选框只勾选不展开；展开后显示原名加说明（优先中文译文）；收起项 Tab 不到；触屏行高 44px |
| 保存 | 连点三次落盘最后一次；保存失败有可见提示且能重试；切会话后旧响应不覆盖新界面 |

拿不到浏览器控制权就分开报告：逻辑测试结果、插件安装状态、真实页面未验证到哪一步。不要去找登录凭据，不要另开 Web 服务顶替现有页面。

---

## 11. 环境坑

- 原生 Node 不在 PATH。用 `%USERPROFILE%\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`。没有 npm/pnpm 可用。
- 逐条看退出码，别用最后一条的成功盖掉前面的失败。
- ASAR 不是普通目录，`ls`、`grep` 原生遍历会报 `Not a directory`，用文件读取工具。DSH 实现体在 `<DSH_APP_ASAR>\dsh\`。
- GUI 地址按当前会话给的值来，每次可能不同。不要另起服务。
- 工作区里还有其他项目（`qq-chat-exporter`、`qdu-vllm-work` 等）各自的 `AGENTS.md`，一个字都别动。目标文件只有本仓库的 `AGENTS.md`。
- `.dsh-preview/` 在 `.git\info\exclude` 里，是本地预览产物，不提交。

---

## 12. 交付时必须在回复里写清

- 装的是哪个版本，在哪个绝对路径。
- 从界面哪个位置打开。
- 勾选对哪一次会话生效，锁定后怎么才能用上新的选择。
- 跑了哪些命令，哪些通过，哪些没通过。
- 真实页面验证到哪一步，哪些只是逻辑测试或本地渲染通过。
- 怎么回滚。

只有界面可达、首发前能配置、目录隔离有证据，才能说这个功能做完了。缺任何一项，按实际状态说明。





