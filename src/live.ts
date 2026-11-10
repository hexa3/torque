// Live tuning: change `live` variables while loops are running.

import { createInterface } from "node:readline"
import type { Interpreter } from "./interpreter.ts"
import { formatVal } from "./values.ts"

export class LiveTuner {
  private rl: ReturnType<typeof createInterface> | null = null
  private interp: Interpreter

  constructor(interp: Interpreter) {
    this.interp = interp
  }

  startRepl() {
    if (this.rl !== null) return
    this.rl = createInterface({ input: process.stdin, terminal: false })
    this.rl.on("line", line => {
      this.handleLine(line)
    })
  }

  handleLine(line: string): void {
    const text = line.trim()
    if (!text) return
    const setM = /^set\s+(\w+)\s+(.+)$/.exec(text)
    if (setM) {
      const v = Number(setM[2])
      this.interp.globals.setExisting(setM[1], v)
      console.log(`[repl] ${setM[1]} = ${formatVal(v)}`)
      return
    }
    console.log(`[repl] unknown command: ${text}`)
  }
}
