import React, { useState } from 'react'
import { Btn, Icon, Note, Role, date, num } from './parts.jsx'

export function Header({ title, back, children, busy }) {
  return <div className="ce-line ce-subhead">
    {back && <Btn title="返回" aria-label="返回" icon="back" disabled={busy} look="ce-icon" onClick={back} />}
    <h3>{title}</h3><span className="ce-space" />{children}
  </div>
}

export function Detail({ row, detail, data, action, version, busy, inform }) {
  if (!row) return <div className="ce-empty"><Icon name="layers" size={38} />选择一条记录查看模型上下文</div>
  const copied = async () => {
    try { await navigator.clipboard.writeText(detail.display); inform('已复制展示的内容。') }
    catch { inform('无法访问剪贴板，请选中文字后复制。') }
  }
  return <>
    <div className="ce-line ce-subhead">
      <Role row={row}/><div className="ce-role-title"><h3>{row.type}{row.tool && ' · ' + row.tool}</h3>
        <small>#{row.seq} · {date(row.time)} · 约 {num(row.tokens)} tokens</small></div>
      <span className="ce-space" />
      {detail?.display && <Btn title="复制内容" aria-label="复制内容" icon="copy" look="ce-icon" onClick={copied}/>}
    </div>
    <div className="ce-scroll ce-detail" key={row.seq}>
      {row.versionId != null && <div className="ce-original">原始聊天记录已保留
        <Btn look="ce-link" disabled={busy} onClick={() => version(row.versionId)}>查看修改记录</Btn></div>}
      {row.kind === 'omitted' ? <Note>{row.preview}。</Note> : !detail ? <div className="ce-empty">正在读取正文…</div>
        : <pre>{detail.display || '没有可展示的文字。'}</pre>}
      {row.hasReasoning && <small>推理正文未展示，计量包含宿主保留的推理。</small>}
      {!row.selectable && row.kind !== 'omitted' && <Note>{row.unpaired ? '此工具调用未完整配对，不能合并或排除。' : '此内容由宿主管理，仅供查看。'}</Note>}
      {row.kind === 'assistant' && !data.aiEditing && <Note warn>当前运行时不支持助手正文投影，可改用摘要或创建分支。</Note>}
      {row.group && <small>本组含 {row.group.length} 条记录。合并或排除会自动包含调用和结果。</small>}
    </div>
    <div className="ce-actions">
      {row.editable && <Btn icon="edit" look="ce-primary" disabled={busy || !detail} onClick={() => action('edit')}>编辑正文</Btn>}
      {row.kind === 'tool' && row.chars > 128 && data.aiEditing && <Btn icon="prune" disabled={busy} onClick={() => action('prune')}>精简</Btn>}
      {row.selectable && <Btn icon="omitted" disabled={busy} onClick={() => action('exclude')}>排除</Btn>}
      {['assistant','user','summary'].includes(row.kind) && <Btn icon="fork" disabled={busy} onClick={() => action('fork')}>从这里分支</Btn>}
    </div>
  </>
}

export function HistoryDetail({ version, diff, busy, undo, branch }) {
  if (!version) return <div className="ce-empty">修改后可以在这里查看差异或恢复内容。</div>
  return <>
    <Header title={version.title}><small>{date(version.time)}</small></Header>
    <div className="ce-scroll">
      {!diff ? '正在加载…' : <>
        {['before', 'after'].map((key, index) => <React.Fragment key={key}>
          <h4>{index ? '修改后' : '修改前'}</h4>
          {diff[key].map((item, i) => <pre className={'ce-diff ce-' + key} key={i}><small>{item.role}</small>
            {item.content || '无正文'}</pre>)}
        </React.Fragment>)}
        <small>每条最多展示 6,000 字符。{diff.truncated && '仅展示前 30 条。'}</small>
        {!version.canUndo && <Note>这次修改涉及整段替换或已有后续变化。可新建分支回到此版本之前，当前会话保持不变。</Note>}
      </>}
    </div>
    <div className="ce-actions">
      {version.canUndo && <Btn icon="history" look="ce-primary" disabled={busy} onClick={undo}>{version.superseded ? '恢复到修改前' : '撤销这次修改'}</Btn>}
      {version.forkAt !== null && <Btn icon="fork" disabled={busy} onClick={branch}>从修改前分支</Btn>}
    </div>
  </>
}

