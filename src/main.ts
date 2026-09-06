import fs from "node:fs"

// torque - my robot language
const src = fs.readFileSync("examples/test.tq", "utf8")

console.log(src)
