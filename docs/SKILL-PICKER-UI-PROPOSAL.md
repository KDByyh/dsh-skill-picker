# dsh-skill-picker 面板改版建议

适用基线：插件 `0.2.1`，仓库 `<仓库根目录>`。从聊天输入框左侧工具栏的「技能」按钮打开。改动集中在 [src/client-entry.mjs](<../src/client-entry.mjs>)，沿用现有 Slot、Portal、状态接口和保存队列。

三档都保留全部技能名。勾选只在「仅入口」档生效，切档不清空已勾选项。首次生成目录前，修改对当前会话生效；锁定后，修改只影响同一目录的新会话。保留锁定提示，并把它放在档位上方。

## CSS

将样式放入 `src/client-entry.mjs` 的模块级 `PANEL_CSS` 模板字符串，用 `h('style', null, PANEL_CSS)` 随面板挂载。现有构建脚本不转译 JSX 或处理 CSS import。常规高度只滚动列表，短面板改由中段滚动，两种情况下标题和页脚都保持固定。

```css
.dsh-sp {
  --sp-layer: var(--dsw-alias-bg-layer-1);
  --sp-raised: var(--dsw-alias-bg-layer-2);
  --sp-line: var(--dsw-alias-border-l1);
  --sp-line-strong: var(--dsw-alias-border-l2);
  --sp-text: var(--dsw-alias-label-primary);
  --sp-muted: var(--dsw-alias-label-secondary);
  --sp-brand: var(--dsw-alias-brand-primary);
  position: fixed;
  z-index: 80;
  box-sizing: border-box;
  min-width: 240px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  overflow: hidden;
  background: var(--dsw-alias-bg-overlay);
  color: var(--sp-text);
  border: 1px solid var(--sp-line);
  border-radius: 16px;
  box-shadow: 0 8px 26px color-mix(in srgb, var(--dsw-alias-bg-base) 30%, transparent);
  font-size: 13px;
  line-height: 1.45;
}
.dsh-sp :where(h2, p, ul) { margin: 0; }
.dsh-sp :where(button, input) { font: inherit; }
.dsh-sp .sp-head, .dsh-sp .sp-foot, .dsh-sp .sp-controls { flex: none; }
.dsh-sp .sp-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; }
.dsh-sp h2 { font-size: 17px; font-weight: 650; }
.dsh-sp .sp-hint { color: var(--sp-muted); font-size: 12px; }
.dsh-sp .sp-body { display: flex; flex-direction: column; flex: 1 1 auto; gap: 10px; min-height: 0; }
.dsh-sp .sp-controls { display: flex; flex-direction: column; gap: 8px; }
.dsh-sp .sp-alert {
  --sp-state: var(--dsw-alias-state-idle-primary);
  padding: 7px 9px;
  border-inline-start: 2px solid var(--sp-state);
  border-radius: 8px;
  background: var(--sp-layer);
  background: color-mix(in srgb, var(--sp-state) 10%, transparent);
  font-size: 12px;
}
.dsh-sp .sp-alert[data-tone='warn'] { --sp-state: var(--dsw-alias-state-warn-primary); }
.dsh-sp .sp-segments { display: flex; gap: 4px; padding: 3px; border: 1px solid var(--sp-line); border-radius: 10px; background: var(--sp-layer); }
.dsh-sp .sp-segment { position: relative; flex: 1 1 0; min-width: 0; }
.dsh-sp .sp-segment input { position: absolute; width: 1px; height: 1px; margin: 0; clip-path: inset(50%); }
.dsh-sp .sp-segment span { display: block; padding: 7px 2px; border-radius: 7px; text-align: center; white-space: nowrap; color: var(--sp-muted); cursor: pointer; }
.dsh-sp .sp-segment input:checked + span { background: var(--sp-raised); box-shadow: inset 0 0 0 1px var(--sp-line-strong); color: var(--sp-text); font-weight: 600; }
.dsh-sp .sp-segment input:disabled + span { opacity: .65; cursor: default; }
.dsh-sp .sp-segment input:focus-visible + span,
.dsh-sp :is(.sp-action, .sp-check, .sp-list):focus-visible { outline: 2px solid var(--sp-brand); outline-offset: 1px; }
.dsh-sp .sp-search { box-sizing: border-box; width: 100%; min-height: 36px; padding: 7px 11px; border: 1px solid var(--sp-line); border-radius: 9px; background: var(--sp-layer); color: var(--sp-text); }
.dsh-sp .sp-search::placeholder { color: var(--sp-muted); }
.dsh-sp .sp-search:focus { border-color: var(--sp-brand); outline: 2px solid color-mix(in srgb, var(--sp-brand) 25%, transparent); outline-offset: 1px; }
.dsh-sp .sp-list { flex: 1 1 auto; min-height: 0; padding: 4px; list-style: none; background: var(--sp-layer); border: 1px solid var(--sp-line); border-radius: 11px; }
.dsh-sp .sp-list,
.dsh-sp[data-compact='true'] .sp-body { overflow-y: auto; overscroll-behavior-y: contain; scrollbar-width: thin; scrollbar-color: var(--sp-line-strong) transparent; }
.dsh-sp[data-compact='true'] { gap: 8px; padding: 10px; }
.dsh-sp[data-compact='true'] .sp-body { padding: 3px; }
.dsh-sp[data-compact='true'] .sp-list { flex: none; overflow: visible; }
.dsh-sp .sp-row { display: flex; align-items: center; gap: 8px; min-height: 36px; padding: 3px 7px; box-sizing: border-box; border-radius: 7px; }
.dsh-sp label.sp-row { cursor: pointer; }
.dsh-sp .sp-row:is(:hover, :focus-within) { background: var(--sp-raised); }
.dsh-sp .sp-check { flex: none; width: 16px; height: 16px; margin: 0; accent-color: var(--sp-brand); cursor: inherit; }
.dsh-sp .sp-name { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font: 12px ui-monospace, monospace; }
.dsh-sp .sp-pill { flex: none; padding: 2px 7px; border-radius: 999px; background: var(--sp-raised); color: var(--sp-muted); font-size: 11px; white-space: nowrap; }
.dsh-sp .sp-pill[data-described='true'] { background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 12%, transparent); color: var(--sp-text); }
.dsh-sp .sp-empty { padding: 10px; }
.dsh-sp .sp-action { flex: none; min-height: 28px; padding-inline: 8px; border: 0; border-radius: 6px; background: transparent; color: var(--sp-text); cursor: pointer; }
.dsh-sp .sp-action:hover { background: var(--sp-raised); }
.dsh-sp .sp-foot { padding-top: 8px; border-top: 1px solid var(--sp-line); font-size: 12px; }
.dsh-sp .sp-feedback { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.dsh-sp .sp-error { color: var(--dsw-alias-state-error-primary); }
.dsh-sp .sp-stats { text-align: end; color: var(--sp-muted); font-variant-numeric: tabular-nums; }
```

