import { build } from 'esbuild'

// React 使用宿主提供的实例，避免重复打包造成 Hooks 失效。
await build({
  entryPoints: ['ui/plugin.jsx'],
  outfile: 'client.js',
  charset: 'utf8',
  bundle: true,
  format: 'cjs',
  target: ['chrome120'],
  external: ['react', 'react-dom'],
  loader: { '.css': 'text' },
  legalComments: 'none',
  banner: { js: 'window.__ModuleLoader__.load({ id: "dsh-context-editor", factory(require) { const module = { exports: {} };' },
  footer: { js: 'return module.exports.default; } });' },
})
