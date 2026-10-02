import fs from "node:fs"
import { TorqueSyntaxError, formatError } from "./tokens.ts"
import { parseSource } from "./front.ts"
import type { Program } from "./ast.ts"
import { Interpreter, registerUnitNames } from "./interpreter.ts"
import { UNITS } from "./units.ts"
import { installBuiltins, installGeometry } from "./builtins.ts"

// torque - my robot language

const file = process.argv[2]
const src = fs.readFileSync(file, "utf8")

let program: Program
try {
  program = parseSource(src)
} catch (e) {
  if (e instanceof TorqueSyntaxError) {
    console.error(formatError(e, file))
    process.exit(1)
  }
  throw e
}

const interp = new Interpreter(program)
registerUnitNames(Object.keys(UNITS))
installBuiltins(interp)
installGeometry(interp)
try {
  await interp.execTopLevel()
  await interp.callMain()
} catch (e) {
  console.error((e as Error).message)
  process.exit(1)
}
