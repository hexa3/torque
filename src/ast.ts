// AST node definitions for Torque.

export interface Pos { line: number; col: number }

export type Expr =
  | NumLit
  | StrLit
  | BoolLit
  | NilLit
  | Ident
  | TopicRef
  | Unary
  | Binary
  | Call
  | Index
  | Member
  | ArrayLit
  | MapLit

export interface NumLit { pos: Pos;
  kind: "num"
  value: number
  unit?: string          // fused unit suffix (mm, deg, ...) or undefined for plain
}
export interface StrLit  { pos: Pos; kind: "str"; value: string }
export interface BoolLit  { pos: Pos; kind: "bool"; value: boolean }
export interface NilLit  { pos: Pos; kind: "nil" }
export interface Ident  { pos: Pos; kind: "ident"; name: string }
export interface TopicRef  { pos: Pos; kind: "topicref"; path: string }

export interface Unary  { pos: Pos; kind: "unary"; op: "-" | "!"; expr: Expr }
export interface Binary  { pos: Pos; kind: "binary"; op: string; l: Expr; r: Expr }
export interface Call  { pos: Pos; kind: "call"; callee: Expr; args: Expr[] }
export interface Index  { pos: Pos; kind: "index"; obj: Expr; index: Expr }
export interface Member  { pos: Pos; kind: "member"; obj: Expr; name: string }
export interface ArrayLit  { pos: Pos; kind: "arraylit"; items: Expr[] }
export interface MapLit  { pos: Pos; kind: "maplit"; entries: [string, Expr][] }
