import { createRequire } from 'node:module'
import { join, isAbsolute } from 'node:path'
import { pathToFileURL } from 'node:url'
import { assistantProjection, toolProjection } from './lib/content.js'
import { createEditor } from './lib/service.js'
import { handlerFor, PREFIX } from './lib/http.js'

export const name = 'dsh-context-editor'
export const inject = ['agents', 'sessions', 'tokenMeter', 'llm', 'webServer']

async function findRuntime(ctx) {
  // 以宿主的模块为准。单独安装另一份 session-store 会破坏私有字段和类身份检查。
  const anchors = [
    process.resourcesPath && join(process.resourcesPath, 'app.asar', 'dsh', 'package.json'),
    process.argv[1], process.env.DSH_PROFILE_DIR && join(process.env.DSH_PROFILE_DIR, 'package.json'),
    import.meta.url,
  ]
  for (const anchor of anchors) {
    if (!anchor || !(isAbsolute(anchor) || anchor.startsWith('file:'))) continue
    try {
      const entry = createRequire(anchor).resolve('@deepseek-ai/dsh-session-store')
      const mod = await import(pathToFileURL(entry).href)
      if (mod.appendPluginRecord && mod.Session && ctx.sessions.registerMessageProjection) {
        return { Session: mod.Session, appendRecord: mod.appendPluginRecord }
      }
    } catch { /* 本地链接、桌面归档和独立 Web 版从不同目录启动。 */ }
  }
  return {}
}

export async function apply(ctx) {
  const runtime = await findRuntime(ctx)
  if (runtime.appendRecord) {
    ctx.sessions.registerMessageProjection(assistantProjection)
    ctx.sessions.registerMessageProjection(toolProjection)
  }
  else ctx.logger?.warn?.('无法加载宿主消息投影，助手回复只读。')
  const editor = createEditor(ctx, runtime)
  const lifetime = new AbortController()
  ctx.effect(() => () => lifetime.abort())
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix', path: PREFIX, auth: 'required',
    handler: handlerFor(editor, lifetime.signal, ctx.logger),
  }))
  ctx.on('agent/status', ({ agent, status }) => {
    if (status !== 'idle') return
    // 等本轮结束通知全部返回后再尝试持有空闲锁，后续任务已开始时不抢占。
    queueMicrotask(() => {
      if (lifetime.signal.aborted) return
      editor.onIdle(agent).catch(() => ctx.logger?.warn?.('本轮自动精简已跳过。'))
    })
  })
}
