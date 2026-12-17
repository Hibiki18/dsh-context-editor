import { EditorError, requireThat } from './content.js'
import { readDetail, readState, readVersion, conflict } from './snapshot.js'
import { commit, plan } from './operations.js'
import { generateSummary, prepareSummary } from './summary.js'

function maintenance(agent, work) {
  requireThat(agent.status === 'idle', '会话正在运行，请待本轮结束后重试。', 409)
  try { return agent.runMaintenance(work) }
  catch { throw new EditorError('会话正在处理其他任务，请稍后再试。', 409) }
}

export function createEditor(ctx, runtime = {}) {
  const generating = new WeakSet()
  const auto = new WeakMap()
  const supportsAI = agent => !!runtime.appendRecord && (!runtime.Session || agent.session instanceof runtime.Session)

  async function stateOf(agent, revision) {
    const state = await readState(ctx, agent, supportsAI(agent), revision)
    state.view.auto = auto.get(agent)?.config ?? null
    return state
  }

  async function persist(agent, state, change, signal) {
    signal.throwIfAborted()
    requireThat(ctx.agents.get(state.session.id) === agent, '会话已关闭，请重新打开。', 409)
    commit(state, change, runtime.appendRecord)
    let warning
    try {
      if (!await ctx.sessions.flush(state.session)) warning = '修改已在内存生效，但未检测到会话持久化服务。'
    } catch {
      warning = '修改已在内存生效，但保存到磁盘失败。请勿重复提交，请检查宿主存储状态。'
    }
    return { revision: state.session.seq, warning }
  }

  async function run(endpoint, input, signal = new AbortController().signal) {
    const id = input.sessionId
    requireThat(typeof id === 'string' && id.length > 0 && id.length < 512 && !/[\x00-\x1f\\/]/.test(id), '请选择一个有效会话。')
    // 只操作宿主已打开的会话，不从外部路径读取或修改归档文件。
    const agent = ctx.agents.get(id)
    requireThat(agent && agent.session?.id === id, '会话尚未加载，请打开该会话后刷新。', 409)
    requireThat(agent.session.header.origin !== 'subagent', '子代理会话暂不支持独立编辑。', 403)
    requireThat(typeof agent.runMaintenance === 'function' && typeof agent.session.readEvents === 'function' &&
      typeof agent.session.deriveEventMessage === 'function', '请使用 DSH 桌面版 0.3.0-rc.3 或兼容版本。', 409)
    signal.throwIfAborted()
    if (endpoint === 'snapshot') return (await stateOf(agent)).view
    requireThat(Number.isSafeInteger(input.revision) && input.revision >= 0, conflict, 409)
    if (endpoint === 'detail') return readDetail(agent.session, input.seq, input.revision)
    if (endpoint === 'apply') {
      return maintenance(agent, async cancelled => {
        const state = await stateOf(agent, input.revision)
        const change = plan(state, input)
        return persist(agent, state, change, AbortSignal.any([signal, cancelled]))
      })
    }
    const state = await stateOf(agent, input.revision)
    if (endpoint === 'version') return readVersion(state, input.version)
    if (endpoint === 'preview') return plan(state, input).preview
    if (endpoint === 'review') {
      const { body, review } = prepareSummary(state, input)
      return { ...review, contents: JSON.parse(body) }
    }
    if (endpoint === 'summarize') {
      requireThat(agent.status === 'idle' && !generating.has(agent), '会话或摘要正在运行，请稍后再试。', 409)
      generating.add(agent)
      try { return await generateSummary(ctx, state, input, signal) }
      finally { generating.delete(agent) }
    }
    if (endpoint === 'auto') {
      requireThat(input.enabled === true || input.enabled === false, '设置无效。')
      if (input.enabled) {
        requireThat(state.aiEditing, '当前宿主不支持自动精简。')
        requireThat(Number.isInteger(input.limit) && input.limit >= 128 && input.limit <= 100000 &&
          Number.isInteger(input.keep) && input.keep >= 1 && input.keep <= 50, '请检查自动精简选项。')
        auto.set(agent, { config: { limit: input.limit, keep: input.keep }, since: input.revision })
      } else auto.delete(agent)
      return { auto: auto.get(agent)?.config ?? null }
    }
    throw new EditorError('接口不存在。', 404)
  }

  async function onIdle(agent) {
    const rule = auto.get(agent)
    if (!rule || agent.status !== 'idle' || agent.session.seq <= rule.since) return
    await maintenance(agent, async signal => {
      const state = await stateOf(agent)
      if (rule !== auto.get(agent)) return
      const { limit, keep } = rule.config
      const candidates = state.rows.filter(r => r.kind === 'tool' && r.seq >= rule.since && r.e.surfaceOp === 'append')
        .slice(0, -keep).filter(r => r.item.chars > limit && !r.item.unpaired && r.item.versionId == null)
        .slice(0, Math.min(100, Math.floor(1000000 / limit)))
      if (!candidates.length) return
      const change = plan(state, { action: 'prune', seqs: candidates.map(r => r.seq), limit })
      const result = await persist(agent, state, change, signal)
      if (result.warning) ctx.logger.warn(result.warning)
    })
  }
  return { run, onIdle }
}
