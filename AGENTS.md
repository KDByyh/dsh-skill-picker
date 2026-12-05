# 接手：把 dsh-skill-picker 做成能在本机用起来的技能选择器

这份文件写给下一个对话。它假设你没有本次对话的历史，只按文件执行。文件里所有「已确认」的事实都在 2026-12-04 从磁盘实读得出，所有「待核」的项目我都没有验证，不要当成已实现。

用户已经把设计定下来了：三档、按目录记住、会话内锁定、手写 12 条默认勾选。这一轮做 MVP，不重新讨论方向，不再拷问设计。用户同意开始实现后，你的任务是把输入栏里的选择器真正跑到页面上，而不是再交一份方案。

如果用户在拿到这份文件后只要求解释、评审或继续规划，不要安装插件、不要改 profile。

---

## 1. 一句话状态

Host 侧代码写了大约七成，客户端文件写了但没有任何机制把它发给浏览器，打包清单没跟上，测试还停在旧接口，profile 里挂着包名却查不到对应依赖。装着的还是 11 月 26 日的旧版本，那个版本只有目录裁剪，没有界面。所以现在打开页面看不到任何技能按钮，这是预期结果，不是你的环境坏了。

---

## 2. 产品契约

### 2.1 三档语义

| 档位 | 目录里保留什么 | 用途 |
| --- | --- | --- |
| `full` | 全部技能的全部原始描述 | 回到 DSH 原生行为，出问题时一键退回 |
| `entry` | 全部技能的**名字**，只有勾选项保留描述 | 默认档，主要省上下文的方式 |
| `names` | 全部技能的**名字**，一条描述都不留 | 极致省，靠名字和显式调用 |

三档都保留原本对模型可见的名字。档位切换不能清空用户为 `entry` 勾选的集合，来回切一次再切回来，勾选要还在。

### 2.2 默认勾选的 12 项

顺序和拼写以 `shape.mjs` 的 `DEFAULT_DESCRIBED` 为准，抄写时别改：

`mma-contest-orchestrator`、`mma-story`、`office`、`ppt-master`、`dsh-doc`、`mma-web-access`、`humanizer`、`video-notes`、`grill-me`、`diagnose-windows-sandbox-acl`、`mma-skill-audit-cleanup`、`mmz-workflow-orchestrator`

这 12 条是「帮我选」在 MVP 里的全部实现。不做推荐算法。

### 2.3 锁定规则

一个会话在**第一次真正构建目录**时冻结选择，此后重载 Host 也保持。冻结之后改选择只影响该目录后续新建的会话，界面上要明确写出这一点，不能让用户以为旧会话变了。

读状态、打开关闭面板、GET、PUT 都不触发冻结。冻结只发生在 `snapshot()` 被真实调用且带会话身份的时候。

首次构建之前，改动要立刻影响当前这次会话。这是「开新对话前先配好」的主路径，必须能用。

升级前就存在的会话没有冻结记录，无法还原它当时的选择。这是已知迁移限制，写进说明，不要试图伪造历史。

### 2.4 明确不做

不做使用统计、不做自动学习、不做技能别名解析、不做硬禁用或卸载、不改每个 `SKILL.md` 的原生字段、不 fork `dsh-tool-skill`、不压缩历史、不为了勾选去改配置 YAML。

取消勾选的意思是「模型看不到这个技能的描述」，不是「这个技能不可用」。用户直接输入 `/准确的技能名` 或让模型用 `skill` 工具显式加载，全部照旧。这句话要出现在界面上，否则用户一定会误解。

### 2.5 名字必须全留

本机已装技能之间存在大量不带前缀的互相引用（例如正文里写 `story-long-write`，实际技能名是 `mma-story-long-write`）。删掉名字会让模型找不到正确的调用名，所以三档都保留完整名字集。这条是硬约束，任何「只列 12 个」的简化都是错的。

---

## 3. 为什么改这一层

