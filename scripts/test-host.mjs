import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'

const entry = resolve('test/host.integration.js')
const env = { ...process.env }
let exe = process.execPath
if (!env.DSH_TEST_RUNTIME) {
  const desktop = [env.LOCALAPPDATA, join(homedir(), 'AppData', 'Local')].filter(Boolean)
    .map(dir => join(dir, 'Programs', 'DeepSeek Harness'))
    .find(dir => existsSync(join(dir, 'resources', 'app.asar')) && existsSync(join(dir, 'DeepSeek Harness.exe')))
  if (!desktop) throw new Error('未找到桌面安装目录，请将 DSH_TEST_RUNTIME 指向含有 DSH node_modules 的运行目录。')
  // 由桌面安装的 Node 模式只读加载 app.asar，避免额外解包或引入第二套依赖。
  exe = join(desktop, 'DeepSeek Harness.exe')
  env.ELECTRON_RUN_AS_NODE = '1'
  env.DSH_TEST_RUNTIME = join(desktop, 'resources', 'app.asar', 'dsh')
}
const result = spawnSync(exe, [entry], { env, encoding: 'utf8', windowsHide: true })
if (result.error) throw result.error
process.stdout.write(result.stdout)
process.stderr.write(result.stderr)
process.exitCode = result.status ?? 1
