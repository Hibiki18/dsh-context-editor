import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { createEditor } from '../lib/service.js'
import { ASSISTANT_EVENT, assistantProjection, toolProjection, textBlock, textOf } from '../lib/content.js'

if (!process.env.DSH_TEST_RUNTIME) throw new Error('请把 DSH_TEST_RUNTIME 设为已安装 DSH 的运行目录，见 README。')
const host = createRequire(resolve(process.env.DSH_TEST_RUNTIME, 'package.json'))
const { Session, appendPluginRecord } = host('@deepseek-ai/dsh-session-store')
const { checkSessionLog, isAppendSurfaceEvent } = host('@deepseek-ai/dsh-session')
const { createUserMessage, createAssistantMessage, createSystemMessage, createToolResultMessage } = host('@deepseek-ai/dsh-llm')
const { TokenMeter } = host('@deepseek-ai/dsh-token-meter')
const { KNOWN_SESSION_EVENT_TYPES } = host('@deepseek-ai/dsh-session')
const { restoreReleasedV4Artifact, releasedV4SessionFormatCodec } = host('@deepseek-ai/dsh-session-format-v3-to-v4')
const model = { provider: 'local', model: 'synthetic' }
const append = { surfaceOp: 'append' }
const id = 'session-unit-test'

function fixture() {
  let events = []
  const data = {
    getState: () => undefined,
    header: { id }, inheritedEventCount: 0,
    get isEmpty() { return events.length === 0 },
    get seq() { return events.length },
    append: batch => events.push(...batch),
    eventAt: i => events[i], snapshotEvents: (a,b) => events.slice(a,b),
    readEvents: async (a,b) => events.slice(a,b),
  }
  const session = () => Session.fromData(data, { mode: events.length ? 'restore' : 'create', projections: [assistantProjection, toolProjection] })
  const a = { status: 'idle', model: { current: () => model }, session: session(),
    runMaintenance: cb => cb(new AbortController().signal) }
  const ctx = { agents: { get: () => a }, sessions: { flush: async () => true },
    tokenMeter: { estimateMessage: m => TokenMeter.prototype.estimateMessage.call({}, m) } }
  const editor = createEditor(ctx, { Session, appendRecord: appendPluginRecord })
  const run = (name, input = {}) => editor.run(name, { sessionId: id, revision: a.session.seq, ...input })
  const write = (action, seqs, extra = {}) => run('apply', { action, seqs, ...extra })
  const undo = async () => write('restore', [], { version: (await run('snapshot')).history[0].id })
  const add = (type, data) => a.session.append(type, data, append).seq
  const user = (text, kind = 'user') => add('user/message', createUserMessage({ content: [textBlock(text)], source: { kind } }))
  const assistant = content => add('assistant/message', { turn:1, step:1, stream:[],
    message: createAssistantMessage({ content, source: { ...model, replayState: { response: {}, blocks: [] } } }) })
  const tool = (callId, text) => add('tool/result', { turn:1, step:1,
    message: createToolResultMessage({ callId, isError:false, content: [textBlock(text)] }) })
  const replay = (enabled = true) => {
    events = [...checkSessionLog(id, undefined, JSON.parse(JSON.stringify(events)), 0, 'snapshot').events]
    a.session = enabled ? session() : Session.fromData(data, { mode: 'restore', projections: [] })
    return a.session.deriveMessages()
  }
  const messages = () => a.session.deriveMessages()
  return { run, write, undo, user, assistant, tool, add, replay, messages, a, ctx, data, editor }
}

test('真实 DSH 会话：改写和恢复用户正文，重放时保留人类可见的原文', async () => {
  const f = fixture()
  const seq = f.user('v1')
  f.assistant([textBlock('reply')])
  await f.write('edit',[seq],{text:'v2'})
  assert.deepEqual(f.replay().map(textOf),['v2','reply'])
  assert.equal(f.data.snapshotEvents().filter(isAppendSurfaceEvent).length, 2)
  assert.equal(f.data.eventAt(seq).data.content[0].text, 'v1')
  assert.equal((await f.run('snapshot')).rows[0].previousIds[0], f.data.eventAt(seq).data.id)
  const detail = await f.run('detail', {seq:(await f.run('snapshot')).rows[0].seq})
  assert.equal(detail.text,'v2')
  await assert.rejects(f.run('detail',{seq}), /已有变化/)
  await f.undo()
  assert.deepEqual(f.replay().map(textOf),['v1','reply'])
})

test('多次改写后可直接还原至早期版本，其余内容保持不变',async()=>{
  const f = fixture()
  const seq=f.user('v1')
  f.user('tail')
  await f.write('edit',[seq],{text:'v2'})
  const {history,rows}=await f.run('snapshot')
  await f.write('edit',[rows[0].seq],{text:'v3'})
  const earlier=(await f.run('snapshot')).history.at(-1)
  assert.ok(earlier.canUndo && earlier.superseded)
  await f.write('restore',[],{version:history[0].id})
  assert.deepEqual(f.replay().map(textOf),['v1','tail'])
})

