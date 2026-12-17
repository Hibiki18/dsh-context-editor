import { createHash } from 'node:crypto'
import { EditorError, requireThat } from './content.js'

export const PREFIX = '/api/dsh-context-editor'
const routes = new Set(['snapshot', 'detail', 'preview', 'apply', 'version', 'review', 'summarize', 'auto'])

// auth: required 先由宿主核验签名。此处只放行本机同源的桌面或网页所有者，拒绝配对设备和 API 客户端。
export function localOwner(req, peer) {
  const h = req.headers
  if (peer?.principal?.kind !== 'owner' || peer.signal?.aborted || h.authorization !== undefined ||
      typeof h.cookie !== 'string' || typeof h.host !== 'string' ||
      !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(h.host)) return false
  try {
    const tls = req.socket?.encrypted === true
    const base = new URL((tls ? 'https://' : 'http://') + h.host)
    if (h['sec-fetch-site'] && !['same-origin', 'none'].includes(h['sec-fetch-site'])) return false
    for (const key of ['origin', 'referer']) {
      if (h[key] === undefined) continue
      const url = new URL(h[key])
      if (url.username || url.password) return false
      if (url.protocol === 'dsh-app:' && url.host === 'app' && h.cookie.includes('dsh-desktop-session=')) continue
      if (url.origin !== base.origin) return false
    }
    const token = 'dsh-auth-' + createHash('sha256').update(tls ? base.origin : base.host).digest('base64url')
    const values = h.cookie.split(';').map(entry => entry.trim()).filter(entry =>
      entry.startsWith(token + '=') || entry.startsWith('dsh-desktop-session='))
    if (values.length !== 1) return false
    const [name, value, extra] = values[0].split('=')
    return extra === undefined && (name === token ? /^v[12]\.[\w-]+\.[\w-]+$/.test(value) : /^[\w-]{43}$/.test(value))
  } catch { return false }
}

async function read(req) {
  requireThat(/^application\/json(?:$|\s*;)/i.test(req.headers['content-type'] ?? ''), '请求需要 JSON 格式。', 415)
  const parts = []
  const limit = 4 * 1024 * 1024
  let size = 0
  requireThat(!(Number(req.headers['content-length']) > limit), '请求内容过长。', 413)
  for await (const chunk of req) {
    size += chunk.length
    requireThat(size <= limit, '请求内容过长。', 413)
    parts.push(chunk)
  }
  let result
  try { result = JSON.parse(Buffer.concat(parts).toString('utf8')) } catch {}
  requireThat(result && typeof result === 'object' && !Array.isArray(result), '请求格式无效。')
  return result
}

function send(res, status, value) {
  if (res.destroyed || res.writableEnded) return
  const body = JSON.stringify(value)
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body), 'X-Content-Type-Options': 'nosniff' })
  res.end(body)
}

export function handlerFor(editor, lifetime, logger) {
  return async function handle(req, res, peer) {
    const stop = new AbortController()
    const cancel = () => stop.abort()
    res.once('close', cancel)
    try {
      requireThat(localOwner(req, peer), '请在本机已登录的 DeepSeek Harness 中使用上下文编辑器。', 403)
      requireThat(req.method === 'POST', '请使用 POST 请求。', 405)
      const path = new URL(req.url, 'http://localhost').pathname
      const endpoint = path.slice(PREFIX.length + 1)
      requireThat(path.startsWith(PREFIX + '/') && routes.has(endpoint), '接口不存在。', 404)
      const input = await read(req)
      const signal = AbortSignal.any([stop.signal, lifetime, ...(peer.signal ? [peer.signal] : [])])
      send(res, 200, await editor.run(endpoint, input, signal))
    } catch (error) {
      if (error instanceof EditorError) send(res, error.status, { error: error.message })
      else if (!stop.signal.aborted) {
        // 不把会话内容、请求体或提供商异常暴露给日志和客户端。
        logger?.warn?.('[dsh-context-editor] 操作失败，' + (error?.name ?? '未知异常'))
        send(res, 500, { error: '操作失败，请刷新上下文并检查宿主版本。' })
      }
    } finally {
      res.off('close', cancel)
    }
  }
}
