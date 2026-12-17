import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { Readable } from 'node:stream'
import { EventEmitter } from 'node:events'
import { handlerFor, localOwner, PREFIX } from '../lib/http.js'
import { EditorError } from '../lib/content.js'

const host = '127.0.0.1:8080'
const token = 'dsh-auth-' + createHash('sha256').update(host).digest('base64url')
const cookie = token + '=v2.abc.def'
const owner = { principal: { kind: 'owner' }, signal: new AbortController().signal }
const headers = { host, cookie, origin:'http://' + host, 'sec-fetch-site':'same-origin', 'content-type':'application/json' }

test('只接受宿主鉴权通过的本机桌面或 Web 浏览器', () => {
  assert.ok(localOwner({headers}, owner))
  assert.ok(localOwner({headers:{...headers,cookie:token+'=v1.abc.def'}}, owner))
  assert.ok(localOwner({headers:{host, cookie:'dsh-desktop-session='+'a'.repeat(43),referer:'dsh-app://app/'}}, owner))
  assert.equal(localOwner({headers}), false)
  assert.equal(localOwner({headers}, {...owner,signal:AbortSignal.abort()}),false)
  assert.equal(localOwner({headers}, {principal:{kind:'guest'}}),false)
  for(const override of [
    {host:'192.0.2.1'}, {host:'localhost.evil'}, {cookie:''}, {authorization:'Bearer dummy'},
    {cookie:cookie+'; '+cookie}, {cookie:'device=123'}, {cookie:'dsh-desktop-session=foo'},
    {origin:'null'}, {origin:'http://localhost:8081'}, {'sec-fetch-site':'cross-site'},
    {referer:'http://attacker.invalid/foo'}, {referer:'dsh-app://app/'}, {origin:'http://a@'+host},
  ]) assert.equal(localOwner({headers:{...headers,...override}},owner),false)
})

async function invoke({ body='{}', method='POST', extra={}, endpoint='snapshot', peer=owner, fail } = {}) {
  const req = Object.assign(Readable.from([Buffer.from(body)]),{headers:{...headers,...extra},method,url:PREFIX+'/'+endpoint})
  const res=Object.assign(new EventEmitter(),{writeHead(code,values){this.status=code;this.headers=values},end(text){this.body=JSON.parse(text)}})
  const editor={async run(name,input){if(fail)throw fail;return {name,input}}}
  await handlerFor(editor,new AbortController().signal)(req,res,peer)
  return res
}

test('接口禁止跨站请求、未知路径、超限和非 JSON 写入',async()=>{
  for(const [opts,code] of [[{method:'GET'},405],[{body:'['},400],[{body:'[]'},400],
    [{endpoint:'bad'},404],[{extra:{'content-type':'text/plain'}},415],
    [{extra:{'content-length':'6000000'}},413],[{body:'x'.repeat(4200000)},413],
    [{extra:{origin:'https://example.invalid'}},403]]) assert.equal((await invoke(opts)).status,code)
  const res=await invoke({body:'{"sessionId":"abc"}'})
  assert.equal(res.status,200)
  assert.equal(res.headers['Cache-Control'],'no-store')
  assert.equal(res.body.input.sessionId,'abc')
})

test('预期错误保留提示，意外错误不向前端泄露内部信息',async()=>{
  const conflict=await invoke({fail:new EditorError('会话已变化',409)})
  assert.equal(conflict.status,409)
  assert.equal(conflict.body.error,'会话已变化')
  const res=await invoke({fail:new Error('private')})
  assert.equal(res.status,500)
  assert.doesNotMatch(res.body.error,/private/)
})
