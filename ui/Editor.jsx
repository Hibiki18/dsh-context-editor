import React, { useEffect, useRef, useState } from 'react'
import { api, fork } from './api.js'
import { Btn, Icon, Note, num } from './parts.jsx'
import { Browser, History, Meter } from './Browser.jsx'
import { AutoPanel, Detail, Header, HistoryDetail, Preview } from './Panels.jsx'

const tabs = [['current', '当前上下文', 'layers'], ['history', '版本记录', 'history'], ['auto', '自动精简', 'auto']]
const modes = { edit: '编辑正文', prune: '精简工具结果', summary: '合并为摘要', exclude: '排除内容', restore: '撤销修改',
  fork: '从这里分支', resend: '在新分支重新提问' }

export function Editor({ ctx, sessionId, messageId, close }) {
  const dialog = useRef(null)
  const requests = useRef(null)
  const anchor = useRef()
  const [data, setData] = useState()
  const [seq, setSeq] = useState()
  const [reveal, setReveal] = useState(0)
  const [detail, setDetail] = useState()
  const [tab, setTab] = useState('current')
  const [version, setVersion] = useState()
  const [diff, setDiff] = useState()
  const [checked, setChecked] = useState(new Set())
  const [job, setJob] = useState(null)
  const [text, setText] = useState('')
  const [limit, setLimit] = useState(1000)
  const [preview, setPreview] = useState()
  const [review, setReview] = useState()
  const [busy, setBusy] = useState('')
  const [notice, setNotice] = useState(null)
  const [discard, setDiscard] = useState()
  const row = data?.rows.find(r => r.seq === seq)
  const inform = (message, error = false) => setNotice({ message, error })
  const changing = ['edit', 'summary', 'resend'].includes(job?.action) && text !== (job.initial ?? '')
  const request = (endpoint, body, signal) => api(endpoint, { sessionId, revision: data?.revision, ...body }, signal)

  function protect(continuation) {
    if (busy) return
    if (changing) setDiscard(() => continuation)
    else continuation()
  }
  function reset() {
    setJob(null)
    setPreview(null)
    setReview(null)
    setText('')
    setNotice(null)
    setDiscard(null)
  }
  async function run(label, callback) {
    if (requests.current) return
    const controller = new AbortController()
    requests.current = controller
    setBusy(label)
    setNotice(null)
    try { await callback(controller.signal) }
    catch (error) {
      if (!controller.signal.aborted) inform(error.message || '操作失败，请重试。', true)
    } finally {
      if (requests.current === controller) {
        requests.current = null
        setBusy('')
      }
    }
  }

  async function load(signal, message, locate) {
    const result = await request('snapshot', {}, signal)
    if (signal.aborted) return
    const target = locate && result.rows.find(r => r.messageId === locate || r.previousIds.includes(locate))
    const keep = result.rows.find(r => r.seq === seq)
    const latest = result.rows.find(r => r.seq === result.history[0]?.targets.at(-1))
    const selected = target || (message && latest) || keep || result.rows.findLast(r => r.kind === 'user') || result.rows.at(-1)
    reset()
    setDetail(null)
    setData(result)
    setTab('current')
    setChecked(new Set())
    anchor.current = undefined
    setSeq(selected?.seq)
    setReveal(x => x + 1)
    if (message) setNotice(message)
    else if (locate && !target) inform('原消息已被合并或不在当前上下文，可在版本记录中查找。')
  }
  const refresh = () => protect(() => run('刷新', signal => load(signal)))
  useEffect(() => {
    const el = dialog.current
    el.showModal()
    run('加载', signal => load(signal, null, messageId))
    return () => { requests.current?.abort(); requests.current = null; el.close() }
  }, [])
  useEffect(() => {
    if (!row || tab !== 'current') return
    const controller = new AbortController()
    setDetail(null)
    request('detail', { seq }, controller.signal).then(x => {
      if (!controller.signal.aborted) setDetail(x)
    }).catch(err => { if (!controller.signal.aborted) inform(err.message, true) })
    return () => controller.abort()
  }, [seq, data, tab])
  useEffect(() => {
    if (!version || tab !== 'history') return
    const controller = new AbortController()
    setDiff(null)
    request('version', { version: version.id }, controller.signal).then(x => {
      if (!controller.signal.aborted) setDiff(x)
    }).catch(err => { if (!controller.signal.aborted) inform(err.message, true) })
    return () => controller.abort()
  }, [version, tab, data])

  function changeTab(next, v) {
    protect(() => {
      reset()
      setTab(next)
      if (next === 'history') setVersion(v ?? data.history[0])
    })
  }

  function choose(item, range) {
    protect(() => {
      reset()
      const next = new Set(checked)
      if (range && anchor.current != null) {
        const [a, b] = [anchor.current, item.index].sort((x, y) => x - y)
        for (const r of data.rows.slice(a, b + 1)) if (r.selectable) next.add(r.seq)
      } else if (next.has(item.seq)) next.delete(item.seq)
      else next.add(item.seq)
      anchor.current = item.index
      setChecked(next)
    })
  }
  function begin(action, ids = [seq], params = {}) {
    protect(() => {
      reset()
      const initial = action === 'edit' ? detail?.text ?? '' : ''
      const next = { action, seqs: ids, initial, ...params }
      setJob(next)
      setText(initial)
      if (action === 'prune') {
        const max = Math.max(...data.rows.filter(r => ids.includes(r.seq)).map(r => r.chars))
        setLimit(Math.min(1000, Math.max(128, Math.floor(max / 2))))
      }
      if (action === 'restore' || action === 'exclude') showPreview(next)
    })
  }
  function payload(op = job) {
    return { action: op.action, seqs: op.seqs, version: op.version, text, limit: Number(limit) }
  }
  function showPreview(op = job) {
    run('计算', async signal => setPreview(await request('preview', payload(op), signal)))
  }
  function applyChange() {
    run('保存', async signal => {
      const outcome = await request('apply', payload(), signal)
      reset()
      const msg = outcome.warning ? { message: outcome.warning, error: true } :
        { message: '修改已生效。下一次请求将使用更新后的上下文。' }
      try { await load(signal, msg) } catch { inform('修改已提交，无法重新加载，请刷新查看结果。', true) }
    })
  }
  function doFork() {
    run('分支', async () => {
      await fork(ctx, sessionId, job.at ?? (row.forkAt - (job.action === 'resend' ? 1 : 0)), job.action === 'resend' ? text : null)
      close()
    })
  }
  function saveAuto(rule) {
    run('设置', async signal => {
      const saved = await request('auto', rule, signal)
      setData({ ...data, auto: saved.auto })
      inform(saved.auto ? '自动精简已开启。' : '已关闭自动精简。')
    })
  }

  function workspace() {
    const back = () => protect(reset)
    if (preview) return <Preview preview={preview} action={job.action} busy={!!busy} running={data.running} submit={applyChange}
      back={() => { setPreview(null); if (['exclude','restore'].includes(job.action)) reset() }} />
    if (!job && tab === 'history') return <HistoryDetail version={version} diff={diff} busy={!!busy}
      undo={() => begin('restore', [], { version: version.id })} branch={() => begin('fork', [], { at: version.forkAt })} />
    if (!job) return <Detail row={row} detail={detail?.seq === seq ? detail : null} busy={!!busy} data={data}
      action={a => begin(a)} inform={inform} version={id => changeTab('history', data.history.find(v => v.id === id))}/>
    const a = job.action
    const summary = a === 'summary'
    const branch = ['fork','resend'].includes(a)
    if (review) return <>
      <Header title="生成 AI 摘要" back={() => setReview(null)} busy={!!busy}/>
      <div className="ce-scroll">
        <h4>发送给 {review.provider} / {review.model}</h4>
        <p>共 {review.count} 条，约 {num(review.tokens)} 输入 tokens，最多请求 2,048 输出 tokens。</p>
        <Note warn>会发送所列消息的文字、工具参数和结果，可能包含敏感信息并产生费用。请确认已包含的关联调用。不会上传附件或推理正文。</Note>
        <p>生成结果先填入编辑框，{text ? '将覆盖当前草稿，' : ''}确认应用后才会改变会话。</p>
        <details className="ce-audit">
          <summary>核对发给模型的原文 · {num(review.chars)} 字符</summary>
          {review.contents.map((item, i) => <pre className="ce-diff" key={i}><small>#{review.seqs[i]} · {item.tool ?? item.role}</small>{item.text}</pre>)}
        </details>
      </div>
      <div className="ce-actions">
        {busy ? <Btn onClick={() => { requests.current?.abort(); setReview(null); inform('已请求停止，已发生的调用仍可能计费。') }}>停止生成</Btn> :
          <Btn onClick={() => setReview(null)}>取消</Btn>}
        <Btn icon="assistant" look="ce-primary" disabled={!!busy} onClick={() => run('生成', async signal => {
          const result = await request('summarize', { seqs: job.seqs, approved: review.digest }, signal)
          if (signal.aborted) return
          setText(result.text)
          setReview(null)
          inform(result.capped ? '摘要达到输出上限，请检查内容是否完整。' : '摘要草稿已生成，请核对后再应用。', result.capped)
        })}>{busy ? '生成中…' : '确认发送并生成'}</Btn>
      </div>
    </>
    return <>
      <Header title={modes[a]} back={back} busy={!!busy}/>
      <div className="ce-scroll ce-form">
        {branch ? <>
          <Note>创建独立会话并保留原会话。分支从当时的历史记录开始，之后的修改不会带入，工作区文件也不会回滚。</Note>
          {a === 'resend' ? <>
            <p>从原提问前分支，发送下面的内容并生成新回答。将使用分支会话的模型，可能产生费用或执行工具。</p>
            <pre className="ce-diff">{text}</pre>
          </> : <p>{job.at != null ? '将恢复到这次修改之前。' : '将包含所选消息当时的原始版本。'}创建后会自动打开分支，不会向模型发送请求。</p>}
        </> : a === 'prune' ? <>
          <p>精简 {job.seqs.length} 条工具结果，保留每条的开头和结尾，不改变调用关系。低于设定长度的文字将跳过。</p>
          <label>每条保留字符数<input type="number" min="128" max="100000" value={limit}
            onChange={e => setLimit(e.target.value)}/></label>
          <div className="ce-line">{[500,1000,2000,4000].map(n => <Btn key={n} look={Number(limit) === n ? 'ce-soft' : ''} onClick={() => setLimit(n)}>{num(n)}</Btn>)}</div>
        </> : a === 'edit' || summary ? <>
          {summary ? <Note>将选中的 {job.seqs.length} 条消息及关联调用合为一条用户角色摘要。系统与环境内容自动跳过。可以手写，也可以让模型起草。</Note> :
            row.kind === 'assistant' ? <Note>保留助手角色和工具调用，去掉旧推理与重放签名。原始回复仍在聊天记录里。</Note> :
              <small>只修改文字，保留关联附件。已生成的回答不会变化。</small>}
          <textarea aria-label={summary ? '摘要正文' : '修改正文'} value={text} maxLength={524288} placeholder={summary ? '写下后续对话需要保留的事实、约束和待办…' : '输入新的正文'}
            onChange={e => setText(e.target.value)} />
          <small>{num(text.length)} 个字符</small>
        </> : <p>{busy ? '正在计算修改范围…' : '请返回检查选择，或刷新上下文。'}</p>}
      </div>
      <div className="ce-actions">
        {branch ? <><Btn disabled={!!busy} onClick={() => a === 'resend' ? setJob({ ...job, action: 'edit' }) : back()}>返回</Btn>
          <Btn icon="fork" look="ce-primary" disabled={!!busy || data.running} onClick={doFork}>{a === 'resend' ? '创建分支并发送' : '创建并打开分支'}</Btn></> :
          (a === 'edit' || summary || a === 'prune') && <>
            {summary && <Btn icon="assistant" disabled={!!busy || !data.model || data.running}
              onClick={() => run('审核', async signal => setReview(await request('review', { seqs: job.seqs }, signal)))}>AI 起草</Btn>}
            {a === 'edit' && row.canResend && <Btn icon="fork" disabled={!!busy || !text.trim()} onClick={() => setJob({ ...job, action: 'resend' })}>分支重问</Btn>}
            <Btn look="ce-primary" disabled={!!busy || data.running || (a !== 'prune' && (!text.trim() || text === job.initial))}
              onClick={() => showPreview()}>预览修改</Btn>
          </>}
      </div>
    </>
  }

  return <dialog className="ce-modal" ref={dialog} aria-label="上下文编辑器" onCancel={e => { e.preventDefault(); if (discard) setDiscard(null); else protect(close) }}
    onKeyDown={e => e.stopPropagation()} onClick={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()}>
    <div className="ce-app">
      <div className="ce-shell" inert={discard ? true : undefined}>
      <header className="ce-head">
        <span className="ce-logo"><Icon name="layers" size={23} /></span>
        <div><h2>上下文编辑器</h2><small>{data?.model?.model || '当前会话'}</small></div>
        <span className="ce-space" />
        <small className="ce-head-hint">仅影响后续请求，原始聊天记录保留</small>
        <Btn title="刷新上下文" aria-label="刷新上下文" icon="refresh" look="ce-icon" disabled={!!busy} onClick={refresh}/>
        <Btn title="关闭" aria-label="关闭" icon="close" look="ce-icon" disabled={!!busy} onClick={() => protect(close)}/>
      </header>
      {data && <><Meter data={data}/>
        <nav className="ce-line">{tabs.map(([id, title, icon]) => <button key={id} type="button" disabled={!!busy}
          aria-pressed={tab === id} onClick={() => changeTab(id)}><Icon name={icon}/>{title}{id === 'auto' && data.auto && <i />}</button>)}</nav></>}
      {notice && <div className={'ce-alert' + (notice.error ? ' ce-error' : '')} role={notice.error ? 'alert' : 'status'}>
        <Icon name={notice.error ? 'info' : 'check'} /><span>{notice.message}</span>
        <Btn icon="close" look="ce-icon" aria-label="收起提示" onClick={() => setNotice(null)}/></div>}
      {data?.running && <div className="ce-alert">会话运行中，暂时仅可查看。结束后请刷新。</div>}
      {data && !data.aiEditing && <div className="ce-alert">当前宿主未加载消息投影，助手和工具正文只读。请检查 DSH 版本并重启。</div>}
      {!data ? <div className="ce-empty">{busy ? '正在读取上下文…' : <Btn onClick={refresh}>重新加载</Btn>}</div> :
        tab === 'auto' ? <AutoPanel data={data} busy={!!busy} save={saveAuto}/> :
          <div className="ce-split">
            {tab === 'history' ? <History data={data} current={version?.id} open={v => changeTab('history', v)} busy={!!busy}/> :
              <Browser data={data} current={seq} reveal={reveal} checked={checked} choose={choose} busy={!!busy} clear={() => protect(() => { reset(); setChecked(new Set()) })}
                focus={id => protect(() => { reset(); setSeq(id) })} action={a => begin(a, [...checked])}
                selectTools={() => protect(() => {
                  reset()
                  const large = data.rows.filter(r => r.kind === 'tool' && r.chars > 1000 && r.selectable)
                  setChecked(new Set(large.map(r => r.seq)))
                  setSeq(large[0].seq)
                  setReveal(x => x + 1)
                })}/>}
            <section className="ce-pane" aria-label="操作与预览">{workspace()}</section>
          </div>}
      </div>
      {discard && <div className="ce-shade"><div role="alertdialog" aria-label="放弃编辑"><h3>放弃未保存的文字？</h3>
        <p>离开后，这次输入的内容将丢失。</p><div className="ce-line">
          <Btn look="ce-primary" autoFocus onClick={() => setDiscard(null)}>继续编辑</Btn>
          <Btn onClick={() => { setDiscard(null); discard() }}>放弃修改</Btn></div></div></div>}
    </div>
  </dialog>
}
