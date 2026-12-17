import {
  ASSISTANT_EVENT, TOOL_EVENT, canRewriteAI, cost, labelOf, MAX_TEXT, OMIT, original, requireThat, SUMMARY, textOf, visible,
} from './content.js'

const titles = {
  edit: '修改正文', summary: '合并摘要', exclude: '排除内容', prune: '精简工具输出', restore: '恢复内容', assistant: '编辑助手回复',
}
const allowedSources = new Set(['user', SUMMARY, 'compact-checkpoint'])
export const conflict = '上下文已有变化，请刷新后重新选择。为防止覆盖，未提交本次修改。'

function identify(m) {
  if (m.source.kind === OMIT) return 'omitted'
  if (m.role !== 'user') return m.role
  if (m.source.kind === 'user') return 'user'
  return allowedSources.has(m.source.kind) ? 'summary' : 'context'
}

function readVersions(events) {
  const versions = new Map()
  const bySeq = new Map()
  const projections = new Map()
  for (const e of events) {
    if (e.type === TOOL_EVENT && e.ignorable) {
      const entries = e.data?.entries
      if (!Array.isArray(entries) || !entries.length || entries.length > 1000 ||
          !entries.every(d => Number.isSafeInteger(d?.target) && d.target >= 0 && d.target < e.seq &&
            events[d.target].type === 'tool/result' && original(events[d.target])?.id === d.messageId &&
            (d.text === null || typeof d.text === 'string' && d.text.length <= MAX_TEXT))) continue
      const targets = entries.map(d => d.target)
      const previous = new Map(targets.map(seq => [seq, projections.get(seq)]))
      versions.set(e.seq, { id: e.seq, time: e.time, title: Object.hasOwn(titles, e.data.action) ? titles[e.data.action] : titles.prune,
        tool: true, targets, previous, changed: targets.length, before: targets[0] })
      for (const d of entries) projections.set(d.target, { seq: e.seq, text: d.text })
      continue
    }
    if (e.type === ASSISTANT_EVENT && e.ignorable) {
      const d = e.data
      if (!Number.isSafeInteger(d?.target) || d.target < 0 || d.target >= e.seq ||
          events[d.target].type !== 'assistant/message' || original(events[d.target])?.id !== d.messageId ||
          (d.text !== null && (typeof d.text !== 'string' || !d.text.trim() || d.text.length > MAX_TEXT))) continue
      const prev = projections.get(d.target)
      const version = { id: e.seq, title: d.restore ? titles.restore : titles.assistant, time: e.time, ai: true,
        targets: [d.target], previous: prev?.seq, changed: 1, before: d.target }
      projections.set(d.target, e)
      versions.set(e.seq, version)
      continue
    }
    if (e.surfaceOp?.op !== 'replace') continue
    const price = events[e.seq - 1]
    const tag = price?.data?.contextEditor
    if (price?.type !== 'compaction/prune' || tag?.v !== 1 || !Object.hasOwn(titles, tag.action) ||
        !Number.isSafeInteger(tag.batch) || tag.batch < 0 || tag.batch > price.seq ||
        !Array.isArray(price.data.shadowedSeqs) || !price.data.shadowedSeqs.length ||
        !price.data.shadowedSeqs.every(i => Number.isSafeInteger(i) && i >= 0 && i < price.seq && events[i].surfaceOp)) continue
    const version = versions.get(tag.batch) ?? { id: tag.batch, title: titles[tag.action], time: e.time,
      targets: [], changed: 0, before: price.data.shadowedSeqs[0] }
    if (version.ai) continue
    version.targets.push(e.seq)
    version.changed += price.data.shadowedSeqs.length
    versions.set(tag.batch, version)
    bySeq.set(e.seq, { version, parents: price.data.shadowedSeqs })
  }
  return { versions, bySeq, projections }
}

// 以位置为准，替换后的节点序号通常比它后面的节点大，不能按 seq 排序。
function describeRow(state, seq, index) {
  const { session, events, versions, meter, prices } = state
  const e = events[seq]
  const m = session.deriveEventMessage(e) ?? original(e)
  const kind = identify(m)
  const type = labelOf(m)
  const editable = (kind === 'assistant' ? state.aiEditing && canRewriteAI(m)
    : kind === 'tool' && state.aiEditing || kind === 'summary' || kind === 'user') &&
    textOf(m).length <= MAX_TEXT && m.content.some(b => b.type === 'text')
  const selectable = ['user', 'summary', 'assistant', 'tool'].includes(kind) && m.content.length > 0
  const history = versions.bySeq.get(seq)
  const projection = versions.projections.get(seq)
  const ids = []
  let origin = seq
  // 只追溯一对一改写，避免对已经合并的多条消息误用逐条编辑。
  while (versions.bySeq.get(origin)?.parents.length === 1) {
    origin = versions.bySeq.get(origin).parents[0]
    state.lineage.set(origin, seq)
    ids.push(original(events[origin])?.id)
  }
  const toolCalls = m.content.filter(b => b.type === 'tool-call')
  const plain = visible(m)
  const hasReasoning = m.content.some(b => b.type === 'reasoning')
  const measured = prices.get(seq)
  const heuristic = cost(meter, m)
  const tokens = projection ? heuristic : measured?.tokens ?? heuristic
  const versionId = history?.version.id ?? projection?.seq
  const item = {
    seq, index, kind, type, tokens, messageId: m.id, previousIds: ids.filter(Boolean), editable, selectable,
    time: events[origin].time, versionId, chars: textOf(m).length, hasReasoning,
    forkAt: origin, canResend: kind === 'user' && origin > 0 && editable && m.content.every(b => b.type === 'text'),
    attachments: m.content.filter(b => b.type === 'image' || b.type === 'file').length,
    preview: kind === 'omitted' ? '已排除 ' + (history?.parents.length ?? 1) + ' 条，仅保留省略标记'
      : plain.trim().slice(0, 320) || (hasReasoning ? '仅含推理内容' : '无可展示的文字'),
    tools: toolCalls.map(b => b.name),
  }
  return { e, m, kind, item, plain, calls: toolCalls, tokens, heuristic, index, seq }
}

