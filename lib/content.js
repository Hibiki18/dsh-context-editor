import { randomUUID } from 'node:crypto'

export class EditorError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}

export function requireThat(ok, message, status) {
  if (!ok) throw new EditorError(message, status)
}

export const ASSISTANT_EVENT = 'plugin:dsh-context-editor/assistant-v1'
export const TOOL_EVENT = 'plugin:dsh-context-editor/tools-v1'
export const MAX_TEXT = 512 * 1024
export const OMIT = 'dsh-context-editor/omitted'
export const SUMMARY = 'dsh-context-editor/summary'
export const textOf = m => m?.content?.filter(b => b.type === 'text').map(b => b.text).join('') ?? ''
export const original = e => e?.type === 'user/message' ? e.data : e?.data?.message
export const cost = (meter, message) => message?.content?.length ? meter.estimateMessage(message) : 0
export const textBlock = text => ({ type: 'text', text })
export function inputText(value) {
  requireThat(typeof value === 'string' && value.trim(), '内容不能为空。想让模型忽略这段内容，请使用「排除」。')
  requireThat(value.length <= MAX_TEXT, '文字过长，请精简到 512 K 字符以内。', 413)
  return value
}

export function labelOf(m) {
  if (m.source?.kind === OMIT) return '已排除'
  if (m.role === 'tool') return '工具结果'
  if (m.role === 'assistant') return '助手'
  if (m.role === 'system') return '系统提示'
  if (m.role === 'developer') return '开发者'
  if (m.source.kind === 'user') return '用户'
  if ([SUMMARY, 'compact-checkpoint'].includes(m.source.kind)) return '摘要'
  return '运行环境'
}

// 仅展示模型可见内容，不向浏览器返回提供商私有重放数据、思考正文或附件二进制。
export function visible(m) {
  return m.content.flatMap(block => {
    switch (block.type) {
      case 'text': return [block.text]
      case 'reasoning': return []
      case 'image': return [block.offloaded ? '[图片已卸载]' : '[图片]']
      case 'file': return ['[文件] ' + (block.attachment?.name ?? '')]
      case 'tool-call': return ['调用 ' + block.name + '\n' + block.arguments]
      case 'tool-addition': return ['启用工具 ' + block.toolName]
      case 'tool-removal': return ['停用工具 ' + block.toolName]
      default: return ['[其他内容]']
    }
  }).join('\n')
}

export function shorten(text, limit) {
  if (text.length <= limit) return text
  const mark = '\n… [中间输出已精简] …\n'
  const space = limit - mark.length
  let start = Math.ceil(space * 0.45)
  let end = text.length - (space - start)
  if (/[\uD800-\uDBFF]/.test(text[start - 1])) start--
  if (/[\uDC00-\uDFFF]/.test(text[end])) end++
  return text.slice(0, start) + mark + text.slice(end)
}

// 编辑只改变文字。附件与调用块的相对位置不变，不沿用被编辑过的助手的签名和隐含思考。
export function changeText(m, text) {
  const result = []
  let used = false
  for (const block of m.content) {
    if (block.type === 'text') {
      if (!used) result.push(textBlock(text))
      used = true
    } else if (block.type !== 'reasoning') {
      result.push(block)
    }
  }
  if (!used) result.unshift(textBlock(text))
  if (m.role === 'assistant') {
    const { provider, model } = m.source
    return { ...m, content: result, source: { kind: 'model', provider, model } }
  }
  if (m.role === 'user') return copyUser(m, result)
  return { ...m, content: result }
}

export function copyUser(m, content = m.content) {
  // 宿主原生 compact-checkpoint 的新事件必须属于进行中的压缩。手工编辑使用独立来源。
  const source = m.source.kind === 'compact-checkpoint' ? { kind: SUMMARY } : m.source
  return { ...m, id: randomUUID(), source, content }
}

export function canRewriteAI(m) {
  return m?.role === 'assistant' && m.source?.kind === 'model' &&
    m.content.every(block => ['reasoning', 'text', 'tool-call'].includes(block.type)) &&
    m.content.some(block => block.type === 'text')
}

// 宿主不允许用 replace 构造新的助手流。只对原消息做可重放的正文投影，保持身份和工具调用不变。
// 未加载插件时宿主可忽略这条记录，继续读取原始助手消息。
export const assistantProjection = {
  type: ASSISTANT_EVENT,
  project(event, context) {
    const d = event.data
    if (!event.ignorable || !Number.isSafeInteger(d?.target) || d.target < context.baseSeq ||
        d.target >= event.seq || !context.nodes.includes(d.target)) return new Map()
    const target = context.events[d.target - context.baseSeq]
    const base = target?.data?.message
    if (target?.type !== 'assistant/message' || base?.id !== d.messageId || !canRewriteAI(base)) return new Map()
    if (d.text === null) return new Map([[d.target, base]])
    if (typeof d.text !== 'string' || !d.text.trim() || d.text.length > MAX_TEXT) return new Map()
    const changed = changeText(base, d.text)
    Object.freeze(changed.source)
    changed.content.forEach(Object.freeze)
    Object.freeze(changed.content)
    return new Map([[d.target, Object.freeze(changed)]])
  },
}

// V4 要求真正的 tool/result 替换位于尚未关闭的轮次里。空闲编辑使用单条插件记录，
// 在重放时仅替换对应工具的文字，保留原调用 ID、错误状态、文件与宿主已卸载的图片。
export const toolProjection = {
  type: TOOL_EVENT,
  project(event, context) {
    const entries = event.data?.entries
    if (!event.ignorable || !Array.isArray(entries) || !entries.length || entries.length > 1000) return new Map()
    const nodes = new Set(context.nodes)
    const updates = new Map()
    for (const entry of entries) {
      if (!Number.isSafeInteger(entry?.target) || entry.target < context.baseSeq || entry.target >= event.seq ||
          !nodes.has(entry.target) || updates.has(entry.target)) return new Map()
      const e = context.events[entry.target - context.baseSeq]
      const initial = original(e)
      if (e?.type !== 'tool/result' || initial?.id !== entry.messageId || !Array.isArray(initial.content)) return new Map()
      const current = context.messages.get(entry.target) ?? initial
      if (entry.text === null) {
        const images = current.content.filter(c => c.type === 'image')
        let index = 0
        const content = initial.content.map(b => b.type === 'image' ? (images[index++] ?? b) : b)
        updates.set(entry.target, Object.freeze({ ...initial, content: Object.freeze(content) }))
        continue
      }
      if (typeof entry.text !== 'string' || !entry.text.trim() || entry.text.length > MAX_TEXT) return new Map()
      const changed = changeText(current, entry.text)
      changed.content.forEach(Object.freeze)
      Object.freeze(changed.content)
      updates.set(entry.target, Object.freeze(changed))
    }
    return updates
  },
}

export function summaryMessage(text) {
  return { id: randomUUID(), role: 'user', source: { kind: SUMMARY }, content: [textBlock(text)] }
}

// 空闲时不能写入 developer/message，空用户消息又会被部分上游拒绝。使用无原文的最短说明。
export function emptyNode() {
  return { id: randomUUID(), role: 'user', source: { kind: OMIT }, content: [textBlock('[已省略]')] }
}
