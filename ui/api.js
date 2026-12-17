const url = new URL('api/dsh-context-editor/', document.baseURI)

export async function api(endpoint, data, signal) {
  const res = await fetch(new URL(endpoint, url), {
    method: 'POST', cache: 'no-store', credentials: 'same-origin',
    signal: AbortSignal.any([signal, AbortSignal.timeout(endpoint === 'summarize' ? 130000 : 45000)]),
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
  })
  const result = await res.json().catch(() => null)
  if (!res.ok || !result) {
    throw new Error(result?.error ?? ('无法读取上下文接口（' + res.status + '），请检查插件是否已启用，或重启 DSH。'))
  }
  return result
}

export async function fork(ctx, sessionId, atSeq, text) {
  const workspace = ctx.get('uiWorkspace')
  const sessions = ctx.get('sessions')
  if (!workspace?.forkSession || !workspace?.openSession || (text && !sessions?.using)) {
    throw new Error('此客户端没有启用会话分支服务。')
  }
  let created
  try {
    const child = await workspace.forkSession(sessionId, id => { created = id }, { atSeq, allowMigration: false })
    if (text) {
      await sessions.using(child, { source: 'controllerOperation' }, async ref => {
        const { session } = await ref.ready
        const result = await session.prompt([{ type: 'text', text }], 'queue')
        if (!result.ok) throw new Error('发送失败')
      })
    }
    workspace.openSession(child)
  } catch {
    if (created) {
      workspace.openSession(created)
      throw new Error('已创建分支，后续步骤未完成。请查看新会话，勿重复发送。')
    }
    throw new Error('未能创建分支。请确认当前会话已加载且工作区仍然可用。')
  }
}
