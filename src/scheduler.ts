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
      let deadlineMs = periodMs * 0.5 // default: half the period
      if (decl.deadlineExpr) {
        const dV = await this.interp.evalExpr(decl.deadlineExpr, this.interp.globals)
        if (!isUnitVal(dV) || dV.key !== "T1") {
          throw new Error(`loop '${decl.name}': deadline must be a Duration like 2ms`)
        }
        deadlineMs = dV.canon * 1000
      }
      let tick = 0
      const t = setInterval(async () => {
        const env = new Env(this.interp.globals)
        env.define("tick", tick)
        console.log("tick!", decl.name, tick)
        tick++
        const t0 = performance.now()
        await this.interp.execStmts(decl.body, env)
        const dt = performance.now() - t0
        if (dt > deadlineMs) {
          console.error(`[overrun] loop '${decl.name}' tick took ${Math.round(dt * 1000)}us (deadline ${Math.round(deadlineMs * 1000)}us)`)
        }
      }, periodMs)
      this.timers.push(t)
    }
  }

  stopAll() {
    for (const t of this.timers) clearInterval(t)
    this.timers = []
  }
}
