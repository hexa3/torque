// Static checks run before any Torque program executes.
//
// Loops shouldn't allocate memory while they run. For now this just looks
// for `let x = [...]` in loop bodies.

import type { Program } from "./ast.ts"

export interface LintIssue {
  message: string
  line: number
  col: number
  kind: "error" | "warn"
}

export interface CheckResult {
  errors: LintIssue[]
  warnings: LintIssue[]
}

export function checkProgram(program: Program): CheckResult {
  const errors: LintIssue[] = []
  const warnings: LintIssue[] = []

  for (const loop of program.loops) {
    for (const s of loop.body) {
      if (s.kind === "let" && s.init.kind === "arraylit") {
        errors.push({
          kind: "error",
          message: "dynamic allocation 'array literal' inside armed loop; preallocate outside the loop and assign by index",
          line: s.init.pos.line,
          col: s.init.pos.col,
        })
      }
    }
  }

  return { errors, warnings }
}