`@deepseek-ai/dsh-tool-skill` 在 `agent/pre-step` 检查技能目录，按摘要 digest 决定要不要追加一条持久 user 消息 `<available_skills>`。变化时它追加的是**完整的替换目录**，旧目录留在历史里不会消失。所以中途改档位不但省不下之前的注入，还会让模型同时背两份目录，直到上下文被压缩。

结论是包住 `ctx.skills.snapshot(options)`，只改返回的摘要里的 `description`。名字、顺序、`invocation` 字段、快照元数据和完整性标记全部原样保留。真正安装了新技能时不要拦，DSH 该更新就更新，锁定的是「选择」，不是整个注册表。

历史测量，只用于对比量级：当时 76 项用户级技能，`full` 18,670 字符，`entry` 3,914，`names` 2,294，约省 79% 和 88%。这是目录文本，不是整轮请求，也不是计费 token。验收时用当次同一 scope 的目录当分母，别把 76、77、81 写死。

---

## 4. 现场清点

### 4.1 三处副本

| 路径 | 内容 | 能否当开发源 |
| --- | --- | --- |
| `C:\Users\20475\Documents\deepseek-harness\default-workspace\dsh-skill-picker` | 13 个文件，含 `store.mjs`、`route.mjs`、`client-entry.mjs`、`client.js` | 可以，建议作为唯一开发副本 |
| `C:\Users\20475\.dsh\plugins\dsh-skill-picker` | 与上面几乎相同，多了空文件 `smoke.out.txt`；`client.js` 和 `smoke.mjs` 有差异 | 只用来取差异，不要整目录覆盖 |
| `C:\Users\20475\.dsh\profiles\desktop\node_modules\dsh-skill-picker` | 旧基线：只有 `index.mjs`(2656) `wrap.mjs`(1942) `smoke.mjs`(2346) `shape.mjs` `measure.mjs` `test.mjs` `package.json` `cordis.patch.yml` `README.md`，全部 2026-11-26 22:20:15 | 不行，这是历史版本，只能用来回滚对照 |

两处源码都不完整，也都有最新的编辑痕迹。不要把任何一份当成已完成的成品。

### 4.2 两份 `client.js` 的真实差异

工作区版本 19,807 字节，`.dsh\plugins` 版本 19,979 字节。差异只有三处：

1. 顶部注释不同。工作区那份写「Regenerate with scripts/build-client.mjs」，而 `scripts` 目录**不存在**（实测 `Test-Path` 为 False）。这条注释是假的，别照着找。
2. `.dsh\plugins` 那份把 `require('react-dom')` 的 try/catch 展开成多行。
3. `.dsh\plugins` 那份在导出的插件对象里多一行 `clientInject: CLIENT_INJECT`（该文件第 496 行）。

第 3 条要特别注意。我遍历了 profile 里所有带 `lib/client.js` 的插件，没有任何一个导出 `clientInject`；`dsh-better-sidebar` 的客户端 bundle 结尾导出的是 `exports.apply` 和 `exports.inject`。所以 `clientInject` 大概率是那次实验留下的多余字段，别继承它。真要确认，按第 6 节去读已安装版本的客户端插件契约。

### 4.3 两份 `smoke.mjs` 的差异

`.dsh\plugins` 那份更严格，多了两组断言：

- 改完目录偏好后开新会话 `s2`，断言 `locked` 等于 `{ level: 'names', described: [] }`，即新会话确实按新偏好锁定。
- 一个还没构建过目录的会话 `s4` 执行 PUT，断言此时 `locked` 为 `null`。

工作区那份只写到「新会话读到新偏好」。合并时**以 `.dsh\plugins` 的这几条断言为准**，它们覆盖的正是最容易写错的两个语义。

### 4.4 已安装副本与 profile

profile 的 `C:\Users\20475\.dsh\profiles\desktop\package.json` 里，`dsh.profile.bundles` 末尾有 `"dsh-skill-picker"`，但 `dependencies` 里**没有**这个包。当前能启动只是因为 `node_modules` 里手放着一份旧目录。这是不一致状态：任何一次 pnpm 安装或 `dsh plugin` 操作都可能把它清掉。

