# 词库来源审计（A0）

日期：2026-12-09
基线：0.5.1，`skills-zh.json` 28 条
依据：[IMPROVEMENT-METHOD.md](IMPROVEMENT-METHOD.md) 第二阶段；方向见 [ROADMAP.md](ROADMAP.md) 方向 A。

> 后续（2026-12-09，A2）：词库已扩到 103 条，本机 92 项技能全部有中文短名与摘要，其中 82 条带完整译文，5 条仍为 `verified`、87 条为 `inferred`、11 条为 `missing`。本文记录的是 A0 时点对当时 28 条的审计结论，逐条最新状态以 [skills-zh-sources.json](skills-zh-sources.json) 为准，草稿工作单在 [skills-zh-drafts.json](skills-zh-drafts.json)。

## 口径

- 只读本机文件，不联网。
- 来源顺序：`~/.dsh/skills`（用户技能）→ `~/.dsh/profiles/*/node_modules`（插件技能）→ `D:\dsh\resources\app.asar`（内置技能包内的 `SKILL.md`）。
- 只认 `SKILL.md` frontmatter 的 `description`。没有读 README；本机也没有由插件运行时代码注册、不带 `SKILL.md` 的技能。
- 来源指纹取 `SKILL.md` 全文 SHA-256 的前 16 位，用于后续变更检测。
- 模型目录里的描述会被截到 500 字符，审计用的是全文。

本机盘点：92 项带 `SKILL.md` 的技能，用户 76、插件 10、内置 6。词库覆盖其中 28 项，约 30%。逐条记录在 [skills-zh-sources.json](skills-zh-sources.json)。

## 结论

| 状态 | 条数 | 含义 |
| --- | --- | --- |
| verified | 5 | 与本机来源逐句对应，2026-12-09 已确认 |
| inferred | 12 | 改写：细节有丢失或补充 |
| missing | 11 | 本机没有同名技能文档 |
| stale | 0 | 首次审计，没有可比的旧指纹 |

## 一、已确认的 5 条（verified）

这 5 条是 0.5.0 就有的完整译文，与来源描述逐句对应，维护者已确认。

| 技能 | 分组 | 来源 | 指纹 |
| --- | --- | --- | --- |
| `office` | extension | 内置 `dsh-skill-office/assets/office/SKILL.md` | 62489e93485b8633 |
| `ppt-master` | extension | 用户 `skills/ppt-master/SKILL.md` | fa54144edbe2e24f |
| `dsh-doc` | extension | 内置 `dsh-agent-preset/skills/dsh-doc/SKILL.md` | 85fce40c8072ecf8 |
| `mmz-workflow-orchestrator` | extension | 用户 `skills/mmz-workflow-orchestrator/SKILL.md` | f387f2b6a812a999 |
| `diagnose-windows-sandbox-acl` | system | 内置 `dsh-sandbox-windows-acl/assets/diagnose-windows-sandbox-acl/SKILL.md` | 9c616c78892daeae |

## 二、12 条改写（inferred）

现有 `descriptionZh` 是本机技能的概述，不是原描述的翻译。括号里是丢掉或补上的内容。面板里这些条目先显示原描述，改写文本放在「未核对的中文说明」标题下。

| 技能 | 来源 | 指纹 | 与来源的差异 |
| --- | --- | --- | --- |
| `mma-contest-orchestrator` | 用户 | bf7298e91bf3e7a2 | 丢掉 baseline、replay、AUTO/COLLAB/LOCK、主会话—fork 协作 |
| `mma-story` | 用户 | e490e04912e24e71 | 丢掉作者习惯管理、本地 Dashboard、触发方式 |
| `mma-web-access` | 用户 | 50386ca5fd81cbf3 | 丢掉「所有联网操作必须走它」和触发场景清单 |
| `humanizer` | 用户 | 38fbc617f9209d43 | 丢掉覆盖的 AI 写作腔类型清单 |
| `video-notes` | 用户 | 9a1b29f2778d8002 | 丢掉 yt-dlp 支持范围、清理音视频、只丢链接的用法 |
| `grill-me` | 用户 | 9b1c98881164361c | 丢掉「仅点名触发」这一限制 |
| `mma-skill-audit-cleanup` | 用户 | 0b998c181be205fd | 丢掉归档清理脚本、冷库挂载开关、触发词 |
| `office-docx` | 内置 | 4a057d4b0f3f5c96 | 前半对应原文，后半（标题层级、排版、产出物）自行补充 |
| `office-pptx` | 内置 | 060e1d44b8d5a595 | 自行补充文字、图片、表格、版式 |
| `office-xlsx` | 内置 | 7b5a828e5fb028d3 | 自行补充公式、图表、格式、重算 |
| `mma-story-long-write` | 用户 | 1b2db5ba6fbcef70 | 丢掉「只讨论结构／只写大纲／指定细纲」和触发方式 |
| `mma-story-long-analyze` | 用户 | eda7402ed5a8d3e4 | 丢掉 Stage 1/2 管道、落盘目录、触发方式 |

原文与现文的完整对照在 `skills-zh.json` 和上表所列来源文件中，按指纹可以确认两边都没换过。取原文的命令：

```powershell
Get-Content "$env:USERPROFILE\.dsh\skills\mma-story\SKILL.md" -TotalCount 8
```

## 三、11 条无来源

本机 92 项技能里没有这些名字，用户技能目录、各 profile 的 `node_modules`、内置包内都搜过。它们的中文短名、摘要和说明只能算按名称推测。

`memory-config`、`memory-recall`、`memory-to-skill`、`univer`、`univer-sheet`、`univer-doc`、`univer-slide`、`univer-base`、`univer-board`、`univer-cross-unit-formula`、`univer-embed`。

名字不存在的条目永远不会命中，不影响裁剪和勾选。处理方式（2026-12-09 定）：保留条目，面板只显示原名和「待补充」，不显示按名称猜的中文短名、摘要和说明。

## 四、复核触发与后续

- 来源 `SKILL.md` 指纹变化时，`scripts/audit-skills.mjs` 把该条标成 `stale` 并列出来，等人工复核后再改状态；脚本不会自己把说明改成「已核对」。
- 新装的技能没有词库条目时，面板本来就会回退原名与原描述，不需要额外动作。
- 词库新增条目时，脚本按 `inferred`（有来源）或 `missing`（无来源）记入，`note` 写「尚未逐项复核」。

## 五、可复现命令

```powershell
$node = 'C:\Users\20475\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe'
& $node scripts/audit-skills.mjs            # 刷新 paper/skills-zh-sources.json
& $node scripts/audit-skills.mjs --check     # 只报告漂移，不写文件
```

内置包路径可用环境变量 `DSH_APP_ASAR` 覆盖；找不到时跳过内置技能并在 stderr 说明。脚本只写本仓库的 `paper/skills-zh-sources.json`，不改任何技能包。

## 六、A1 已定的三件事

1. 上面 5 条 `verbatim` 已确认为 `verified`；面板对它们单独显示译文。
2. `inferred` 条目先显示原描述，改写文本放在「未核对的中文说明」标题下；`stale` 用「来源已变化，待复核的中文说明」。
3. 11 条 `missing` 保留，面板只显示原名和「待补充」。

A1 已实现：`skills-zh.json` 只存展示文本，状态和来源来自本文件旁边的记录，构建时合并并校验；构建脚本在缺记录、状态非法，或 `verified`/`inferred`/`stale` 没有来源路径与指纹时报错。面板逻辑在 `client-entry.mjs` 的 `skillDetails()`，测试见 `client-test.mjs`。
