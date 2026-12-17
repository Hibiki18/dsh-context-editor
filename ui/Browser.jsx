import React, { useEffect, useRef, useState } from 'react'
import { Btn, Icon, Role, num, date } from './parts.jsx'

const filters = [
  ['all', '全部'], ['conversation', '仅对话'], ['user', '用户'], ['assistant', '助手'], ['tool', '工具'], ['summary', '摘要'],
  ['omitted', '已排除'], ['locked', '系统与环境'], ['changed', '已修改'],
]
const category = r => ['user','assistant','tool','summary'].includes(r.kind) ? r.kind : 'other'

export function Meter({ data }) {
  const amounts = { user: 0, assistant: 0, tool: 0, summary: 0, other: Math.max(0, data.total - data.surface) }
  for (const row of data.rows) amounts[category(row)] += row.tokens
  const total = Math.max(data.total, data.surface, data.windowSize ?? 0, 1)
  const percent = data.windowSize ? Math.round(data.total * 1000 / data.windowSize) / 10 : null
  const keys = { user: '用户', assistant: '助手', tool: '工具', summary: '摘要', other: '系统与其他' }
  return <div className="ce-meter">
    <div className="ce-usage">
      <div><strong>{num(data.total)}</strong>{!!data.windowSize && ' / ' + num(data.windowSize)} tokens</div>
      <span className={percent >= 80 ? 'ce-hot' : ''}>{percent === null ? '预估用量' : '已用 ' + percent + '%'}</span>
    </div>
    <div className="ce-track" title="基于宿主计量的估算值，实际用量取决于模型和请求">
      {Object.keys(keys).map(k => <span key={k} className={'ce-fill ce-color-' + k} style={{ width: amounts[k] / total * 100 + '%' }} />)}
    </div>
    <div className="ce-legend">{Object.keys(keys).filter(k => amounts[k] > 0).map(k =>
      <span key={k}><i className={'ce-color-' + k} />{keys[k]} {num(amounts[k])}</span>)}</div>
  </div>
}