## React 接线

下段替换 `createChip` 中的 `const panel = …`，其后的 Portal 调用保持原样。档位使用三个等宽 Flex 项，说明放在下一行，避免 `grid-template-columns: 16px auto` 让说明文字竖排。底层同名 radio 保留方向键和读屏语义。Checkbox 用 `accent-color` 取得主题品牌色，仍保留原生键盘交互与高对比模式支持。

```js
const maxHeight = anchor?.maxHeight ?? 600
const width = anchor?.width ?? 400
const isEntry = preference.level === 'entry'
const selected = new Set(preference.described)
const chars = loaded ? estimateChars(skills, preference.level, preference.described) : null
const listMessage = !loaded
  ? (!hasCwd ? TEXT.cwdMissing : error != null ? TEXT.loadFailed : TEXT.loading)
  : skills.length === 0 ? TEXT.listEmpty
  : visible.length === 0 ? TEXT.empty : null

const panel = h('div', {
  ref: panelRef, role: 'dialog', 'aria-label': TEXT.title,
  className: 'dsh-sp', 'data-compact': maxHeight < (width < 300 ? 480 : 440),
  style: {
    left: anchor?.left ?? 8,
    ...(anchor?.top != null ? { top: anchor.top } : { bottom: anchor?.bottom ?? 60 }),
    width, maxWidth: 'calc(100vw - 16px)', maxHeight,
  },
},
  h('style', null, PANEL_CSS),
  h('header', { className: 'sp-head' },
    h('div', null, h('h2', null, TEXT.title), h('p', { className: 'sp-hint' }, TEXT.subtitle)),
    h('button', {
      type: 'button', className: 'sp-action', 'aria-label': TEXT.close,
      autoFocus: true, onClick: () => setOpen(false),
    }, '×'),
  ),
  h('div', { className: 'sp-body' },
    h('div', { className: 'sp-controls' },
      h('p', { className: 'sp-alert' }, TEXT.noDisable),
      locked
        ? h('div', { className: 'sp-alert', 'data-tone': 'warn' },
            h('strong', null, `${TEXT.locked}（${TEXT.levels[locked.level].label}）`),
            h('p', null, '修改仅影响此目录的新会话。'))
        : canEdit && h('p', { className: 'sp-hint' }, '首次生成目录前，修改对本会话生效。'),
      h('div', { className: 'sp-segments', role: 'radiogroup', 'aria-label': '技能描述档位' },
        LEVELS.map(level => h('label', { key: level, className: 'sp-segment' },
          h('input', {
            type: 'radio', name: `skill-picker-level-${sessionId}`,
            checked: preference.level === level, disabled: !canEdit,
            onChange: () => save({ level, described: preferenceRef.current.described }),
          }),
          h('span', null, TEXT.levels[level].label),
        )),
      ),
      h('p', { className: 'sp-hint' }, TEXT.levels[preference.level].hint,
        !isEntry && '。切回「仅入口」可继续使用原有勾选。'),
      h('input', {
        type: 'search', className: 'sp-search', value: query,
        placeholder: TEXT.search, 'aria-label': TEXT.search, disabled: !canEdit,
        onChange: event => setQuery(event.target.value),
      }),
    ),
    h('ul', { className: 'sp-list', role: 'list', 'aria-label': '技能列表', tabIndex: loaded && !isEntry ? 0 : undefined },
      listMessage != null
        ? h('li', { className: 'sp-empty sp-hint' }, listMessage)
        : visible.map(skill => {
            const checked = selected.has(skill.name)
            const describedHere = skill.description !== '' &&
              (preference.level === 'full' || (isEntry && checked))
            const editable = canEdit && isEntry
            return h('li', { key: skill.name },
              h(editable ? 'label' : 'div', { className: 'sp-row' },
                editable && h('input', {
                  type: 'checkbox', className: 'sp-check', checked, 'aria-label': skill.name,
                  onChange: event => {
                    const current = preferenceRef.current
                    save({
                      level: current.level,
                      described: setDescribed(current.described, skill.name, event.target.checked),
                    })
                  },
                }),
                h('span', { className: 'sp-name', title: skill.name }, skill.name),
                h('span', { className: 'sp-pill', 'data-described': describedHere },
                  describedHere ? TEXT.described : TEXT.noDescription),
              ),
            )
          }),
    ),
  ),
  h('footer', { className: 'sp-foot' },
    error != null && h('div', { className: 'sp-feedback' },
      h('span', { role: 'alert', className: 'sp-error', title: error },
        errorKind === 'save' ? '保存未确认，已显示上次确认的设置。' : TEXT.loadFailed),
      h('button', { type: 'button', className: 'sp-action', onClick: retry }, TEXT.retry),
    ),
    h('div', { role: 'status', className: 'sp-hint' }, busy ? TEXT.saving : ''),
    chars != null && h('div', { className: 'sp-stats' },
      `${chars} ${TEXT.chars} ≈ ${estimateTokens(chars)} ${TEXT.tokens}`),
  ),
)
```

