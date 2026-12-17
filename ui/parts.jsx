import React from 'react'

const paths = {
  layers: 'M3 7l9-5 9 5-9 5-9-5Zm0 5 9 5 9-5M3 17l9 5 9-5',
  edit: 'M14 5l5 5M4 16 17 3a2 2 0 0 1 3 0l1 1a2 2 0 0 1 0 3L8 20l-5 1 1-5ZM13 21h8',
  close: 'M6 6l12 12M6 18 18 6',
  refresh: 'M20 11a8 8 0 1 0-1 5M20 4v7h-7',
  fork: 'M6 18V7M6 16Q6 12 12 12T18 6M3 4a3 3 0 1 0 6 0 3 3 0 1 0-6 0M15 4a3 3 0 1 0 6 0 3 3 0 1 0-6 0M3 20a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  search: 'M17 17l5 5M3 10a7 7 0 1 0 14 0 7 7 0 1 0-14 0',
  history: 'M3 11a9 9 0 1 1 1 6M3 4v7h7M12 7v5l3 2',
  auto: 'M4 6h4m4 0h8M4 12h10m4 0h2M4 18h2m4 0h10M8 4v4h4V4ZM14 10v4h4v-4ZM6 16v4h4v-4Z',
  user: 'M8 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4 21a8 7 0 0 1 16 0',
  assistant: 'M11 3c1 6 2 8 8 9-6 1-7 3-8 9-1-6-2-8-8-9 6-1 7-3 8-9Zm8 0v5m-2.5-2.5h5',
  tool: 'M8 6l-6 6 6 6m8-12 6 6-6 6M14 4l-4 16',
  system: 'M12 2 4 5v6c0 5 4 9 8 11 4-2 8-6 8-11V5ZM9 12l2 2 4-5',
  context: 'M4 4h16v16H4zM8 9l3 3-3 3m5 0h3',
  developer: 'M5 7h14M8 12h8M10 17h4',
  lock: 'M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2ZM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  summary: 'M5 3h14v18H5ZM8 8h8M8 12h8M8 16h4',
  omitted: 'M3 3l18 18M10 6c5-1 9 2 12 6l-3 4m-3 2C10 20 5 16 2 12l4-5',
  prune: 'M4 4l6 6H4m6 0V4m10 16-6-6h6m-6 0v6',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  back: 'M20 12H4m6-6-6 6 6 6',
  check: 'm4 12 5 5L20 6',
  info: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 11v5m0-9v.5',
  copy: 'M9 9h11v12H9zM6 15H4V3h11v3',
  plus: 'M12 5v14M5 12h14',
}
export function Icon({ name, size = 16 }) {
  return <svg fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"
    width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={paths[name] ?? paths.lock} /></svg>
}

export function Btn({ children, icon, look = '', ...props }) {
  return <button type="button" className={'ce-btn ' + look} {...props}>{icon && <Icon name={icon} />}{children}</button>
}

export function Role({ row }) {
  return <span className={'ce-avatar ce-' + row.kind}><Icon name={row.kind} size={17} /></span>
}

export const num = n => Number(n ?? 0).toLocaleString('zh-CN')
export const date = ms => new Date(ms).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
export function Note({ children, warn }) {
  return <div className={'ce-note' + (warn ? ' ce-warn' : '')}><Icon name="info" /><div>{children}</div></div>
}
