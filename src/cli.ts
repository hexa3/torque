// Torque CLI.
//
//   torque run   FILE.tq   execute a program

import { runProgram } from "./runtime.ts"

const args = process.argv.slice(2)
const command = args[0]
const file = args[1]

if (command === "run" && file) {
  const result = await runProgram({ file })
  process.exitCode = result.exitCode
} else {
  console.log("usage: torque run FILE.tq")
}
