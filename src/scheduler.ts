// Runs the loop blocks over and over.

import type { Interpreter } from "./interpreter.ts"
import { Env } from "./interpreter.ts"
import type { Program } from "./ast.ts"

export class Scheduler {
  timers: NodeJS.Timeout[] = []
  interp: Interpreter
  program: Program

  constructor(interp: Interpreter, program: Program) {
    this.interp = interp
    this.program = program
  }

  armAll() {
    for (const decl of this.program.loops) {
      const t = setInterval(async () => {
        const env = new Env(this.interp.globals)
        await this.interp.execStmts(decl.body, env)
      }, 20)
      this.timers.push(t)
    }
  }

  stopAll() {
    for (const t of this.timers) clearInterval(t)
    this.timers = []
  }
}
