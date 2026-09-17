import fs from "node:fs"
import { Lexer } from "./lexer.ts"
import { TorqueSyntaxError } from "./tokens.ts"
import type { Token } from "./tokens.ts"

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

for (const t of tokens) {
  console.log(t.tt, t.text, t.unit ?? "")
}
