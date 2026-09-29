import fs from "node:fs"
import { Lexer } from "./lexer.ts"
import { TorqueSyntaxError } from "./tokens.ts"
import type { Token } from "./tokens.ts"
import { Parser } from "./parser.ts"
import type { Program } from "./ast.ts"
import { Interpreter } from "./interpreter.ts"

// torque - my robot language

const file = process.argv[2]
const src = fs.readFileSync(file, "utf8")

let tokens: Token[] = []
try {
  tokens = new Lexer(src).tokenize()
} catch (e) {
  if (e instanceof TorqueSyntaxError) {
    const lines = src.split("\n")
    console.log(`${file}:${e.line}:${e.col}: ${e.message}`)
    console.log("    " + lines[e.line - 1])
    console.log("    " + " ".repeat(e.col - 1) + "^")
    process.exit(1)
  }
  throw e
}

let program: Program
try {
  program = new Parser(tokens, src).parseProgram()
} catch (e) {
  if (e instanceof TorqueSyntaxError) {
    const lines = src.split("\n")
    console.log(`${file}:${e.line}:${e.col}: ${e.message}`)
    console.log("    " + lines[e.line - 1])
    console.log("    " + " ".repeat(e.col - 1) + "^")
    process.exit(1)
  }
  throw e
}
// console.log(JSON.stringify(program, (_, v) => v instanceof Map ? Object.fromEntries(v) : v, 2))

const interp = new Interpreter(program)
await interp.execTopLevel()
await interp.callMain()
