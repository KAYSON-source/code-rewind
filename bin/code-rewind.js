#!/usr/bin/env node
const [major, minor] = process.versions.node.split('.').map(Number)
if (major < 18 || (major === 18 && minor < 3)) {
  process.stderr.write(`code-rewind needs Node.js 18.3 or newer. You have ${process.versions.node}.\n`)
  process.exit(1)
}

import('../src/cli.js')
  .then(({ main }) => main())
  .then((code) => {
    process.exitCode = code
  })
  .catch((err) => {
    process.stderr.write(`code-rewind failed: ${err?.stack ?? err}\n`)
    process.exitCode = 1
  })
