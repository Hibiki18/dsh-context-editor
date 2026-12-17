import {
  ASSISTANT_EVENT, TOOL_EVENT, changeText, copyUser, cost, emptyNode, inputText, labelOf, OMIT, original, requireThat,
  shorten, summaryMessage, textOf, visible,
} from './content.js'
import { conflict, restorable } from './snapshot.js'

export const MAX_ROWS = 1000

function selection(state, input) {
  const ids = input.seqs
  requireThat(Array.isArray(ids) && ids.length && ids.length <= MAX_ROWS && ids.every(Number.isSafeInteger),
    '请一次选择 1 到 ' + MAX_ROWS + ' 条消息。')
  const selected = new Set(ids)
  requireThat(selected.size === ids.length, '选择中有重复的消息。')
  const expand = input.action === 'exclude' || input.action === 'summary'
  for (const id of ids) {
    const row = state.map.get(id)
    requireThat(row, conflict, 409)
    if (expand) {
      requireThat(row.item.selectable, '系统、运行环境、已排除内容或未配对的调用不能合并或排除。')
      for (const member of row.item.group ?? []) selected.add(member)
    }
  }
  requireThat(selected.size <= MAX_ROWS, '包含关联调用后超出上限，请分批选择。')
  return state.rows.filter(row => selected.has(row.seq))
}

function spans(rows) {
  const result = []
  for (const row of rows) {
    if (result.at(-1)?.at(-1).index !== row.index - 1) result.push([])
    result.at(-1).push(row)
  }
  return result
}

export function summaryRows(state, input) {
  const rows = selection(state, { ...input, action: 'summary' })
  const selected = new Set(rows)
  const window = state.rows.slice(rows[0].index, rows.at(-1).index + 1)
  requireThat(window.every(r => selected.has(r) || (!r.item.selectable && !r.item.unpaired)),
    '摘要需覆盖连续对话，不能跳过中间的提问和回复。请按住 Shift 选择范围。')
  return rows
}

function replaced(rows, message) {
  requireThat(message.role === 'user', '无法安全替换这条消息。')
  return { rows, type: 'user/message', message, payload: message }
}

function changeTool(row, text) {
  const message = text === null ? original(row.e) : changeText(row.m, text)
  return { rows: [row], type: TOOL_EVENT, message, payload: { target: row.seq, messageId: message.id, text } }
}

function assistant(row, text, restore = false) {
  const m = original(row.e)
  const message = text === null ? m : changeText(m, text)
  return { rows: [row], type: ASSISTANT_EVENT, message,
    payload: { target: row.seq, messageId: m.id, text, restore } }
}

function restoreOps(state, id) {
  const v = state.versions.versions.get(id)
  requireThat(v && restorable(state, v), '此版本不能原地恢复，请从修改前创建分支。', 409)
  if (v.ai) return [assistant(state.map.get(v.before), state.events[v.previous]?.data.text ?? null, true)]
  if (v.tool) return v.targets.map(seq => changeTool(state.map.get(seq), v.previous.get(seq)?.text ?? null))
  return v.targets.map(seq => {
    const prior = state.events[state.versions.bySeq.get(seq).parents[0]]
    const m = state.session.deriveEventMessage(prior) ?? original(prior)
    return replaced([state.map.get(state.lineage.get(seq) ?? seq)], copyUser(m))
  })
}

function changes(state, input) {
  const action = input.action
  if (action === 'restore') return restoreOps(state, input.version)
  const rows = selection(state, input)
  if (action === 'edit') {
    requireThat(rows.length === 1 && rows[0].item.editable, '请选择一条可编辑的文字消息。')
    const row = rows[0]
    const text = inputText(input.text)
    requireThat(text !== textOf(row.m), '文字没有发生变化。')
    if (row.kind === 'assistant') return [assistant(row, text)]
    if (row.kind === 'tool') return [changeTool(row, text)]
    return [replaced(rows, changeText(row.m, text))]
  }
  if (action === 'prune') {
    const limit = input.limit
    requireThat(Number.isInteger(limit) && limit >= 128 && limit <= 100000, '保留长度应在 128 到 100000 个字符之间。')
    requireThat(state.aiEditing && rows.every(r => r.kind === 'tool'), '精简需要宿主投影支持且只适用于工具结果。')
    const ops = rows.flatMap(row => {
      const text = textOf(row.m)
      return text.length > limit ? [changeTool(row, shorten(text, limit))] : []
    })
    requireThat(ops.length, '所选工具的文字都短于保留长度，请调小保留长度。')
    return ops
  }
  if (action === 'summary') {
    // 用户提问和助手回复之间常有运行环境快照。这些节点不进入摘要，也不能被覆盖。
    // 同一批内分段占位，在最后一个选区写入唯一摘要，保留系统与工具定义的顺序。
    const ranges = spans(summaryRows(state, input))
    const summary = summaryMessage(inputText(input.text))
    return ranges.map((range, i) => replaced(range, i === ranges.length - 1 ? summary : emptyNode()))
  }
  if (action === 'exclude') return spans(rows).map(range => replaced(range, emptyNode()))
  requireThat(false, '未知操作。')
}

