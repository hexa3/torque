// Runtime value model for Torque.
//
// Scalars are plain JS numbers (dimensionless). Unit-typed quantities are
// UnitVal.

import { formatUnitVal, trimNum, UNITS, describeDims, makeUnitVal, rawUnitVal, dimsKey, mulDims, divDims } from "./units.ts"
import type { UnitVal, DimMap } from "./units.ts"

export type TorqueValue =
  | number | boolean | string | null
  | UnitVal
  | TorqueValue[] | Map<string, TorqueValue>

export function formatVal(v: unknown): string {
  if (typeof v === "number") return trimNum(v)
  if (typeof v === "boolean") return v ? "true" : "false"
  if (v === null || v === undefined) return "nil"
  if (typeof v === "string") return v
  if (isUnitVal(v)) return formatUnitVal(v)
  if (Array.isArray(v)) return "[" + v.map(formatVal).join(", ") + "]"
  if (v instanceof Map) {
    return "{" + [...v.entries()].map(([k, val]) => `${k}: ${formatVal(val)}`).join(", ") + "}"
  }
  return String(v)
}

// ---------- type predicates ----------

export function isUnitVal(v: unknown): v is UnitVal {
  return typeof v === "object" && v !== null && "canon" in (v as object) && "key" in (v as object)
}

export { makeUnitVal, rawUnitVal, formatUnitVal, trimNum } from "./units.ts"
