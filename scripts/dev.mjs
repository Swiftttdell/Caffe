import { spawn } from 'node:child_process'

const children = [
  spawn(process.execPath, ['--env-file-if-exists=.env', 'server/index.js'], {
    stdio: 'inherit',
  }),
  spawn(process.execPath, ['./node_modules/vite/bin/vite.js', ...process.argv.slice(2)], {
    stdio: 'inherit',
  }),
]

let stopping = false
const stop = signal => {
  if (stopping) return
  stopping = true
  for (const child of children) {
    if (!child.killed) child.kill(signal)
  }
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => stop(signal))
}

for (const child of children) {
  child.on('exit', code => {
    if (!stopping) {
      stop('SIGTERM')
      process.exitCode = code || 1
    }
  })
}