同一个文件里有一条本地插件安装的先例：`"dsh-video-tool": "link:C:/Users/20475/.dsh/plugins/dsh-video-tool"`。本机就是用这种链接方式挂本地插件的。但**先走受支持的安装通道**（第 12 节），别一上来手改依赖。

---

## 5. 已确认的集成断点

按严重程度排。每条都给了证据位置。

### B1 客户端根本不会被加载

`package.json` 只声明了 `main` 和 `dsh.bundle.patch`，没有声明客户端插件；`exports` 里没有 `./client`；`files` 也没有包含客户端文件。Host 侧也没有任何静态资源路由。结果就是浏览器永远取不到 `client.js`。

要做的：按第 6 节的机制补充 `dsh.client` 与 `exports["./client"]`，把客户端文件加进 `files`。

### B2 打包清单漏掉关键模块

`package.json` 的 `files` 只有 `index.mjs`、`wrap.mjs`、`shape.mjs`、`cordis.patch.yml`、`README.md`。而 `index.mjs` 实际 import 了 `./store.mjs` 和 `./route.mjs`。按当前清单打包出来的产物一加载就 `ERR_MODULE_NOT_FOUND`。

要做的：`files` 补齐 `store.mjs`、`route.mjs`、`client.js`（以及你最终决定要发的其他文件），并且真的按 `files` 打一次包，从包内解出全部入口逐个 import 验证。

### B3 测试用的是旧接口

`test.mjs:51-54` 还在传 `read: () => ({...live})`，但 `wrap.mjs:41` 现在调用 `options.resolve({ sessionId, cwd })`。`options.resolve` 是 `undefined`，调用抛错，被 `wrap.mjs` 的 fail-open 分支接住，于是目录没被裁剪。第 57 行断言「首次调用应当裁剪」就会失败。

这个失败不是小问题：fail-open 会把「包装器完全没生效」伪装成「正常运行」。改测试的时候要覆盖新契约，并单独验证 fail-open 只在异常时发生。不要为了让断言变绿而放宽条件。

### B4 会话 cwd 可能永远是空

`wrap.mjs:40` 只从 `input?.cwd` 取工作目录，没有 `header.cwd` 兜底。如果真实调用点把 cwd 放在 `input.scope.session.header.cwd` 里，`resolve` 收到的就是 `undefined`，`store.preference(undefined, defaults())` 会一路回落到默认值。

后果很隐蔽：所有目录的所有会话都拿到同一份默认勾选，看起来「能用」，实际上按目录记住的功能完全失效，而且没有任何报错。

要做的：读 `@deepseek-ai/dsh-tool-skill` 和 `@deepseek-ai/dsh-skill` 里 `snapshot` 的真实调用点，确认 cwd 出现在哪一层，然后两边都取。顺便确认 `header.id` 是否就是会话 id，`header.origin === 'subagent'` 是否可靠。

### B5 用户界面的 cwd 只有一个来源

`client.js:179-181` 从 `props.useSessions(state => state?.byId?.[sessionId]?.cwd)` 取 cwd，`client.js:196` 在 `sessionId` 不是字符串时直接 return，`client.js:278` 在没有 `sessionId` 时不渲染面板。

如果新会话在第一条消息发出前还没有 id、或者 slot props 里根本没有 `useSessions`，那么打开的是一片点不动的按钮，或者直接 400。这正是本功能的主场景，必须实测。

要做的：先确认 composer 左侧 slot 实际传入的 props 有哪些字段、草稿态会话有没有 id 和 cwd。没有就接真实的草稿和工作目录来源。**不允许**在 cwd 未知时静默写到全局、进程 cwd 或上一个会话的目录。

### B6 路由的准入与注册未核

`index.mjs:167` 用 `browser.connection.admit(request)` 判权，并假设返回值里有 `rejection` 字段；`index.mjs:204-208` 用 `browser.effect(() => browser.webServer.register({ kind: 'exact', path, handler }))` 注册。这两处都是照注释写的，没有对实机验证。

要做的：读已安装版本里 `connection.admit` 的返回契约（成功返回什么，失败返回 401 还是 403，有没有第二种形态），以及 `webServer.register` 是否支持 `kind: 'exact'`、是否按 pathname 匹配（我们的 handler 自己解析查询串，所以必须允许带 query）。

