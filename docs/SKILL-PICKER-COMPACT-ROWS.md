# dsh-skill-picker 紧凑行、冷热分组与中文化改版建议

基线：`0.4.0`，仓库 `<仓库根目录>`。面板入口为聊天输入框左侧的「技能」按钮。目前用户报告扫描到 88 项，单项高度约 150px。建议优先改为 38px 的紧凑行，点击后再展开说明；统计接入独立安排，不阻塞界面改版。

## 1. 实施范围

- 维持 0.4.0 已有的中文词库、扩展/底层组、搜索开关和固定头尾布局。保留三档语义、原始技能名、目录计数、保存队列和冻结规则。
- 建议将使用频率作为可选展示信号。对新用户而言，30 天未调用的技能可能只是尚未发现，首版宜用频率排序而非自动隐藏。冷门折叠可作为后续可选策略。
- 列表分组、搜索、展开和使用频率均不应改变模型实际获得的目录。不要修改 [src/shape.mjs](<../src/shape.mjs>)、[src/store.mjs](<../src/store.mjs>) 或默认勾选；不自行扫描会话日志、记录使用事件或新增统计数据库。

## 2. 数据适配层

### 2.1 可选统计提供方

`@dsh-cc/skill-usage` 是候选提供方。本次 Host Config 查询没有发现该包的条目，Service 查询也未确认可用的统计契约；包是否存在、真实接口和数据格式仍待核实。不能直接假定其 Service 名、文件路径或 REST 路由。

建议新增 `usage-adapter.mjs`，在 Host 侧通过经过核实的公开只读接口或版本化导出消费统计。不要将该社区包设为强制依赖。下面是本插件拟定的内部类型，不是第三方公开 API。

```ts
type Usage30d = {
  version: 1
  source: string
  scope: { kind: 'directory'; key: string } | { kind: 'profile' }
  windowDays: 30
  coverageDays: number
  generatedAt: string
  counts: Readonly<Record<string, number>>
}

type ReadUsage = (input: {
  cwd: string
  signal: AbortSignal
}) => Promise<Usage30d | null>

function callsFor(snapshot: Usage30d | null, rawName: string): number | null {
  if (!snapshot || !Object.hasOwn(snapshot.counts, rawName)) return null
  const count = snapshot.counts[rawName]
  return Number.isSafeInteger(count) && count >= 0 ? count : null
}
```

适配器需要校验来源、版本、统计口径、窗口、覆盖期、生成时间和作用域。`null` 表示未知；只有上游能明确证明零次调用，才写 `0`。例如新安装技能、上游缺项、覆盖不足、数据过期或目录不符，都不应判定为冷门。Profile 数据可用于明确标注的 Profile 排序，不能冒充目录历史。

```js
// 仅针对已经过上游适配、授权和结构校验的内部数据做校验。
export function usableUsage(snapshot, canonicalKey, now = Date.now()) {
  if (!snapshot || snapshot.version !== 1 || snapshot.windowDays !== 30 ||
      snapshot.coverageDays !== 30 || typeof snapshot.source !== 'string') return null
  const time = Date.parse(snapshot.generatedAt)
  if (!Number.isFinite(time) || time > now || now - time > 86400000) return null
  if (snapshot.scope?.kind !== 'profile' &&
      !(snapshot.scope?.kind === 'directory' && snapshot.scope.key === canonicalKey)) return null
  if (!snapshot.counts || typeof snapshot.counts !== 'object' || Array.isArray(snapshot.counts)) return null
  return snapshot
}
```

上面采用 24 小时新鲜度作为可调整的产品初值，并非上游保证。调用失败就回退静态分组。确认服务后，建议另设受现有授权机制约束的只读展示端点，避免统计失败拖慢 GET/PUT 偏好接口；浏览器端只接收可见技能的计数，不接收原始历史。按目录隔离、取消旧请求并丢弃切换会话后的旧响应。打开面板时使用一份稳定的统计快照，异步更新留给下次打开，避免行突然换位。不要写入用户偏好文件。

### 2.2 分类规则

