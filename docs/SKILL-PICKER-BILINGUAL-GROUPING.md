# 技能面板：中文展示与底层技能分组

以 `dsh-skill-picker` 0.3.0 为基线。建议在浏览器端增加一份展示词库：用户先看到中文短名、可读的用途和常用扩展，原始技能名仍可识别、搜索和调用。交付范围是方案与接入示例，未修改插件源码、安装状态或 DSH profile。

## 数据层：给面板加展示信息

[客户端状态](<../src/client-entry.mjs#L480-L529>) 已经拿到 `{ name, description }`。用原始 `name` 精确匹配词库，另生成展示行；勾选、React key、保存和计数仍用原数据。词库不参与 [src/shape.mjs](<../src/shape.mjs>) 的描述裁剪，不修改 [src/route.mjs](<../src/route.mjs>)、[src/store.mjs](<../src/store.mjs>)、默认勾选或冻结记录。折叠状态只存在浏览器的 React state，不写入 GET/PUT 所用的目录偏好。

建议新增根目录 `data/skills-zh.json`。`titleZh` 用来扫描列表，`summaryZh` 用一句话讲清能做什么，`aliases` 只用于搜索，不是调用别名。首批覆盖默认勾选项和少量底层技能即可；未知技能回退到原名和原描述。原描述可能已经是中文，第二行始终叫「原名」，不要笼统标作「英文」。

```json
{
  "office": {
    "titleZh": "办公文档处理",
    "summaryZh": "创建或编辑 Word、Excel、PPT，并查看 PDF。",
    "aliases": ["表格", "幻灯片", "文档"],
    "group": "extension"
  },
  "diagnose-windows-sandbox-acl": {
    "titleZh": "Windows 沙箱权限诊断",
    "summaryZh": "排查目录读写失败是否由 Windows 文件权限引起。",
    "aliases": ["ACL", "权限不足", "拒绝访问"],
    "group": "system"
  },
  "dsh-doc": {
    "titleZh": "DSH 使用与插件文档",
    "summaryZh": "查询 DSH 功能、设置和插件开发文档。",
    "group": "extension"
  }
}
```

分类优先级：词库中合法的精确分组优先；其次才用维护者核准的前缀白名单；其余都归扩展功能。首版建议空白名单，只维护精确分组。`dsh-doc` 有 `dsh-` 前缀却面向用户，ACL 诊断又没有这个前缀；把整个命名空间折起来容易漏掉用户想找的技能。误分修正词库即可，无需迁移任何用户数据。

```js
// src/client-entry.mjs：接收构建时注入的 SKILLS_ZH。
const SYSTEM_PREFIXES = []
const searchKey = value => value.normalize('NFKC').toLowerCase().trim()

export function findSkillGroups(skills, query, dictionary, prefixes = SYSTEM_PREFIXES) {
  const needle = searchKey(query)
  const extension = []
  const system = []
  let systemTotal = 0
  for (const skill of skills) {
    const meta = Object.hasOwn(dictionary, skill.name) ? dictionary[skill.name] : {}
    const group = meta.group === 'extension' || meta.group === 'system'
      ? meta.group
      : prefixes.some(prefix => prefix && skill.name.startsWith(prefix)) ? 'system' : 'extension'
    if (group === 'system') systemTotal += 1
    const fields = [skill.name, skill.description, meta.titleZh, meta.summaryZh, ...(meta.aliases ?? [])]
    if (needle && !fields.some(value => typeof value === 'string' && searchKey(value).includes(needle))) continue
    const row = { skill, titleZh: meta.titleZh, summaryZh: meta.summaryZh }
    ;(group === 'system' ? system : extension).push(row)
  }
  return { extension, system, systemTotal, searching: needle !== '' }
}
```

### 词库怎样随客户端打包

[scripts/build-client.mjs](<../scripts/build-client.mjs#L24-L57>) 把入口包装成 classic script，拒绝顶层 `import`。建议在脚本里读取 JSON 并嵌入 factory，再由客户端注册时把词库作为运行参数传入。无需额外 HTTP 路由、运行时 fetch 或 DSH 配置。独立词库是构建输入；包运行时只需要生成后的 [client.js](<../client.js>)。

```js
// scripts/build-client.mjs：在生成 output 前读取词库，构建时校验。
const skillsZh = JSON.parse(await fs.readFile(path.join(root, 'data/skills-zh.json'), 'utf8'))
if (!skillsZh || typeof skillsZh !== 'object' || Array.isArray(skillsZh)) {
  throw new Error('data/skills-zh.json: expected an object keyed by skill name')
}
for (const [name, meta] of Object.entries(skillsZh)) {
  const object = meta && typeof meta === 'object' && !Array.isArray(meta)
  const text = key => !Object.hasOwn(meta, key) || (typeof meta[key] === 'string' && meta[key].trim())
  if (!name.trim() || !object || !text('titleZh') || !text('summaryZh') ||
      (Object.hasOwn(meta, 'group') && !['system', 'extension'].includes(meta.group)) ||
      (Object.hasOwn(meta, 'aliases') && (!Array.isArray(meta.aliases) ||
        !meta.aliases.every(alias => typeof alias === 'string' && alias.trim())))) {
    throw new Error(`data/skills-zh.json: invalid entry for ${name}`)
  }
}
```

在生成模板的 `registerClient(ctx, React, { ... })` 中加上 `skillsZh: JSON.parse(${JSON.stringify(JSON.stringify(skillsZh))}),`。这里的 `${…}` 属于构建模板，生成文件得到普通 `JSON.parse("…")`；以 JSON 数据解析，避免把词库键当作 JS 对象字面量语法。客户端的 `createChip(React, runtime = {})` 里取 `const SKILLS_ZH = runtime.skillsZh ?? {}`，保留 Node 侧无词库时的测试入口。脚本的 `--check` 会一并检测词库造成的产物漂移。

## 交互：一个开关控制一个折叠区

推荐把「显示底层优化技能」放在搜索框下方、列表上方。扩展功能常驻；开关默认关闭，打开时展开同一个列表里的底层分组。Accordion 负责内容的展开动画，Switch 是唯一入口，不再给分组标题加第二个可点按钮。Tabs 会让扩展功能离开视线，也把一次搜索拆成两个视图；仅用列表末尾的 Accordion 则容易在长列表里找不到入口。

搜索匹配中英文、原描述和别名，包含尚未展开的底层组。开关旁显示「底层优化匹配 N 项，开启后查看」；只有底层命中时，提示用户如何打开，不显示笼统的「没有匹配」。搜索不自动改开关。开关只改浏览器显示，不发 PUT，也不会更改技能是否可用、已有勾选、总计或会话锁定。面板重开和换会话时推荐恢复默认折叠。

一行最多显示中文短名、原名、一条摘要。其中双语两行指中文短名和原名；摘要命中词库就用中文，未命中回退原描述。长摘要默认限制两行。不要把中英文长描述都铺开。保留状态 Pill；它仍表示正在编辑的档位是否为模型保留原始描述，和界面上有没有中文摘要无关。

## React 接入示例

沿用现有 `h()` 写法。下面以 [现有面板](<../src/client-entry.mjs#L530-L630>) 为接入点：替换原来的 `filter/visible` 与列表块，把 `systemControl` 放在搜索框之后、`.sp-controls` 内。档位、页脚、Escape 和 Portal 都保持原样。将需要复用的可见文案收进 `TEXT`；如果面板以后支持切换界面语言，再走 Client locale，技能词库仍独立。

```js
// 放到 SkillPickerChip 的 Hook 区，不要写在提前 return 之后。
const [showSystem, setShowSystem] = React.useState(false)
const systemId = React.useId()
// 在 openPopover 入口复位；组件实例跨会话复用时再按 sessionId 复位。
React.useEffect(() => { setShowSystem(false) }, [sessionId])

// 打开面板后，原本计算 visible 的位置。
const groups = findSkillGroups(skills, query, SKILLS_ZH)
const matchCount = groups.extension.length + groups.system.length
// 用 matchCount === 0 取代原 listMessage 中 visible.length === 0。
// 下方渲染片段放在现有 listMessage、canEdit、isEntry 和 selected 定义之后。
const systemHint = groups.searching
  ? `底层优化匹配 ${groups.system.length} 项${!showSystem && groups.system.length ? '，开启后查看' : ''}`
  : `共 ${groups.systemTotal} 项，仅影响列表显示`
const systemControl = loaded && groups.systemTotal > 0 && h('div', { className: 'sp-system-control' },
  h('button', {
    type: 'button', className: 'sp-system-switch', role: 'switch',
    'aria-checked': showSystem, 'aria-controls': systemId,
    'aria-describedby': `${systemId}-hint`,
    onClick: () => setShowSystem(on => !on),
  },
    h('span', null, '显示底层优化技能'),
    h('span', { className: 'sp-switch-track', 'aria-hidden': true }),
  ),
  h('p', { id: `${systemId}-hint`, className: 'sp-hint', role: 'status' }, systemHint),
)

function renderRow({ skill, titleZh, summaryZh }) {
  const checked = selected.has(skill.name)
  const editable = canEdit && isEntry
  const describedHere = skill.description !== '' &&
    (preference.level === 'full' || (isEntry && checked))
  const summary = summaryZh || skill.description
  return h('li', { key: skill.name },
    h(editable ? 'label' : 'div', { className: 'sp-row sp-bilingual' },
      editable && h('input', {
        type: 'checkbox', className: 'sp-check', checked,
        'aria-label': titleZh ? `${titleZh}（${skill.name}）` : skill.name,
        onChange: event => {
          const current = preferenceRef.current
          save({ level: current.level,
            described: setDescribed(current.described, skill.name, event.target.checked) })
        },
      }),
      h('span', { className: 'sp-row-copy' },
        titleZh && h('strong', { className: 'sp-cn', lang: 'zh-CN' }, titleZh),
        h('span', { className: titleZh ? 'sp-name sp-original' : 'sp-name', title: skill.name }, skill.name),
        summary && h('span', { className: 'sp-summary', title: summary }, summary),
      ),
      h('span', { className: 'sp-pill', 'data-described': describedHere },
        describedHere ? TEXT.described : TEXT.noDescription),
    ),
  )
}

const renderRows = rows => h('ul', { className: 'sp-group-rows', role: 'list' }, rows.map(renderRow))
const groupedList = h('div', {
  className: 'sp-list', role: 'region', 'aria-label': '技能列表', tabIndex: 0,
},
  listMessage != null && h('p', { className: 'sp-empty sp-hint' }, listMessage),
  listMessage == null && h('section', null,
    h('h3', { className: 'sp-group-title' }, `扩展功能（${groups.extension.length}）`),
    groups.extension.length ? renderRows(groups.extension)
      : h('p', { className: 'sp-empty sp-hint' }, showSystem
          ? '扩展功能没有匹配项。' : '仅底层优化有匹配项，开启上方开关查看。'),
  ),
  loaded && groups.systemTotal > 0 && h('div', {
    id: systemId, className: 'sp-system-fold', 'data-open': showSystem,
    'aria-hidden': !showSystem,
    ref: node => { if (node) node.inert = !showSystem },
  },
    h('div', { className: 'sp-fold-inner' },
      h('section', null,
        h('h3', { className: 'sp-group-title' }, `底层优化（${groups.system.length}）`),
        groups.system.length ? renderRows(groups.system)
          : h('p', { className: 'sp-empty sp-hint' }, '底层优化没有匹配项。'),
      ),
    ),
  ),
)
```

在 `openPopover` 开头加 `setShowSystem(false)`。示例以按钮为唯一收起入口，点击或键盘关闭时焦点留在按钮；以后若允许从组内触发关闭，应先把焦点移回开关再让内容 `inert`。示例假定宿主支持 `HTMLElement.inert`；目标浏览器不支持时，关闭就卸载组内容，放弃收起动画，避免不可见的复选框仍能被 Tab 聚焦。`aria-hidden` 本身不能阻止键盘聚焦。

## 追加到 `PANEL_CSS` 的样式

复用 0.3.0 的 `--sp-*` 主题别名、`.sp-list` 和紧凑模式。普通高度中 `.sp-list` 继续 `overflow-y: auto`；极短面板沿用 `.sp-body` 接管滚动的兜底。两个分组都不开自己的滚动条。以下 Grid 只用于折叠区的单行高度动画，和档位 radio 无关。

```css
.dsh-sp .sp-system-control { display: flex; flex-direction: column; gap: 3px; }
.dsh-sp .sp-system-switch {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 36px;
  padding: 5px 8px;
  border: 1px solid var(--sp-line);
  border-radius: 8px;
  background: var(--sp-layer);
  color: var(--sp-text);
  text-align: start;
  cursor: pointer;
}
.dsh-sp .sp-system-switch:focus-visible { outline: 2px solid var(--sp-brand); outline-offset: 2px; }
.dsh-sp .sp-switch-track {
  position: relative;
  box-sizing: border-box;
  flex: 0 0 34px;
  height: 20px;
  border: 1px solid var(--sp-line-strong);
  border-radius: 999px;
  background: var(--sp-raised);
}
.dsh-sp .sp-switch-track::after {
  content: '';
  position: absolute;
  inset-block-start: 3px;
  inset-inline-start: 3px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--sp-text);
  transition: inset-inline-start 140ms ease;
}
.dsh-sp .sp-system-switch[aria-checked='true'] .sp-switch-track {
  background: color-mix(in srgb, var(--sp-brand) 32%, var(--sp-layer));
  border-color: var(--sp-brand);
}
.dsh-sp .sp-system-switch[aria-checked='true'] .sp-switch-track::after { inset-inline-start: 17px; }
.dsh-sp .sp-system-fold { display: grid; grid-template-rows: 0fr; transition: grid-template-rows 160ms ease; }
.dsh-sp .sp-system-fold[data-open='true'] { grid-template-rows: 1fr; }
.dsh-sp .sp-fold-inner { min-height: 0; overflow: hidden; }
.dsh-sp .sp-group-title { margin: 0; padding: 7px; color: var(--sp-muted); font-size: 12px; }
.dsh-sp .sp-group-rows { margin: 0; padding: 0; list-style: none; }
.dsh-sp .sp-row.sp-bilingual { align-items: flex-start; padding-block: 7px; }
.dsh-sp .sp-bilingual .sp-check { margin-block-start: 2px; }
.dsh-sp .sp-row-copy { display: flex; flex: 1 1 0; flex-direction: column; min-width: 0; gap: 2px; }
.dsh-sp .sp-row-copy .sp-name { flex: none; white-space: normal; overflow-wrap: anywhere; }
.dsh-sp .sp-cn { overflow-wrap: anywhere; color: var(--sp-text); font-weight: 600; }
.dsh-sp .sp-original, .dsh-sp .sp-summary { color: var(--sp-muted); }
.dsh-sp .sp-summary {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  overflow-wrap: anywhere;
  font-size: 12px;
}
@media (prefers-reduced-motion: reduce) {
  .dsh-sp .sp-system-fold, .dsh-sp .sp-switch-track::after { transition: none; }
}
@media (forced-colors: active) {
  .dsh-sp .sp-switch-track::after { box-sizing: border-box; border: 2px solid currentColor; }
}
```

## 验收与回退

- 分类：用 `dsh-doc` 验证精确分组可以覆盖前缀；未知项应留在扩展功能。首次打开时底层项不可见、不可 Tab；用 `ACL` 或「权限不足」搜索时，即使没展开也应提示命中数量。
- 数据：开关、搜索、词库翻译都不发 PUT；修改实际勾选时请求仍使用原名。三档切换、锁定、生效目录和统计沿用现状。切回「仅入口」后，原有勾选仍在。
- 页面：检查窄窗、浅深色、键盘和减少动态效果设置，确认底层组展开后只有一个滚动区域，标题与页脚固定，Esc 回到「技能」按钮；检查极短锚定空间下开关和列表仍能滚到。
- 构建：接入后执行 `node scripts/build-client.mjs`、`node scripts/build-client.mjs --check` 和 `node tests/client-test.mjs`。加测词库缺项、前缀冲突、中文搜索及只命中折叠组。回退时撤回词库、客户端和构建脚本的改动，再重新生成客户端；用户偏好和冻结记录无需改动。

本次核对了现有客户端接线、构建方式和运行时主题变量。未执行构建或测试命令，新增方案未在真实页面验证。
