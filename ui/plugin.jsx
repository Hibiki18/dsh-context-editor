import React from 'react'
import { createPortal } from 'react-dom'
import { Editor } from './Editor.jsx'
import { Icon } from './parts.jsx'
import styles from './editor.css'

const name = 'dsh-context-editor'
function Launch({ sessionId, messageId, inline, ctx }) {
  const [open, setOpen] = React.useState(false)
  const title = inline ? '在上下文中查看和编辑' : '打开上下文编辑器'
  return <>
    <button type="button" aria-label={title} title={title} className={'ce-launch' + (inline ? ' ce-inline' : '')}
      onClick={e => { e.stopPropagation(); setOpen(true) }}>
      <Icon name={inline ? 'edit' : 'layers'} size={inline ? 15 : 16} />{!inline && <span>上下文</span>}
    </button>
    {open && createPortal(<Editor key={sessionId} ctx={ctx} sessionId={sessionId} messageId={messageId}
      close={() => setOpen(false)} />, document.body)}
  </>
}

function apply(ctx) {
  ctx.effect(() => {
    const style = document.createElement('style')
    style.textContent = styles
    document.head.append(style)
    return () => style.remove()
  })
  for (const slot of ['conversation.composer.dock', 'conversation.chat.user-actions', 'conversation.chat.assistant-actions']) {
    const inline = !slot.endsWith('.dock')
    ctx.slots.inject(slot, () => ctx.slots.register(
      { name: slot, id: name, order: inline ? 40 : 2, label: '上下文编辑器' },
      props => <Launch {...props} inline={inline} ctx={ctx} />,
    ))
  }
}

export default { name, inject: ['slots'], apply }
