// LLM tool-calling export.
//
// Functions annotated #[tool("description")] are exported as JSON tool
// definitions for the Anthropic API.

import type { Program, FnDecl } from "./ast.ts"

export function collectTools(program: Program): FnDecl[] {
  const out: FnDecl[] = []
  for (const fn of program.fns.values()) {
    if (fn.toolDesc !== undefined) out.push(fn)
  }
  return out
}

export function toolDefinitions(program: Program): Array<Record<string, unknown>> {
  const tools = collectTools(program)
  const defs = tools.map(fn => {
    const properties: Record<string, unknown> = {}
    const required: string[] = []
    for (const p of fn.params) {
      properties[p.name] = { type: "number" }
      required.push(p.name)
    }
    const inputSchema = {
      type: "object",
      properties,
      required,
    }
    return {
      name: fn.name,
      description: fn.toolDesc || "",
      input_schema: inputSchema,   // Anthropic API spelling
    }
  })
  return defs
}
