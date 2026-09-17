import fs from "node:fs"

// torque - my robot language

const KEYWORDS = new Set([
  "fn", "let", "live", "loop", "topic", "on",
  "if", "else", "while", "for", "in",
  "return", "break", "continue",
  "true", "false", "nil",
])

const file = process.argv[2]
const src = fs.readFileSync(file, "utf8")

// longest first so "mm" wins over "m", "Nm" over "N"
class TorqueSyntaxError extends Error {
  line: number
  col: number
  constructor(msg: string, line: number, col: number) {
    super(msg)
    this.line = line
    this.col = col
  }
}

interface Token {
  type: string
  text: string
  value?: number
  unit?: string
  path?: string
  line: number
  col: number
}

const UNIT_SUFFIXES = [
  "inch", "Nm", "mm", "cm", "km", "ft", "deg", "rad", "rev",
  "ms", "us", "min", "kg", "hz", "m", "in", "s", "g", "N",
]

function isDigit(c: string) {
  return c >= "0" && c <= "9"
}

function isLetter(c: string) {
  return /[A-Za-z_]/.test(c)
}

function isIdentChar(c: string) {
  return /[A-Za-z0-9_]/.test(c)
}

function endsOperand(tokens: Token[]) {
  const last = tokens[tokens.length - 1]
  if (!last) return false
  return last.type === "num" || last.type === "str" || last.type === "ident" ||
    (last.type === "op" && (last.text === ")" || last.text === "]"))
}

function tokenize(src: string) {
  const tokens: Token[] = []
  let i = 0
  let line = 1
  let col = 1

  while (i < src.length) {
    const c = src[i]

    if (c === "\n") {
      line++
      col = 1
      i++
      continue
    }

    if (c === " " || c === "\t" || c === "\r") {
      i++
      col++
      continue
    }

    // comments
    if (c === "/" && src[i + 1] === "/") {
      while (i < src.length && src[i] !== "\n") {
        i++
        col++
      }
      continue
    }

    if (c === "/" && src[i + 1] === "*") {
      i += 2
      col += 2
      while (i < src.length && !(src[i] === "*" && src[i + 1] === "/")) {
        if (src[i] === "\n") {
          line++
          col = 1
        } else {
          col++
        }
        i++
      }
      if (i >= src.length) throw new TorqueSyntaxError("unterminated block comment", line, col)
      i += 2
      col += 2
      continue
    }

    if (isDigit(c) || (c === "." && isDigit(src[i + 1]))) {
      const startCol = col
      let text = ""
      while (i < src.length && (isDigit(src[i]) || src[i] === "_")) {
        text += src[i]
        i++
        col++
      }
      if (src[i] === "." && isDigit(src[i + 1])) {
        text += src[i]
        i++
        col++
        while (i < src.length && (isDigit(src[i]) || src[i] === "_")) {
          text += src[i]
          i++
          col++
        }
      }
      // 1e-3 style
      if (src[i] === "e" || src[i] === "E") {
        let j = 1
        if (src[i + 1] === "+" || src[i + 1] === "-") j = 2
        if (isDigit(src[i + j])) {
          while (j-- > 0) {
            text += src[i]
            i++
            col++
          }
          while (i < src.length && isDigit(src[i])) {
            text += src[i]
            i++
            col++
          }
        }
      }
      // unit right after the number, like 120mm
      let unit: string | undefined = undefined
      if (src[i] === "%") {
        unit = "%"
        i++
        col++
      } else {
        for (const u of UNIT_SUFFIXES) {
          if (src.startsWith(u, i) && !isIdentChar(src[i + u.length] ?? "")) {
            unit = u
            i += u.length
            col += u.length
            break
          }
        }
      }
      tokens.push({ type: "num", text: text, value: parseFloat(text.replace(/_/g, "")), unit: unit, line: line, col: startCol })
      continue
    }

    if (isLetter(c)) {
      const startCol = col
      let text = ""
      while (i < src.length && (isLetter(src[i]) || isDigit(src[i]))) {
        text += src[i]
        i++
        col++
      }
      const type = KEYWORDS.has(text) ? "kw" : "ident"
      tokens.push({ type: type, text: text, line: line, col: startCol })
      continue
    }

    if (c === '"') {
      const startCol = col
      i++
      col++
      let str = ""
      while (i < src.length && src[i] !== '"') {
        if (src[i] === "\\") {
          i++
          col++
          const esc = src[i]
          if (esc === "n") str += "\n"
          else if (esc === "t") str += "\t"
          else str += esc
        } else {
          str += src[i]
        }
        i++
        col++
      }
      if (i >= src.length) throw new TorqueSyntaxError("unterminated string", line, col)
      i++ // closing quote
      col++
      tokens.push({ type: "str", text: str, line: line, col: startCol })
      continue
    }

    // topic names like /arm/joint_state
    // but if the thing before can end a value, its just division
    if (c === "/" && isLetter(src[i + 1] ?? "") && !endsOperand(tokens)) {
      const startCol = col
      let path = ""
      i++
      col++
      while (i < src.length && /[A-Za-z0-9_\/\-]/.test(src[i])) {
        path += src[i]
        i++
        col++
      }
      tokens.push({ type: "topic", text: "/" + path, path: path, line: line, col: startCol })
      continue
    }

    if (c === "#" && src[i + 1] === "[") {
      tokens.push({ type: "anno", text: "#[", line: line, col: col })
      i += 2
      col += 2
      continue
    }

    const twoCharOps = ["->", "==", "!=", "<=", ">=", "+=", "-=", "*=", "/=", "&&", "||"]
    const two = src.slice(i, i + 2)
    if (twoCharOps.includes(two)) {
      tokens.push({ type: "op", text: two, line: line, col: col })
      i += 2
      col += 2
      continue
    }

    if ("+-*/%<>=!(){}[],:.@;".includes(c)) {
      tokens.push({ type: "op", text: c, line: line, col: col })
      i++
      col++
      continue
    }

    throw new TorqueSyntaxError(`unexpected character '${c}'`, line, col)
  }

  return tokens
}

let tokens: Token[] = []
try {
  tokens = tokenize(src)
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
  console.log(t.type, t.text, t.unit ?? "")
}
