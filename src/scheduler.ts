// Runs the loop blocks over and over.

import type { Interpreter } from "./interpreter.ts"
import { Env } from "./interpreter.ts"
import { isUnitVal } from "./values.ts"
import type { Program } from "./ast.ts"

export class Scheduler {
  timers: NodeJS.Timeout[] = []
  interp: Interpreter
  program: Program

  constructor(interp: Interpreter, program: Program) {
    this.interp = interp
    this.program = program
  }

  async armAll() {
    for (const decl of this.program.loops) {
      const hzV = await this.interp.evalExpr(decl.freqExpr, this.interp.globals)
      if (!isUnitVal(hzV) || hzV.key !== "T-1") {
        throw new Error(`loop '${decl.name}': frequency must look like 50hz`)
      }
      const periodMs = 1000 / hzV.canon
      let tick = 0
      const t = setInterval(async () => {
        const env = new Env(this.interp.globals)
        env.define("tick", tick)
        console.log("tick!", decl.name, tick)
        tick++
        await this.interp.execStmts(decl.body, env)
      }, periodMs)
      this.timers.push(t)
    }
  }

  stopAll() {
    for (const t of this.timers) clearInterval(t)
    this.timers = []
  }
}