### B7 面板里的默认值可能与真实默认值不一致

`index.mjs:158` 在 apply 时就把 `defaults()` 求值一次，传给路由当兜底；而 `resolve` 在每次冻结时重新读 volatile 配置。用户中途改了配置，面板显示的新会话默认值和实际冻结值会不同。这不是崩溃级问题，但会让「我明明选了」变成无法解释的现象。

要做的：把兜底改成函数，路由每次现取。

### B8 30 天 TTL 会静默丢弃用户记录

`store.mjs:84` 的 `maxAgeMs` 默认 30 天，`prune()` 同时清理 `preferences` 和 `freezes`（`store.mjs:99-103`），上限各 200 条。

两个后果：一个目录的偏好 30 天没动过就会悄悄回到默认，用户下次进来看见勾选变了；一个开了一个多月的会话会丢掉冻结记录，下次构建目录时按当时的偏好重新冻结，于是又追加一份替换目录，恰好破坏本节想避免的东西。

要做的：想清楚保留策略。至少把 `freezes` 和 `preferences` 的清理分开，冻结记录不该因为时间被删。如果决定保留 TTL，写进 README 和界面说明。

### B9 README 描述的是旧版

`README.md` 里还写着「没有界面」「全局一份选择」「冻结只在内存里」。全部作废。等行为定稿后重写，别提前改。

### B10 bundle 行 id 与包名不一致

`cordis.patch.yml` 用的是 `id: skill-picker`，包名是 `dsh-skill-picker`。`dsh-pet` 的 patch 注释明确写了 id 必须与包名一致，商城上架预检会按它比对。本地自用不一定炸，但既然要收尾，就改成一致。

`cordis.patch.yml` 第 5 行那种写法还有个坑：`id:` 那一行不能写行尾注释，预检用正则抓值，注释会让它抓空。当前文件没有注释，保持这样。

---

## 6. 已确认的框架事实

这些是我从本机已安装插件里读出来的，可以直接用，但用之前最好再核对一次当前 DSH 版本。

`dsh-pet` 的 `cordis.patch.yml` 注释原文写着：因为 package.json 声明了 `dsh.client`，DSH 的模块系统会把这个包同时扫描为浏览器插件，向页面提供 `/plugins/<包名>/client.js`。

`dsh-pet` 和 `dsh-better-sidebar` 的 `package.json` 里都有：

```json
"dsh": {
  "bundle": { "patch": "./cordis.patch.yml" },
  "client": { "platform": "web", "inject": ["@deepseek-ai/dsh-client-connection"] }
}
```

`exports` 里都有：

```json
"./client": { "types": "./lib/types/client/index.d.ts", "default": "./lib/client.js" }
```

客户端 bundle 的外形是 `window.__ModuleLoader__.load({ id, factory })`，`factory(require)` 内部用 `require('react')` 之类取依赖，最后 `return module.exports`，导出的插件对象带 `apply` 和 `inject`。`dsh-better-sidebar` 的 bundle 结尾就是 `exports.apply = apply; exports.inject = inject;`。

所以 `client.js` 用 `window.__ModuleLoader__.load` 包装这件事本身是对的，缺的是清单声明和分发。当前 `client.js` 返回的插件对象是 `{ inject: ['slots'], apply(ctx) {...} }`（第 489-498 行），外形对齐。

`dsh.client.inject` 里写的是**包名**（客户端依赖），不是服务名。服务名进的是插件对象里那个 `inject`。

`client-entry.mjs` 里的 `registerClient(ctx, React, ...)` 是浏览器侧函数，不是 Host API。别从 `index.mjs` 调它。

注意 `dsh-pet` 和 `dsh-better-sidebar` 都没有声明 `dsh.runtime`，而我们的 `package.json` 写了 `"runtime": "host"`。加 `dsh.client` 之后这个字段会不会妨碍客户端扫描，需要按文档确认。

---

## 7. 第一轮怎么做