export function Browser({ data, current, focus, checked, choose, busy, action, selectTools, clear, reveal }) {
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const [order, setOrder] = useState('index')
  const currentRef = useRef(null)
  const listRef = useRef(null)
  const term = query.toLowerCase().trim()
  const rows = data.rows.filter(r => {
    if (filter === 'changed' && r.versionId == null) return false
    if (filter === 'locked' && (category(r) !== 'other' || r.kind === 'omitted')) return false
    if (filter === 'conversation' && category(r) === 'other') return false
    if (!['all','changed','locked','conversation'].includes(filter) && r.kind !== filter) return false
    return !term || [r.preview, r.type, r.tool, '#' + r.seq, ...r.tools].join(' ').toLowerCase().includes(term)
  })
  if (order === 'size') rows.sort((a, b) => b.tokens - a.tokens)
  const size = 80
  const last = Math.max(0, Math.ceil(rows.length / size) - 1)
  const p = Math.min(last, page)
  const shown = rows.slice(p * size, (p + 1) * size)
  const selected = data.rows.filter(r => checked.has(r.seq))
  const onlyTools = selected.length > 0 && selected.every(r => r.kind === 'tool')
  const canPrune = data.aiEditing && data.rows.some(r => r.kind === 'tool' && r.chars > 1000 && r.selectable)
  useEffect(() => {
    setFilter('all')
    setQuery('')
    setOrder('index')
    setPage(Math.max(0, Math.floor(data.rows.findIndex(r => r.seq === current) / size)))
    const frame = requestAnimationFrame(() => currentRef.current?.scrollIntoView({ block: 'center' }))
    return () => cancelAnimationFrame(frame)
  }, [reveal])
  useEffect(() => { if (listRef.current) listRef.current.scrollTop = 0 }, [page, filter, term, order])
  return <section className="ce-browser" aria-label="上下文列表">
    <div className="ce-filters">
      <label className="ce-search"><Icon name="search" /><input type="search" value={query} aria-label="搜索消息预览" placeholder="搜索预览、工具或编号"
        onChange={e => { setQuery(e.target.value); setPage(0) }} /></label>
      <select value={filter} aria-label="消息类型" onChange={e => { setFilter(e.target.value); setPage(0) }}>
        {filters.map(([k, s]) => <option key={k} value={k}>{s}</option>)}
      </select>
    </div>
    <div className="ce-line ce-list-head">
      <span>{rows.length} 条内容</span>
      <select value={order} aria-label="排序方式" onChange={e => { setOrder(e.target.value); setPage(0) }}>
        <option value="index">上下文顺序</option><option value="size">用量从高到低</option>
      </select>
      <span className="ce-space" />
      {canPrune && <Btn icon="prune" look="ce-link" title="选中所有超过 1,000 字符的工具结果" disabled={busy} onClick={selectTools}>选中长输出</Btn>}
    </div>
    <div ref={listRef} className="ce-list">
      {shown.map(r => <div className={'ce-row' + (current === r.seq ? ' is-current' : '') + (checked.has(r.seq) ? ' is-checked' : '')}
        key={r.seq} ref={current === r.seq ? currentRef : null}>
        {r.selectable ? <input type="checkbox" aria-label={'选择第 ' + (r.index + 1) + ' 条'} checked={checked.has(r.seq)}
          title="按住 Shift 可按上下文顺序连续选择" disabled={busy} onChange={e => choose(r, e.nativeEvent.shiftKey)} />
          : <span className="ce-locked" title="受保护或已排除"><Icon name="lock" size={13} /></span>}
        <button type="button" aria-pressed={current === r.seq} disabled={busy} onClick={() => focus(r.seq)}>
          <Role row={r} />
          <div className="ce-row-body">
            <div className="ce-line">
              <b>{r.tool || (r.tools.length ? '工具调用' : r.type)}</b>
              {r.versionId != null && r.kind !== 'omitted' && <i className="ce-badge">已改</i>}
              <span className="ce-space" />
              <small title="预估 tokens">{num(r.tokens)}</small>
            </div>
            <div className="ce-snippet">{r.preview}</div>
          </div>
        </button>
      </div>)}
      {!shown.length && <div className="ce-empty">{data.rows.length ? '没有匹配的消息' : '发出第一条消息后，可在这里查看上下文。'}</div>}
    </div>
    {last > 0 && <div className="ce-line ce-pages">
      <Btn look="ce-link" disabled={!p} onClick={() => setPage(p - 1)}>上一页</Btn><span>{p + 1} / {last + 1}</span>
      <Btn look="ce-link" disabled={p >= last} onClick={() => setPage(p + 1)}>下一页</Btn>
    </div>}
    <div className="ce-batch">
      {!selected.length ? <span>勾选多条消息可批量处理，按住 Shift 可连续选择。</span> : <>
        <div className="ce-line"><b>已选 {selected.length} 条</b><span>约 {num(selected.reduce((n, r) => n + r.tokens, 0))} tokens</span>
          <span className="ce-space" /><Btn look="ce-link" disabled={busy} onClick={clear}>清空</Btn></div>
        <div className="ce-line">
          {onlyTools && data.aiEditing && <Btn icon="prune" look="ce-primary" disabled={busy} onClick={() => action('prune')}>精简</Btn>}
          <Btn icon="summary" look={onlyTools ? '' : 'ce-primary'} disabled={busy} onClick={() => action('summary')}>合并摘要</Btn>
          <Btn icon="omitted" disabled={busy} onClick={() => action('exclude')}>排除</Btn>
        </div>
      </>}
    </div>
  </section>
}

export function History({ data, current, open, busy }) {
  return <section className="ce-browser">
    <div className="ce-list-head">共 {data.history.length} 次修改 · 最近修改在前</div>
    <div className="ce-list">
      {data.history.map(v => <button key={v.id} className={'ce-version' + (v.id === current ? ' is-current' : '')}
        disabled={busy} onClick={() => open(v)}>
        <Icon name="history" size={19} /><span><b>{v.title}</b><small>{date(v.time)} · {v.count} 条</small></span>
        <span className="ce-space" /><small>{v.canUndo ? v.superseded ? '可恢复' : '可撤销' : '分支恢复'}</small>
      </button>)}
      {!data.history.length && <div className="ce-empty">还没有修改记录</div>}
    </div>
  </section>
}