Pill 表示正在编辑的档位是否保留该技能的描述。技能没有原始描述时，即使勾选也显示「无描述」。统计在数据加载后显示，估算对象是技能目录，不是整轮请求或计费数据。

## 接入检查

- 将 `panelAnchor()` 的宽高上限从 `360 / 560` 改成 `400 / 600`，保留左右夹紧与上下翻转。用 `Math.min(600, Math.max(0, below ? spaceBelow : spaceAbove))` 限制可用高度，避免原有 `120px` 下限把面板推到视口外。根据实际换行调整紧凑阈值。视口无法容纳 `240px` 面板时，硬最小宽度和完全不溢出无法同时满足。
- 保留原有 Escape 关闭及 `buttonRef` 回焦逻辑。打开时聚焦可用的关闭按钮，避免加载期间搜索框禁用导致焦点留在面板外。若细化回焦，点击外部关闭时应保留刚点到的焦点。
- 保留 `save`、`retry` 与失败回滚。要让失败后关掉再打开仍有重试入口，在 `openPopover` 的两条静默加载分支都增加 `failedRef.current === null` 检查。静默 GET 覆盖后续编辑是独立的并发风险，可用编辑代次检查处理。
- 删掉不再使用的面板内联样式。若同次清理触发按钮样式，也应删除共用变量里的字面颜色回退。不要手改生成物 [client.js](<../client.js>)。

应用改动后，在仓库运行以下命令；若 `node` 不在 PATH，用 DSH runtime 的 `node.exe` 代替。

```powershell
node scripts/build-client.mjs
node scripts/build-client.mjs --check
node tests/client-test.mjs
```

## 页面验收和回退

- 检查亮暗主题、约 `400 × 600px` 和 `240px` 宽的面板，以及短锚定空间。确认档位横排、长名字不挤走 Pill、列表能滚到底且不会出现双滚动条。
- 检查 Tab、方向键切档、空格勾选和 Esc 回焦。切离再切回「仅入口」，确认原勾选仍在。
- 首发前修改一次，再在锁定会话中修改一次，核对生效范围和按钮计数。模拟保存失败，检查固定页脚的提示、回滚与重试。
- 若只回退界面，撤回客户端源码改动，重新生成 [client.js](<../client.js>) 后刷新页面。无需修改用户偏好或冻结记录。

已核对运行时主题变量及 `conversation.input.left` 中的 `skill-picker` 注册。改版尚未应用或构建，真实页面的样式、键盘交互和保存反馈均未验证。