test('助手投影保留身份，清掉过时重放信息，支持反复编辑、恢复和缺少插件时重放', async () => {
  const f = fixture()
  f.user('q')
  const i = f.assistant([{type:'reasoning',text:'internal'},textBlock('a')])
  const old = f.messages()[1]
  await f.write('edit',[i],{text:'b'})
  await f.write('edit',[i],{text:'c'})
  const changed = f.replay()[1]
  assert.equal(changed.id,old.id)
  assert.equal(changed.role,'assistant')
  assert.ok(Object.isFrozen(changed.content[0]))
  assert.deepEqual(changed.content,[textBlock('c')])
  assert.equal(changed.source.replayState,undefined)
  assert.ok(f.data.snapshotEvents().some(e=>e.type===ASSISTANT_EVENT && e.ignorable))
  await f.undo()
  assert.equal(textOf(f.replay()[1]),'b')
  assert.equal(textOf(f.replay(false)[1]),'a')
  assert.equal(textOf(f.replay()[1]),'b')
})

test('系统与环境快照不参与摘要，排除后不向模型发送空节点', async () => {
  const f = fixture()
  const sys = f.add('system/message',{turn:1,step:1,message:createSystemMessage('system')})
  const u = f.user('q')
  const env = f.user('env','runtime-context')
  const a = f.assistant([textBlock('a')])
  await assert.rejects(f.write('exclude',[sys]),/不能/)
  await assert.rejects(f.write('edit',[env],{text:'x'}),/可编辑/)
  const before = f.data.seq
  await f.write('summary',[u,a],{text:'摘要'})
  assert.deepEqual(f.replay().map(textOf),['system','[已省略]','env','摘要'])
  assert.equal((await f.run('snapshot')).history[0].forkAt, before - 1)
  const end = (await f.run('snapshot')).rows.at(-1).seq
  await f.write('exclude',[end])
  assert.deepEqual(f.replay().map(textOf),['system','[已省略]','env','[已省略]'])
  await f.undo()
  assert.deepEqual(f.replay().map(textOf),['system','[已省略]','env','摘要'])
})

test('并行工具输出批量精简、还原，排除一个结果时覆盖同组请求与所有结果',async()=>{
  const f = fixture()
  f.user('task')
  const calls = ['a','b'].map(id=>({ type:'tool-call', name:'read', arguments:'{}', id }))
  const a=f.assistant(calls)
  const original='x'.repeat(3000)
  const b=f.tool('a',original), c=f.tool('b',original)
  const old = f.messages()
  await f.write('prune',[b,c],{limit:256})
  assert.deepEqual(f.replay().slice(2).map(m=>m.toolCallId),['a','b'])
  assert.ok(f.messages().slice(2).every(m=>textOf(m).length<=256))
  await f.undo()
  assert.deepEqual(f.replay(),old)
  const ids = (await f.run('snapshot')).rows.map(r=>r.seq)
  const preview = await f.run('preview',{action:'exclude',seqs:[ids.at(-1)]})
  assert.deepEqual(preview.seqs,[a,...ids.slice(2)])
  assert.equal(preview.added,2)
  assert.equal(preview.reversible,false)
  await f.write('exclude',[ids.at(-1)])
  assert.deepEqual(f.replay().map(textOf),['task','[已省略]'])
})

test('拒绝过期修订、非空闲会话、重复选择、缺失消息和跳过中间对话的摘要',async()=>{
  const f=fixture()
  const u=f.user('one'), mid=f.user('two'), end=f.user('three')
  const seq=f.data.seq
  await assert.rejects(f.write('edit',[u],{revision:0,text:'x'}),/已有变化/)
  await assert.rejects(f.write('exclude',[mid,mid]),/重复/)
  await assert.rejects(f.write('exclude',[77]),/已有变化/)
  await assert.rejects(f.write('summary',[u,end],{text:'x'}),/连续/)
  f.a.status='running'
  await assert.rejects(f.write('exclude',[u]),/正在运行/)
  assert.equal(f.data.seq,seq)
})

test('写入受空闲锁和会话身份保护，保存异常明确提示已在内存生效',async()=>{
  const f=fixture()
  const seq=f.user('before')
  const lock=f.a.runMaintenance
  f.a.runMaintenance=()=>{throw Error('busy')}
  await assert.rejects(f.write('edit',[seq],{text:'after'}),/其他任务/)
  f.a.runMaintenance=lock
  f.ctx.sessions.flush=async()=>{throw Error('storage unavailable')}
  const result=await f.write('edit',[seq],{text:'after'})
  assert.match(result.warning,/磁盘失败/)
  assert.equal(textOf(f.messages()[0]),'after')
})

