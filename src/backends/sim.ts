// SimBackend: pure-software stand-in for the 3-DOF arm.

import type { Backend } from "./backend.ts"
import { vec3, rawUnitVal, type TorqueValue, type Vec3Val } from "../values.ts"

interface Joint {
  angle: number   // radians
  target: number  // radians
}

export class SimBackend implements Backend {
  readonly kind = "sim"
  private joints: Joint[] = [
    { angle: 0, target: 0 },
    { angle: 0, target: 0 },
    { angle: 0, target: 0 },
  ]

  async start(): Promise<void> {}

  async stop(): Promise<void> {}

  read(channel: string): TorqueValue {
    if (channel === "angles") return this.anglesVec()
    throw new Error(`sim backend: unknown read channel '${channel}' (try "angles")`)
  }

  write(channel: string, value: TorqueValue): void {
    if (channel !== "targets") {
      throw new Error(`sim backend: unknown write channel '${channel}' (try "targets")`)
    }
    const v = value as Vec3Val
    this.joints[0].angle = v.x.canon
    this.joints[1].angle = v.y.canon
    this.joints[2].angle = v.z.canon
  }

  private jointAngle(i: number): TorqueValue {
    return rawUnitVal(this.joints[i].angle, { A: 1 })
  }

  private anglesVec(): Vec3Val {
    return vec3(
      this.jointAngle(0),
      this.jointAngle(1),
      this.jointAngle(2),
    )
  }
}
