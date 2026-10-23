// Torque CLI.
//
//   torque run   FILE.tq [options]   execute a program
//
// Options for `run`:
//   --for DUR              hard wall-clock cap (e.g. 2s, 500ms)
//   --quiet                suppress the final loop report

import { runProgram } from "./runtime.ts"

function usage(exitCode: number): never {
  console.log(`Torque — real-time robotics control language

usage:
  torque run FILE.tq [--for 2s] [--quiet]`)
  process.exit(exitCode)
}

interface ParsedArgs {
  command: string
  file?: string
  forSeconds?: number
  quiet: boolean
}

const args = process.argv.slice(2)
const command = args[0]

if (!command || command === "-h" || command === "--help" || command === "help") usage(0)

const opts: ParsedArgs = { command, quiet: false }

for (let i = 1; i < args.length; i++) {
  const a = args[i]
  if (a === "--for") {
    const v = args[++i]
    const m = /^([\d.]+)(ms|us|s|m)?$/.exec(v ?? "")
    if (!m) { console.error(`bad --for duration '${v}'`); process.exit(1) }
    const n = Number(m[1])
    const mult = m[2] === "ms" ? 1e-3 : m[2] === "us" ? 1e-6 : m[2] === "m" ? 60 : 1
    opts.forSeconds = n * mult
  } else if (a === "--quiet" || a === "-q") {
    opts.quiet = true
  } else if (a.startsWith("--")) {
    console.error(`unknown option '${a}'`)
    process.exit(1)
  } else {
    if (opts.file !== undefined) { console.error("unexpected extra argument"); process.exit(1) }
    opts.file = a
  }
}

if (opts.file === undefined && command !== "help") {
  console.error("missing FILE argument")
  usage(1)
}

async function main() {
  switch (command) {
    case "run": {
      const result = await runProgram({
        file: opts.file!,
        forSeconds: opts.forSeconds,
        quietReport: opts.quiet,
      })
      process.exitCode = result.exitCode
      break
    }
    default:
      console.error(`unknown command '${command}'`)
      usage(1)
  }
}

void main()