test('V4 真实存储编解码约束：关闭轮次后编辑、精简、跨运行环境摘要、撤销与排除', async () => {
  const f = fixture()
  const header = { id, createdAt: 100, delegationDepth: 0, isSeeded: false, version: 4 }
  const position = { turn: 1, step: 1 }
  const validate = () => {
    const events = f.data.snapshotEvents()
    for (const event of events) releasedV4SessionFormatCodec.encodeEvent(event)
    restoreReleasedV4Artifact({ header, events, inheritedEventCount: 0 }, KNOWN_SESSION_EVENT_TYPES)
  }
  const s = f.a.session
  s.append('turn/start', { turn: 1 })
  s.append('step/start', position)
  const user = f.user('系统迁移')
  f.user('不允许发送的环境资料', 'runtime-context')
  const assistant = f.assistant([textBlock('开始测试'), { type:'tool-call', id:'A', name:'check', arguments:'{}' }])
  s.append('tool/call', { ...position, callId:'A', name:'check', arguments:'{}' })
  const tool = f.tool('A','日志'.repeat(600))
  s.append('step/end', position)
  s.append('turn/end', { turn: 1, reason: { kind: 'completed' } })
  validate()
  await f.write('edit', [user], { text:'开始正式迁移' })
  await f.write('edit', [assistant], { text:'检查中' })
  await f.write('prune', [tool], { limit: 150 })
  validate()
  await f.undo()
  const changed = (await f.run('snapshot')).rows[0].seq
  await f.write('summary', [changed, assistant], { text:'已检查' })
  validate()
  const summary = (await f.run('snapshot')).rows.at(-1).seq
  await f.write('exclude', [summary])
  validate()
  await f.undo()
  validate()
  assert.deepEqual(f.replay().map(textOf), ['[已省略]', '不允许发送的环境资料', '已检查'])
})

test('AI 摘要需确认选区及模型，去掉推理、环境与未选消息，生成不自动应用',async()=>{
  const f=fixture()
  f.user('outside')
  const u=f.user('input')
  f.user('secret env','runtime-context')
  const a=f.assistant([{type:'reasoning',text:'hidden'},textBlock('answer')])
  const seqs=[u,a]
  const revision=f.data.seq
  let calls=0
  f.ctx.llm={async *stream(opts){
    calls++
    assert.equal(opts.tools,undefined)
    assert.equal(opts.messages.length,1)
    assert.doesNotMatch(JSON.stringify(opts.messages),/secret|outside|hidden/)
    assert.equal(opts.purpose,'compaction')
    yield {type:'reasoning-delta',index:0,text:'skip'}
    yield {type:'text-delta',index:1,text:'a'}
    yield {type:'block-end',index:1,block:textBlock('draft')}
    yield {type:'finish',reason:{kind:'stop'}}
  }}
  const review=await f.run('review',{seqs})
  assert.deepEqual(review.contents.map(x=>x.text),['input','answer'])
  await assert.rejects(f.run('summarize',{seqs}),/确认/)
  const approved=review.digest
  f.a.model.current=()=>({...model,model:'other'})
  await assert.rejects(f.run('summarize',{seqs,approved}),/确认/)
  f.a.model.current=()=>model
  await assert.rejects(f.run('summarize',{seqs:[u],approved}),/确认/)
  assert.equal(calls,0)
  assert.deepEqual(await f.run('summarize',{seqs,approved}),{text:'draft',capped:false})
  assert.equal(calls,1)
  assert.equal(f.data.seq,revision)
  f.ctx.llm={async *stream(){yield {type:'finish',reason:{kind:'error'}}}}
  await assert.rejects(f.run('summarize',{seqs,approved}),/未返回/)
})

test('自动精简仅处理开启后的新结果，保留最近结果，手工撤销后不再重复处理',async()=>{
  const f=fixture()
  const long='x'.repeat(800)
  const result=id=>{
    f.assistant([{type:'tool-call',name:'mock',arguments:'{}',id}])
    f.tool(id,long)
  }
  result('old')
  await f.run('auto',{enabled:true,limit:200,keep:1})
  result('a')
  result('b')
  f.a.status='running'
  const seq=f.data.seq
  await f.editor.onIdle(f.a)
  assert.equal(f.data.seq,seq)
  f.a.status='idle'
  await f.editor.onIdle(f.a)
  const lens=()=>f.messages().filter(m=>m.role==='tool').map(m=>textOf(m).length)
  assert.deepEqual(lens(),[800,200,800])
  await f.undo()
  await f.editor.onIdle(f.a)
  assert.deepEqual(lens(),[800,800,800])
  await f.run('auto',{enabled:false})
  result('c')
  await f.editor.onIdle(f.a)
  assert.deepEqual(lens(),[800,800,800,800])
})

test('没有独立投影支持时用户编辑仍可用，工具及助手编辑不能落入不兼容的事件路径',async()=>{
  const f=fixture()
  const user=f.user('one')
  const a=f.assistant([textBlock('a')])
  const tool=f.tool('t','x'.repeat(500))
  const editor=createEditor(f.ctx)
  const apply=(action,seq)=>editor.run('apply',{sessionId:id,revision:f.data.seq,action,seqs:[seq],text:'new',limit:200})
  await assert.rejects(apply('edit',a),/可编辑/)
  await assert.rejects(apply('prune',tool),/投影/)
  await apply('edit',user)
  assert.equal(textOf(f.messages()[0]),'new')
})