0.4.0 的 [findSkillGroups](<../src/client-entry.mjs#L341-L363>) 已实现词库精确分组和前缀兜底，`SYSTEM_PREFIXES` 默认空。继续采用这个顺序。`dsh-doc` 是面向用户的功能，ACL 诊断没有 `dsh-` 前缀，简单按命名空间折叠会误分类。

建议首版只对扩展组内部按已确认的频率排序。后续如果引入冷门过滤，显式归为扩展的项、默认入口和已勾选的扩展项应受保护；仅在有可靠完整数据的情况下将其余零调用项归入冷门组。原本显式归为底层的项仍按静态设置归类，不因勾选改变分类。分类结果仅用于 UI。

```js
// baseGroup 由现有精确规则和审核过的前缀规则产生。
export function displayGroup({ baseGroup, explicitGroup, count, selected, defaultEntry, hideCold }) {
  if (baseGroup === 'system') return 'system'
  if (!hideCold || explicitGroup === 'extension' || selected || defaultEntry) return 'extension'
  return count === 0 ? 'cold' : 'extension'
}
```

可以在开启冷门策略后把底层和冷门合并到同一折叠区，但标题、开关提示应区别两类数量，例如「显示底层优化与低频技能」。原有隐藏命中提示继续保留，搜索先匹配全部技能，再决定展示哪些分组；只有隐藏组命中时应提示开启开关。未知项保持可见，不因为缺统计而归冷。

## 3. 中文词库

继续沿用根目录 [data/skills-zh.json](<../data/skills-zh.json>) 的精确名称索引，新增可选 `descriptionZh` 保存忠实的完整中文译文。中文摘要与完整译文分开维护，不把短摘要冒充完整描述。

```json
{
  "office": {
    "titleZh": "办公文档处理",
    "summaryZh": "创建或编辑办公文档。",
    "aliases": ["Word", "Excel", "表格", "幻灯片"],
    "group": "extension"
  }
}
```

收起行显示 `中文短名 (原名)`，缺中文标题则显示原名；展开后始终显示完整原名，支持鼠标、键盘和触屏查看。详情优先使用完整中文译文；缺译文时展示已标注的中文摘要和原描述；全缺则显示「暂无技能说明」。译文可选，不需要在线翻译，也不影响给模型的原始描述。维护时核对原描述是否变化，避免词库陈旧。

接入 `descriptionZh` 时修改 [scripts/build-client.mjs](<../scripts/build-client.mjs>) 的构建校验，将 `text('descriptionZh')` 纳入检查；在 [findSkillGroups](<../src/client-entry.mjs#L341-L363>) 的 `fields` 中加入 `meta?.descriptionZh`，返回的 `row` 也加入同一字段。原始名称仍是 React key、统计关联键、保存和调用标识。别名只参与搜索。

## 4. 紧凑型 Item 组件

现有 [renderRow](<../src/client-entry.mjs#L681-L713>) 将整行包在 checkbox label 内，点击文字会勾选。改成并列控制区：左侧 label 只勾选，其余区域为原生 disclosure button。不要给整行父节点绑定第二个展开事件。复选框显式阻止 click 冒泡，不调用 `preventDefault()`，保留原生键盘和标签点击行为。

组件定义放在 `createChip(React, runtime)` 内、`return function SkillPickerChip` 之前，确保类型在父面板渲染之间稳定。展开状态放在单行，由原始技能名决定组件身份。搜索筛掉某行并卸载时，或关闭面板后，下次出现默认收起；保存和切档只要行未卸载，就保留打开状态。无需维护全局展开数组或引入虚拟列表库。

```js
const SkillItem = React.memo(function SkillItem({
  name, titleZh, summaryZh, descriptionZh, description,
  editable, checked, describedHere, onToggle,
}) {
  const [expanded, setExpanded] = React.useState(false)
  const detailsId = React.useId()
  const displayName = titleZh ? `${titleZh} (${name})` : name
  const stop = event => event.stopPropagation()

  return h('li', { className: 'sp-item' },
    h('div', { className: 'sp-item-bar' },
      editable && h('label', { className: 'sp-item-select', onClick: stop },
        h('input', {
          type: 'checkbox', className: 'sp-check', checked,
          'aria-label': `为 ${displayName} 保留描述`,
          onChange: event => {
            event.stopPropagation()
            onToggle(name, event.currentTarget.checked)
          },
        }),
      ),
      h('button', {
        type: 'button', className: 'sp-item-toggle',
        'aria-label': `${displayName}，${describedHere ? TEXT.described : TEXT.noDescription}，技能详情`,
        'aria-expanded': expanded, 'aria-controls': detailsId,
        onClick: () => setExpanded(value => !value),
      },
        h('span', { className: 'sp-item-name', title: displayName },
          titleZh || name,
          titleZh && h('span', { className: 'sp-item-original' }, ` (${name})`),
        ),
        h('span', { className: 'sp-item-pill', 'data-described': describedHere },
          describedHere ? TEXT.described : TEXT.noDescription,
        ),
        h('span', { className: 'sp-item-chevron', 'aria-hidden': true }),
      ),
    ),
    h('div', {
      id: detailsId, className: 'sp-item-fold', 'data-open': expanded,
      'aria-hidden': !expanded,
      ref: node => { if (node) node.inert = !expanded },
    },
      h('div', { className: 'sp-item-clip' },
        h('div', { className: 'sp-item-details' },
          h('div', null, '原名：', h('code', null, name)),
          descriptionZh
            ? h('p', { lang: 'zh-CN' }, descriptionZh)
            : h(React.Fragment, null,
                summaryZh && h('p', { lang: 'zh-CN' }, `中文摘要：${summaryZh}`),
                description && description !== summaryZh && h('p', null, description),
                !summaryZh && !description && h('p', null, '暂无技能说明。'),
              ),
        ),
      ),
    ),
  )
})
```

在 `SkillPickerChip` 的 Hook 区增加以下回调，必须放在提前 return 之前，且在 `save` 定义之后。替换原 `renderRow`，继续使用现有 `renderRows` 和两个分组容器。

```js
const onToggleSkill = React.useCallback((name, checked) => {
  const current = preferenceRef.current
  if (current.level !== 'entry') return
  save({ level: current.level, described: setDescribed(current.described, name, checked) })
}, [save])

// 放在原 renderRow 定义处。
function renderRow({ skill, titleZh, summaryZh, descriptionZh }) {
  const checked = selected.has(skill.name)
  return h(SkillItem, {
    key: skill.name, name: skill.name, titleZh, summaryZh, descriptionZh,
    description: skill.description, checked, editable: canEdit && isEntry,
    describedHere: skill.description !== '' &&
      (preference.level === 'full' || (isEntry && checked)),
    onToggle: onToggleSkill,
  })
}
```

`memo` 用于父面板重渲染时跳过 props 不变的行，单行展开由自己的 state 完成。现有 [save](<../src/client-entry.mjs#L536-L546>) 依赖整个 `state`，导致保存后回调引用可能变化；若实际测得开销明显，可将判空依赖收窄到 `hasLoadedState = state !== null`，同时保留会话、目录、`drain` 依赖。不要写忽略函数变化的自定义 memo 比较器。对 88 项的规模，先实测即可。

## 5. DSH 主题 CSS

追加到 [src/client-entry.mjs](<../src/client-entry.mjs>) 的 `PANEL_CSS`。下列 `--sp-*` 均复用 0.4.0 定义的 DSH 主题别名。标题和页脚仍固定，普通面板只滚 `.sp-list`。短面板继续使用现有紧凑模式的 `.sp-body` 滚动兜底，避免嵌套滚动条。档位 radio 保持等宽 Flex；这里的 Grid 仅用于单行详情的高度过渡。

```css
.dsh-sp .sp-item + .sp-item { border-block-start: 1px solid var(--sp-line); }
.dsh-sp .sp-item-bar { display: flex; align-items: stretch; min-width: 0; }
.dsh-sp .sp-item-bar:hover { background: var(--sp-raised); }
.dsh-sp .sp-item-select {
  display: flex;
  flex: 0 0 34px;
  align-items: center;
  justify-content: center;
  min-height: 38px;
  cursor: pointer;
}
.dsh-sp .sp-item-select .sp-check { margin: 0; }
.dsh-sp .sp-item-select:focus-within {
  outline: 2px solid var(--sp-brand);
  outline-offset: -2px;
  border-radius: 6px;
}
.dsh-sp .sp-item-toggle {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  gap: 7px;
  min-width: 0;
  min-height: 38px;
  padding: 4px 9px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--sp-text);
  text-align: start;
  cursor: pointer;
}
.dsh-sp .sp-item-toggle:focus-visible {
  outline: 2px solid var(--sp-brand);
  outline-offset: -2px;
}
.dsh-sp .sp-item-name {
  flex: 1 1 0;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dsh-sp .sp-item-original { color: var(--sp-muted); font-size: 11px; }
.dsh-sp .sp-item-pill {
  flex: none;
  padding: 2px 6px;
  border-radius: 999px;
  background: var(--sp-raised);
  color: var(--sp-muted);
  font-size: 11px;
  white-space: nowrap;
}
.dsh-sp .sp-item-pill[data-described='true'] {
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 12%, var(--sp-layer));
  color: var(--sp-text);
}
.dsh-sp .sp-item-chevron {
  box-sizing: border-box;
  flex: 0 0 7px;
  height: 7px;
  margin-inline: 2px;
  border: solid var(--sp-muted);
  border-width: 0 1.5px 1.5px 0;
  transform: rotate(45deg);
  transition: transform 160ms ease;
}
.dsh-sp .sp-item-toggle[aria-expanded='true'] .sp-item-chevron { transform: rotate(225deg); }
.dsh-sp .sp-item-fold {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 180ms ease;
}
.dsh-sp .sp-item-fold[data-open='true'] { grid-template-rows: 1fr; }
.dsh-sp .sp-item-clip { min-height: 0; min-width: 0; overflow: hidden; }
.dsh-sp .sp-item-details {
  padding: 4px 10px 12px 12px;
  color: var(--sp-muted);
  font-size: 12px;
  line-height: 1.65;
  overflow-wrap: anywhere;
}
.dsh-sp .sp-item-details p { margin: 4px 0 0; white-space: pre-wrap; }
.dsh-sp .sp-list {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior-y: contain;
  scrollbar-width: thin;
  scrollbar-color: var(--sp-line-strong) transparent;
}
.dsh-sp[data-compact='true'] .sp-body {
  overflow-y: auto;
  overscroll-behavior-y: contain;
  scrollbar-width: thin;
  scrollbar-color: var(--sp-line-strong) transparent;
}
.dsh-sp[data-compact='true'] .sp-list { flex: none; overflow: visible; }
@media (prefers-reduced-motion: reduce) {
  .dsh-sp .sp-item-fold, .dsh-sp .sp-item-chevron { transition: none; }
}
@media (pointer: coarse) {
  .dsh-sp .sp-item-select, .dsh-sp .sp-item-toggle { min-height: 44px; }
  .dsh-sp .sp-item-select { flex-basis: 44px; }
}
```

收起时行高使用 `min-height`，不要强制裁剪放大后的文字。正常字体下预计行高约 38px，加分隔线约 39px，最终高度以真实页面测量为准。长详情不设固定 `max-height`，由动画伸展后的列表统一滚动。

## 6. 无障碍与交互验收

- 复选框与详情按钮先后进入 Tab 序。空格勾选只发偏好 PUT；文字、Tag、箭头的按钮激活只展开详情，不保存。三档都能查看详情，只有「仅入口」可勾选。
- `aria-expanded` 与 `aria-controls` 绑定唯一详情 ID。收起区使用 `aria-hidden` 和 `inert`；目前仅有纯文本。以后有复制按钮或链接时，收起前若焦点位于区内，先移回详情按钮。宿主不支持 `inert` 时，卸载可聚焦内容比强保动画更重要。
- `带描述/无描述` 仍采用模型目录语义，与是否有中文 UI 摘要无关。可在列表上方说明一次。首发之前修改影响本会话；锁定之后只影响该工作目录的新会话，旧 chip 显示锁定状态。
- 240px 窄窗下可截断标题，Pill 和箭头保持可见；展开后完整原名能复制。亮暗主题均不使用硬编码颜色。测试搜索隐藏组、统计未安装、过期、缺项、零调用、新技能和目录切换。
- 实测普通与极短锚点，检查行高、点击热区和单滚动面。若仍只能看到少量行，压缩列表上方的提示与筛选区，不把热区再缩小。保留 Esc 关闭并回焦，以及已有保存失败提示、回滚和重试入口。

## 7. 实施顺序与回退

第一阶段只改 Item、词库展示字段和样式，补客户端逻辑测试。第二阶段在确认上游实际协议后接入可选使用频率排序，第三阶段再根据新用户反馈决定是否增加冷门折叠。避免一次改动同时引入统计依赖和复杂过滤。

接入代码后应调整版本号和 README，运行以下构建及测试命令。当前环境若没有 PATH 内的 Node，使用 DSH runtime 的 `node.exe`。

```powershell
node scripts/build-client.mjs
node scripts/build-client.mjs --check
node tests/client-test.mjs
node tests/route-test.mjs
node tests/test.mjs
```

生成物 `client.js` 不手改。只回退界面时撤回客户端、词库和构建脚本改动，重新生成产物后刷新已有 DSH 页面；不修改用户偏好或冻结记录。统计适配可独立停用并退回静态分类。

本方案只核对了 0.4.0 源码、实时 Slot 注册和 Host 检查；未修改插件源码或配置，未运行构建和测试。真实页面的行高、动画、键盘与保存反馈，以及第三方统计接入均未验证。