// 同一次回复可以发起多次并行调用。只有整组都完成，才允许整组从上下文移除。
function bindTools(rows) {
  let group
  function end(valid) {
    if (!group) return
    const members = group.rows
    const ids = members.map(r => r.seq)
    for (const row of members) {
      if (valid) row.item.group = ids
      else {
        row.item.selectable = false
        row.item.unpaired = true
      }
    }
    group = undefined
  }
  for (const row of rows) {
    if (row.kind !== 'tool') end(false)
    if (row.calls.length) {
      const pending = new Map(row.calls.map(b => [b.id, b.name]))
      group = { rows: [row], pending, valid: pending.size === row.calls.length }
    } else if (row.kind === 'tool') {
      const id = row.m.toolCallId
      if (!group || !group.pending.has(id)) {
        end(false)
        row.item.selectable = false
        row.item.unpaired = true
        continue
      }
      row.item.tool = group.pending.get(id)
      group.rows.push(row)
      group.pending.delete(id)
      if (!group.pending.size) end(group.valid)
    }
  }
  end(false)
}

export function restorable(state, version) {
  if (version.ai || version.tool) return state.aiEditing && version.targets.every(seq =>
    state.map.has(seq) && state.versions.projections.has(seq))
  return version.targets.every(seq => {
    const parents = state.versions.bySeq.get(seq)?.parents
    const current = state.map.get(state.lineage.get(seq) ?? seq)
    if (!current || parents?.length !== 1) return false
    const old = state.events[parents[0]]
    return old.type === 'user/message' && (allowedSources.has(old.data.source.kind) || old.data.source.kind === OMIT)
  })
}

export async function readState(ctx, agent, aiEditing, revision) {
  const session = agent.session
  const events = await session.readEvents()
  requireThat(events.length === session.seq && (revision === undefined || revision === session.seq), conflict, 409)
  const meter = ctx.tokenMeter
  const measure = meter.measure?.(session)
  const versions = readVersions(events)
  const state = { agent, session, events, versions, meter, aiEditing, lineage: new Map(), prices: new Map(measure?.nodes.map(n => [n.seq, n])) }
  const rows = session.surface.nodes.map((seq, index) => describeRow(state, seq, index))
  bindTools(rows)
  state.rows = rows
  state.map = new Map(rows.map(r => [r.seq, r]))
  const model = agent.model?.current()
  const route = session.requestHeader?.()?.config
  const last = session.requestContext?.()
  const windowSize = last?.contextWindow ?? route?.contextWindow ?? meter.contextPressure?.(session)?.contextWindow
  const total = rows.reduce((n, r) => n + r.tokens, 0)
  const adjusted = (measure?.totalTokens ?? total) + total - (measure?.surfaceTokens ?? total)
  const history = Array.from(versions.versions.values()).reverse().map(v => ({
    id: v.id, title: v.title, time: v.time, count: v.changed, forkAt: v.id > 0 ? v.id - 1 : null,
    before: v.before, targets: v.targets, canUndo: restorable(state, v),
    superseded: v.targets.some(seq => state.map.get(seq)?.item.versionId !== v.id),
  }))
  state.view = {
    sessionId: session.id, revision: session.seq, running: agent.status !== 'idle', aiEditing,
    model: model ? { provider: model.provider, model: model.model } : null,
    windowSize: windowSize ?? null, total: Math.max(0, adjusted), surface: total,
    rows: rows.map(r => r.item), history,
  }
  return state
}

export async function readDetail(session, seq, revision) {
  // 切换详情只获取一个事件，不反复读取、格式化或估算整份长会话。
  requireThat(Number.isSafeInteger(seq) && seq >= 0 && session.seq === revision && session.surface.nodes.includes(seq), conflict, 409)
  const [event] = await session.readEvents(seq, seq + 1)
  requireThat(event && session.seq === revision, conflict, 409)
  const m = session.deriveEventMessage(event) ?? original(event)
  return { seq, text: textOf(m), display: visible(m), source: m.source.kind }
}

export function readVersion(state, id) {
  const v = state.versions.versions.get(id)
  requireThat(v, '没有找到这个版本。', 404)
  const excerpt = m => ({ role: labelOf(m), content: visible(m).slice(0, 6000) })
  if (v.ai) {
    const m = original(state.events[v.before])
    const item = seq => ({ role: '助手', content: (state.events[seq]?.data?.text ?? textOf(m)).slice(0, 6000) })
    return { before: [item(v.previous)], after: [item(v.id)] }
  }
  if (v.tool) {
    const entries = state.events[id].data.entries.slice(0, 30)
    const item = (seq, text) => ({ role: '工具结果', content: (text ?? textOf(original(state.events[seq]))).slice(0, 6000) })
    return { before: entries.map(d => item(d.target, v.previous.get(d.target)?.text)),
      after: entries.map(d => item(d.target, d.text)), truncated: v.targets.length > 30 }
  }
  const before = v.targets.flatMap(seq => state.versions.bySeq.get(seq).parents)
  return {
    before: before.slice(0, 30).map(seq => excerpt(state.session.deriveEventMessage(state.events[seq]) ?? original(state.events[seq]))),
    after: v.targets.slice(0, 30).map(seq => excerpt(original(state.events[seq]))),
    truncated: before.length > 30 || v.targets.length > 30,
  }
}