export function plan(state, input) {
  const ops = changes(state, input)
  const rows = ops.flatMap(op => op.rows)
  const before = rows.reduce((sum, row) => sum + row.tokens, 0)
  const after = ops.reduce((sum, op) => sum + cost(state.meter, op.message), 0)
  const reversible = ops.every(op => op.type === ASSISTANT_EVENT || op.type === TOOL_EVENT ||
    op.rows.length === 1 && ['user', 'summary', 'omitted'].includes(op.rows[0].kind))
  if (ops[0].type === TOOL_EVENT) {
    requireThat(ops.reduce((n, op) => n + (op.payload.text?.length ?? 0), 0) <= 1000000,
      '这批精简结果过大，请缩短保留长度或分批选择。')
  }
  return {
    ops, action: input.action,
    preview: {
      before, after, difference: before - after, reversible, seqs: rows.map(r => r.seq),
      projection: [ASSISTANT_EVENT, TOOL_EVENT].includes(ops[0].type), count: rows.length,
      markers: ops.filter(op => op.message.source.kind === OMIT).length,
      superseded: input.action === 'restore' && state.view.history.find(h => h.id === input.version)?.superseded,
      sources: rows.slice(0, 30).map(row => ({ seq: row.seq, role: row.item.tool ?? row.item.type,
        preview: shorten(row.plain, 1000), tokens: row.tokens })),
      added: input.action === 'restore' ? 0 : rows.filter(r => !input.seqs.includes(r.seq)).length,
      skipped: input.action === 'prune' ? input.seqs.length - rows.length : 0,
      results: (input.action === 'summary' ? ops.slice(-1) : ops.slice(0, 6)).map(op => ({
        type: labelOf(op.message),
        preview: shorten(visible(op.message), 1600),
      })),
    },
  }
}

export function commit(state, change, appendRecord) {
  const { session, events } = state
  requireThat(session.seq === events.length, conflict, 409)
  if (change.ops[0].type === ASSISTANT_EVENT) {
    requireThat(appendRecord && state.aiEditing, '当前宿主不支持助手正文编辑。')
    appendRecord(session, ASSISTANT_EVENT, change.ops[0].payload)
    return
  }
  if (change.ops[0].type === TOOL_EVENT) {
    requireThat(appendRecord && state.aiEditing, '当前宿主不支持工具结果编辑。')
    appendRecord(session, TOOL_EVENT, { action: change.action, entries: change.ops.map(op => op.payload) })
    return
  }

  // 计量事件紧贴它所描述的替换。所有事件先由宿主整批校验，避免批量操作留下半套修改。
  const inputs = []
  for (const op of change.ops) {
    const ids = op.rows.map(r => r.seq)
    const start = ids[0]
    const end = ids.at(-1)
    const priceSeq = events.length + inputs.length
    inputs.push(['compaction/prune', {
      shadowedRange: { start, end }, shadowedSeqs: ids,
      shadowedTokenCount: op.rows.reduce((sum, r) => sum + (state.prices.get(r.seq)?.heuristicTokens ?? r.heuristic), 0),
      contextEditor: { v: 1, batch: events.length, action: change.action },
    }])
    inputs.push([op.type, op.payload, {
      surfaceOp: { op: 'replace', startSeq: start, endSeq: end },
      sourceEventSeqs: [priceSeq, ...ids],
    }])
  }
  session.append(inputs)
}