export function AutoPanel({ data, save, busy }) {
  const [limit, setLimit] = useState(data.auto?.limit ?? 2000)
  const [keep, setKeep] = useState(data.auto?.keep ?? 3)
  return <section className="ce-auto-panel">
    <Header title="自动精简工具输出"><span className="ce-badge">{data.auto ? '已开启' : '未开启'}</span></Header>
    <div className="ce-scroll">
      <p>每轮对话结束后，在本地缩短过长的工具结果。保留输出的开头和结尾，方便追溯命令与错误。</p>
      <div className="ce-fields">
        <label>每条保留字符数<input type="number" min="128" max="100000" value={limit} onChange={e => setLimit(e.target.value)}/></label>
        <label>最近完整保留条数<input type="number" min="1" max="50" value={keep} onChange={e => setKeep(e.target.value)}/></label>
      </div>
      <Note>只处理开启后本会话新增的工具结果。不会调用模型，不会修改磁盘上的工作文件。精简后可在「版本记录」撤销。会话卸载或重启 DSH 后停止。</Note>
    </div>
    <div className="ce-actions">
      <Btn look="ce-primary" disabled={busy || !data.aiEditing} onClick={() => save({ enabled: true, limit: Number(limit), keep: Number(keep) })}>
        {data.auto ? '从现在起使用新规则' : '开启自动精简'}</Btn>
      {data.auto && <Btn disabled={busy} onClick={() => save({ enabled: false })}>关闭自动精简</Btn>}
    </div>
  </section>
}

export function Preview({ preview, back, submit, busy, running, action }) {
  const values = preview.difference
  return <>
    <Header title="确认修改" back={back} busy={busy}><small>影响 {preview.count} 条</small></Header>
    <div className="ce-scroll">
      <div className="ce-delta">
        <div><small>修改前</small><b>{num(preview.before)}</b></div><Icon name="arrow" size={18}/>
        <div><small>修改后</small><b>{num(preview.after)}</b></div>
        <span>{values >= 0 ? '预计节省 ' : '预计增加 '}{num(Math.abs(values))} tokens</span>
      </div>
      {!!preview.added && <Note warn>已自动包含 {preview.added} 条关联记录，确保工具调用和结果完整配对。</Note>}
      {!!preview.skipped && <Note>另有 {preview.skipped} 条未超过保留长度，将保持原样。</Note>}
      {preview.superseded && <Note warn>所选版本之后还有修改。确认后会覆盖这些消息当前的正文，其他消息不变。</Note>}
      <Note warn={!preview.reversible}>
        {preview.reversible ? '可在版本记录中撤销。' : '此操作只能通过新建分支回到修改前，不能原地撤销。'}
        修改会影响后续请求，可能降低前缀缓存命中率。原始记录仍保留，后续回复不会自动重写。
      </Note>
      {!!preview.markers && <small>这部分原文不再发送，保留 {preview.markers} 个「[已省略]」标记。</small>}
      {preview.projection && <Note>助手及工具正文修改需要本插件重放。停用后重启 DSH 将恢复原文。</Note>}
      <details className="ce-audit" open={action === 'exclude'}>
        <summary>{action === 'exclude' ? '将排除的内容' : '查看修改前的内容'} · {preview.count} 条</summary>
        {preview.sources.map(r => <pre key={r.seq} className="ce-before ce-diff"><small>#{r.seq} · {r.role} · {num(r.tokens)} tokens</small>
          {r.preview || '无可展示的正文'}</pre>)}
        {preview.count > 30 && <small>仅展示前 30 条，完整编号为 {preview.seqs.map(i => '#' + i).join(' · ')}</small>}
      </details>
      {action !== 'exclude' && <>
        <h4>应用后预览</h4>
        {preview.results.map((r, i) => <pre className="ce-after ce-diff" key={i}><small>{r.type}</small>{r.preview}</pre>)}
        {preview.count > 6 && action !== 'summary' && <small>最多展示前 6 个结果。</small>}
      </>}
    </div>
    <div className="ce-actions"><Btn disabled={busy} onClick={back}>返回检查</Btn>
      <Btn icon="check" look="ce-primary" disabled={busy || running} onClick={submit}>{busy ? '正在保存…' : '确认应用'}</Btn></div>
  </>
}
