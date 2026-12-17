import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  changeText, shorten, textBlock, visible, copyUser, SUMMARY, MAX_TEXT, assistantProjection, toolProjection, inputText,
} from '../lib/content.js'

test('保留文本首尾且不能截断代理对', () => {
  const value = '开头' + '🎧测试🍎'.repeat(80) + '末尾'
  for (let i = 128; i < 320; i++) {
    const cut = shorten(value, i)
    assert.ok(cut.length <= i)
    assert.ok(cut.startsWith('开头') && cut.endsWith('末尾') && cut.isWellFormed())
    assert.match(cut, /中间输出已精简/)
  }
  assert.equal(shorten('小段', 500), '小段')
})

test('正文校验允许代码块的空格，拒绝空消息和超大正文', () => {
  assert.equal(inputText('  foo\n'), '  foo\n')
  for (const v of [null, 0, '\t\n', 'a'.repeat(MAX_TEXT + 1)]) assert.throws(() => inputText(v))
})

test('编辑保留附件、移除旧助手重放签名，视图不暴露推理和文件内容', () => {
  const file = { type: 'file', attachment: { name: 'doc', secret: 'file-body' } }
  const image = { type: 'image', attachment: { secret: 'private-image' } }
  const msg = { id:'1', role:'user', source:{kind:'user'}, content:[file, textBlock('old'),image] }
  const next = changeText(msg, 'new')
  assert.notEqual(next.id, msg.id)
  assert.deepEqual(next.content, [file, textBlock('new'), image])
  assert.doesNotMatch(visible(next), /file-body|private-image/)
  const call = { type:'tool-call', id:'call', name:'read_file', arguments:'{}' }
  const ai = { id:'a', role:'assistant', source:{kind:'model',provider:'x',model:'y',replayState:{data:'signature'}},
    content:[{type:'reasoning',text:'hidden'}, textBlock('old'),call] }
  const changed = changeText(ai,'new')
  assert.equal(changed.id, ai.id)
  assert.equal(changed.source.replayState, undefined)
  assert.deepEqual(changed.content,[textBlock('new'), call])
  assert.doesNotMatch(visible(ai),/hidden|signature/)
  assert.equal(copyUser({...msg, source:{kind:'compact-checkpoint',compactionId:'z'}}).source.kind, SUMMARY)
})

test('遇到非本插件有效投影、越界、重复目标时不更改任何消息', () => {
  const m={id:'tool',role:'tool',toolCallId:'x',source:{kind:'tool',callId:'x'},content:[textBlock('original')]}
  const context={nodes:[0], baseSeq:0, events:[{type:'tool/result',data:{message:m}}],messages:new Map()}
  const d={target:0,messageId:'tool',text:'short'}
  const project = (entries, ignorable=true) => toolProjection.project({data:{entries},seq:1,ignorable},context)
  for (const bad of [null,[],[d,d],[{...d,target:1}],[{...d,messageId:'other'}],[{...d,text:'  '}]]) {
    assert.equal(project(bad).size,0)
  }
  assert.equal(project([d],false).size,0)
  assert.equal(assistantProjection.project({data:d,seq:1,ignorable:true},context).size,0)
  const good=project([d]).get(0)
  assert.equal(good.content[0].text,'short')
  assert.equal(good.toolCallId,m.toolCallId)
  assert.ok(Object.isFrozen(good))
  assert.equal(m.content[0].text,'original')
})

test('工具结果恢复时保留已经卸载的图片，不会重新附加原图', () => {
  const image={type:'image',attachment:{id:'image'}}
  const m={id:'t',role:'tool',content:[textBlock('raw'),image]}
  const current={...m,content:[textBlock('short'),{...image,offloaded:true}]}
  const context={nodes:[0],baseSeq:0,events:[{type:'tool/result',data:{message:m}}],messages:new Map([[0,current]])}
  const restored=toolProjection.project({ignorable:true,seq:2,data:{entries:[{target:0,messageId:'t',text:null}]}},context).get(0)
  assert.equal(restored.content[1].offloaded,true)
  assert.equal(restored.content[0].text,'raw')
})
