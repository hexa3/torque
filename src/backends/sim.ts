// SimBackend: pure-software stand-in for the 3-DOF arm.
//
// Model: each joint slews toward its commanded target at a bounded rate
// (first-order-ish point follower). This gives control loops something
// genuinely dynamic to chase: commands do not take effect instantly and
// overshooting controllers will visibly oscillate.

import type { Backend } from "./backend.ts"
import { vec3, isVec3, isUnitVal, rawUnitVal, type TorqueValue, type Vec3Val } from "../values.ts"

interface Joint {
  angle: number   // radians
  target: number  // radians
}

const SLEW_RAD_S = Math.PI * 0.9 // rad/s max joint speed (~162 deg/s)

export class SimBackend implements Backend {
  readonly kind = "sim"
  private joints: Joint[] = [
    { angle: 0, target: 0 },
    { angle: 0, target: 0 },
    { angle: 0, target: 0 },
  ]
  private lastAdvanceUs = 0
  private startedAtUs = 0

  async start(): Promise<void> {
    this.startedAtUs = nowUs()
    this.lastAdvanceUs = this.startedAtUs
  }

  async stop(): Promise<void> {}

  read(channel: string): TorqueValue {
    this.advance()
    if (channel === "angles") return this.anglesVec()
    if (/^angle[0-2]$/.test(channel)) {
      const i = Number(channel.slice(5))
      return this.jointAngle(i)
    }
    throw new Error(`sim backend: unknown read channel '${channel}' (try "angles")`)
  }

  write(channel: string, value: TorqueValue): void {
    if (channel !== "targets") {
      throw new Error(`sim backend: unknown write channel '${channel}' (try "targets")`)
    }
    let v: Vec3Val
    if (isVec3(value)) {
      v = value
    } else if (Array.isArray(value) && value.length === 3 && value.every(isUnitVal)) {
      v = vec3(value[0], value[1], value[2])
    } else {
      throw new Error('sim backend: write("targets", ...) expects a Vec3 of Angles')
    }
    for (const c of [v.x, v.y, v.z]) {
      if (!isUnitVal(c) || c.key !== "A1") {
        throw new Error('sim backend: write("targets", ...) expects a Vec3 of Angles')
      }
    }
    this.advance()
    this.joints[0].target = clampRad(v.x.canon)
    this.joints[1].target = clampRad(v.y.canon)
    this.joints[2].target = clampRad(v.z.canon)
  }

  /** Move joints toward targets by as much as wall-clock time allows. */
  private advance() {
    const t = nowUs()
    let dtS = (t - this.lastAdvanceUs) / 1e6
    this.lastAdvanceUs = t
    if (dtS <= 0) return
    if (dtS > 0.25) dtS = 0.25 // cap catch-up after long pauses
    for (const j of this.joints) {
      const delta = j.target - j.angle
      const step = Math.sign(delta) * Math.min(Math.abs(delta), SLEW_RAD_S * dtS)
      j.angle += step
    }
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

function clampRad(r: number): number {
  const lim = Math.PI
  return Math.max(-lim, Math.min(lim, r))
}

function nowUs(): number {
  return performance.now() * 1000
}
