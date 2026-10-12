// Runs the loop blocks over and over.

import type { Interpreter } from "./interpreter.ts"
import { Env } from "./interpreter.ts"
import { isUnitVal } from "./values.ts"
import type { Program } from "./ast.ts"

export interface LoopStats {
  name: string
  hz: number
  deadlineUs: number
  ticks: number
  overruns: number
  totalTickUs: number
  maxTickUs: number
  armedAtMs?: number
  disarmedAtMs?: number
}

export class Scheduler {
  timers: NodeJS.Timeout[] = []
  stats: LoopStats[] = []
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
      const st: LoopStats = {
        name: decl.name, hz: hzV.canon, deadlineUs: deadlineMs * 1000,
        ticks: 0, overruns: 0, totalTickUs: 0, maxTickUs: 0,
        armedAtMs: Date.now(),
      }
      this.stats.push(st)
      let tick = 0
      const t = setInterval(async () => {
        const env = new Env(this.interp.globals)
        env.define("tick", tick)
        console.log("tick!", decl.name, tick)
        tick++
        const t0 = performance.now()
        await this.interp.execStmts(decl.body, env)
        const dt = performance.now() - t0
        st.ticks++
        st.totalTickUs += dt * 1000
        if (dt * 1000 > st.maxTickUs) st.maxTickUs = dt * 1000
        if (dt > deadlineMs) {
          st.overruns++
          console.error(`[overrun] loop '${decl.name}' tick took ${Math.round(dt * 1000)}us (deadline ${Math.round(deadlineMs * 1000)}us)`)
        }
      }, periodMs)
      this.timers.push(t)
    }
  }

  stopAll() {
    for (const t of this.timers) clearInterval(t)
    this.timers = []
    for (const s of this.stats) s.disarmedAtMs = Date.now()
  }

  reportLines(): string[] {
    const lines: string[] = []
    lines.push("── loop report " + "─".repeat(46))
    lines.push(
      [pad("loop", 12), padL("hz", 6), padL("deadline", 10), padL("ticks", 7),
        padL("overruns", 9), padL("max-tick", 10), padL("achieved-hz", 12)].join(" "),
    )
    for (const s of this.stats) {
      let achieved = 0
      if (s.ticks > 1 && s.armedAtMs !== undefined) {
        const wallS = Math.max(((s.disarmedAtMs ?? Date.now()) - s.armedAtMs) / 1000, 1e-6)
        achieved = s.ticks / wallS
      }
      lines.push(
        [
          pad(s.name, 12),
          padL(fmtNum(s.hz), 6),
          padL(Math.round(s.deadlineUs) + "us", 10),
          padL(String(s.ticks), 7),
          padL(String(s.overruns), 9),
          padL(Math.round(s.maxTickUs) + "us", 10),
          padL(fmtNum(achieved), 12),
        ].join(" "),
      )
    }
    lines.push("─".repeat(62))
    return lines
  }

  printReport() {
    for (const line of this.reportLines()) console.log(line)
  }
}

function pad(s: string, n: number): string {
  return s.length >= n ? s : s + " ".repeat(n - s.length)
}
function padL(s: string, n: number): string {
  return s.length >= n ? s : " ".repeat(n - s.length) + s
}
function fmtNum(n: number): string {
  return String(Math.round(n * 100) / 100)
}