1. 加载 `dsh-doc`。需要时读 `references/plugin-development.md`、`ui-plugin.md`、`host-plugin.md`、`practices.md`、`verification.md`，以及 `templates/decoration/` 里的 manifest 和注册范例。这些文件在 `D:\dsh\resources\app.asar\dsh\node_modules\@deepseek-ai\dsh-agent-preset\skills\dsh-doc\` 下面。
2. 选定开发副本。建议就是工作区这一份。先把两个位置的 `client.js`、`smoke.mjs` 差异合并：`client.js` 按第 4.2 节判断，`smoke.mjs` 按第 4.3 节取更严格的那版。合并完留一份基线快照或 git commit，后面好回滚。
3. 读实机接口，把第 5 节的 B4、B6、B7，第 8 节的 P1 至 P4，第 9 节的问题一次核完再动手。这些核不实，写出来的东西能跑但不对。
4. 按 Host、客户端、集成三条线并行也可以，但只能有一份工作副本。客户端线拥有 `client-entry.mjs`、`client.js` 和生成方式；Host 线拥有 `index.mjs`、`wrap.mjs`、`store.mjs`、`route.mjs` 和对应测试；集成线管 `package.json`、`cordis.patch.yml`、README、打包和实机核验。上一轮两个子代理都没有交出收尾报告就停了，所以别把「文件存在」当完成证据。
5. 先跑一遍现状测试记录失败，再改。

ASAR 不是普通目录，`ls`、`grep` 这类原生遍历会报 `Not a directory`。用文件读取工具，或者用 Electron 的 Node 模式。别因为遍历失败就断言文件不存在。

---

## 8. Host 侧契约

### 8.1 状态文件

位置是 `path.join(DSH_HOME || path.join(homedir(), '.dsh'), 'skill-picker', 'state.json')`（`index.mjs:50-56`）。格式版本 1，两个记录区：

```json
{
  "version": 1,
  "preferences": { "<cwd>": { "level": "entry", "described": ["..."], "updatedAt": 0 } },
  "freezes": { "<sessionId>": { "level": "entry", "described": ["..."], "cwd": "C:\\...", "frozenAt": 0 } }
}
```

写入是 `写 .tmp 再 rename`（`store.mjs:137-143`），并且用 promise 队列串行化（`store.mjs:145-150`），这两点是对的。

要核的：多个 profile 是否共用同一个文件（会串味），以及 `DSH_HOME` 在本机实际是什么值。

### 8.2 HTTP 契约

| 方法与路径 | 输入 | 输出 |
| --- | --- | --- |
| `GET /dsh-skill-picker/state?cwd=<绝对路径>&sessionId=<可选>` | cwd 必须是绝对路径 | `{ skills:[{name,description}], preference:{level,described}, locked:null\|{level,described} }` |
| `PUT /dsh-skill-picker/state?cwd=...&sessionId=...` | `Content-Type: application/json`，body 为完整 `{ level, described:[...] }` | 落盘后返回同形响应 |

错误码已经实现：缺 cwd 或非绝对路径 400，非 JSON 或结构不对 400，方法不对 405 带 `allow`，超 64 KiB 413，Content-Type 不对 415，路径不对 404。

`skills` 必须是**未裁剪的原始描述**，否则面板里的搜索和描述预览全是空的。

PUT 只改该目录的偏好，不覆写当前会话的 `locked`。

`locked` 只在 `sessionId` 有效且该会话已冻结时非空，GET 不能顺手创建冻结记录。

### 8.3 还要核的点

- P1 `listSkills` 走的是 `registry.list({ cwd })` 或 `registry.list({ cwd, scope: agent })`（`index.mjs:146-156`），要确认 `list` 存在、不经过被包装的 `snapshot`、返回的是原始描述。如果 `list` 内部复用了 `snapshot` 的产物，面板会读到裁剪后的描述。
- P2 `ctx.get('agents')` 按 sessionId 取 agent 的用法（`index.mjs:147-150`）未验证。取不到就退回不带 scope 的调用，别抛错。
- P3 `resolve` 里 `store.freeze` 已经排了一次写，随后又 `await store.flush()`（`index.mjs:126-128`），同一个状态写两遍。无害但没必要，顺手理清，别在别处再依赖这个副作用。
- P4 首次 GET 与 `store.load()` 的竞态：`resolve` 里 await 了 `ready`，route handler 没有。冷启动后第一秒就打开面板，可能读到空默认值，或者随后被一次 PUT 覆盖掉旧文件。要确认 route 也等同一个 ready。
- P5 目录 key 必须用同一个规范化函数。UI 读写用 `normalizeCwd`（`route.mjs:34-41`），发布快照时用的是原始 `input.cwd`。两处不一致，Windows 的大小写、尾斜杠、根目录、空格、中文路径就会出现「设了不生效」。统一到一个函数，并且测这些形态。
- P6 卸载时 `restore()` 只在自己仍是当前 wrapper 时才还原（`wrap.mjs:51-53`），这个保护是对的。`ctx.effect?.()` 的用法要按当前 Cordis 版本确认一次。

---

## 9. 客户端契约

slot 是 `conversation.input.left`，挂在 composer 工具行里（`client.js:50`）。主要元素：

- 一个 chip，文案形如 `技能 12/81`。分子是**当前有效选择里真正带描述的技能数**，分母是**当前可列出的技能数**。只统计既有原描述又被选中的项。当前会话已锁定时，chip 显示锁定结果，面板说明「这些改动用于此目录的新会话」。绝不能把新偏好显示成旧会话已生效。
- 面板里三档可选，可搜索。只有 `entry` 档的勾选框可编辑。另外两档要能看出勾选暂时不生效，不能让用户以为勾了就用上了。
- 需要覆盖的状态：加载中、列表为空、搜索无结果、保存中、保存失败可重试、已锁定提示。
- 键盘可达，Esc 关闭，焦点回到 chip。窄窗口不溢出。颜色用 DSH 自己的 token，亮暗主题都对。

交互层面的硬要求：

- 连续快速点击不能串。同一目录连点三次，落盘的是最后一次。
- 切换会话后旧请求晚到，不能覆盖新会话的界面。保存请求必须带上发起时的 cwd，不能读当前状态。
- 保存失败要有可见反馈，并允许重试。不要乐观地把界面改成新值然后假装成功。

`client.js` 是生成物。现在没有任何生成脚本，注释里提到的 `scripts/build-client.mjs` 不存在。你必须提供一个可复现的生成方式，并加一条检查防止 `client-entry.mjs` 与 `client.js` 漂移。别只改其中一份。

---

## 10. 测试

在开发副本目录下用 PowerShell 跑。这个 Node 是可用的：

```powershell
$node = 'C:\Users\20475\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe'
& $node --check index.mjs
& $node --check client-entry.mjs
& $node --check client.js
& $node test.mjs
& $node route-test.mjs
& $node smoke.mjs
& $node measure.mjs
```

已知情况，别误判：

- `test.mjs` 现在**会失败**，原因见 B3。
- `route-test.mjs` 和 `smoke.mjs` 在新版代码上的结果我没验证过。`.dsh\plugins` 里有空的 `smoke.out.txt`，说明上一次跑没有留下输出。
- `measure.mjs` 不依赖 DSH，能单独量目录字符数，`shape.mjs` 已经做过无依赖化处理。
- 裸 Node 在源目录 import `@deepseek-ai/schemastery` 会 `ERR_MODULE_NOT_FOUND`。所以纯逻辑测试不要引入 DSH 依赖；需要 Host 的 smoke 要在能解析 peer 依赖的安装环境里跑，不能用旧安装副本冒充新版通过。
- 所有存储测试用独立临时路径，绝不写用户的真实偏好文件。
- `package.json` 的 `scripts.test` 只跑 `test.mjs`，要改成跑全部。

逐条看退出码，别用最后一条的成功盖掉前面的失败。

---

## 11. 验收矩阵

| 场景 | 必须看到 |
| --- | --- |
| 三档行为 | 同一组输入，名字、顺序、元数据完全不变；只有预期内的描述被清空；`/技能名` 和原生加载仍然可用 |
| 首发前可用 | 一条消息都没发也能搜索、改档、勾选；打开面板、GET、PUT 都不产生锁定；第一条消息的目录反映刚才的选择 |
| 锁定与隔离 | A 目录按 `entry` 构建后改成 `names`：A 的旧会话保持 `entry`，A 的新会话是 `names`，B 目录不受影响；重建 Host 后三者仍然正确 |
| 不重复追加 | 会话锁定后再改勾选，不产生第二份替换目录 |
| 边界 | 子代理拿到空目录；fork 不被误判成子代理；匿名快照原样透传；注册表抛错按原生语义传播；筛选失败时透传原快照；卸载后 wrapper 复原 |
| HTTP | 已授权 GET/PUT 的响应与实际目录一致；缺 cwd、坏 JSON、错方法、超长、未授权、保存失败各有对应错误；冷启动并发读写不损坏记录 |
| 发布包 | 从打包后的文件解析所有入口，路由和 chip 都挂上了 |
| 实机 | 在当前页面走一遍首发前选择、首发后修改、同目录开新会话 |

子代理判定只用 `header.origin === 'subagent'`，不要用「有 parentSession」判断，fork 也可能有父会话。

如果拿不到已连接页面的浏览器控制权，就分开报告：逻辑测试结果、插件安装状态、真实页面未验证。给出最短的人工复测步骤。不要去找登录凭据，不要另开一个 Web 服务顶替现有页面，也不要承诺只刷新页面就能更新 Host。

---

## 12. 安装、升级、回滚

安装走当前 `dsh-doc` 规定的本地 bundle 通道，从开发副本打包后提交完整产物。

不要做的事：直接在 profile 里跑 pnpm、覆盖 ASAR、手改配置绕过批准、把旧安装副本复制回来当新版。

如果工具因为审批关闭而拒绝安装，**不要反复传 `sandbox_permissions` 重试**（本会话已实测会被拒）。保留测试通过的包，告诉用户通过「插件 → 添加插件」选择它的绝对路径。

安装结果里的 `application`、`warnings`、`nextStep` 决定是否真的生效。装完必须再核一遍功能，不能只看工具说成功。

版本号现在是 `0.1.0`，动了行为和清单就升版本，否则无法区分装的是哪一份。

回滚：先备份 `node_modules\dsh-skill-picker` 当前内容和 profile 的对应状态。优先用受支持的插件管理方式禁用或退回旧版。不要清空用户的 `state.json`，也不要拿整份 profile 备份去覆盖，那会连带回滚其他插件。把档位调成 `full` 只能让目录恢复详细度，不等于卸载插件，也撤不掉已经写进会话历史的目录。

---

## 13. 环境坑

- 当前文件策略是 danger-full-access，审批提示关闭。需要更高权限的操作会被直接拒绝，别浪费轮次重试。
- 原生 Node 不在 PATH 上。上面那个 runtime 路径可用。
- ASAR 只能用读取工具或 Electron 的 Node 模式访问。
- 现有页面地址 `http://127.0.0.1:60680`。不要另起服务。
- 客户端改动只有在对应的 `pnpm run dev:web` 监听同时运行时才会热更新。没有那个监听，就按普通构建流程重建产物并让用户刷新页面。
- 工作区里还有其他项目（`qq-chat-exporter`、`qdu-vllm-work` 等）各自的 `AGENTS.md`，一个字都别动。
- 目标文件是本目录的 `dsh-skill-picker\AGENTS.md`，不要覆盖它之外的任何项目说明。

---

## 14. 交付时必须在回复里写清

- 最终包在哪个绝对路径，装的是哪个版本。
- 从界面哪个位置打开。
- 勾选对哪一次会话生效，锁定之后该怎么做才能用上新的选择。
- 跑了哪些命令，哪些通过，哪些没通过。
- 真实页面验证到了哪一步，哪些只是逻辑测试通过。
- 怎么回滚。

只有界面可达、首发前能配置、目录隔离有证据，才能说这个功能做完了。缺任何一项，就按实际状态说明。
