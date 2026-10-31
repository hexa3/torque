// SerialBackend: drives a real (or virtual) serial port with the
// Torque/PCA9685 line protocol:
//
//   -> "T <channel> <pulse_us>\n"   command servo pulse on PCA9685 channel
//   <- "A <channel> <angle_cdeg>\n" optional feedback (centi-degrees)
//
// Angles map to pulses over [-90deg, +90deg] -> [500us, 2500us].

import fs from "node:fs"
import type { Backend } from "./backend.ts"
import { vec3, isVec3, rawUnitVal, type TorqueValue } from "../values.ts"

export interface SerialBackendOptions {
  path?: string
}

export const PULSE_MIN_US = 500
export const PULSE_MAX_US = 2500

export function angleToPulseUs(angleRad: number): number {
  // [-pi, +pi] -> [PULSE_MIN_US, PULSE_MAX_US]
  const frac = angleRad / Math.PI
  const clamped = Math.max(-1, Math.min(1, frac))
  return Math.round(PULSE_MIN_US + ((clamped + 1) / 2) * (PULSE_MAX_US - PULSE_MIN_US))
}

export class SerialBackend implements Backend {
  readonly kind = "serial"
  private fd: number | null = null
  private path: string
  private targetAngles: number[] = [0, 0, 0]

  constructor(opts: SerialBackendOptions = {}) {
    this.path = opts.path ?? "/dev/ttyACM0"
  }

  async start(): Promise<void> {
    let fd: number
    try {
      // O_NONBLOCK is essential: a blocking TTY read would freeze the
      // entire single-threaded runtime when no data is pending.
      fd = fs.openSync(this.path, fs.constants.O_RDWR | fs.constants.O_NONBLOCK)
    } catch (e) {
      throw new Error(
        `serial backend: cannot open '${this.path}': ${(e as Error).message}. ` +
        `Pass --port /dev/ttyUSB0 (or a socat PTY for testing).`,
      )
    }
    this.fd = fd
  }

  async stop(): Promise<void> {
    if (this.fd !== null) {
      try { fs.closeSync(this.fd) } catch { /* ignore */ }
      this.fd = null
    }
  }

  read(channel: string): TorqueValue {
    if (channel === "angles") {
      return vec3(
        rawUnitVal(this.targetAngles[0], { A: 1 }),
        rawUnitVal(this.targetAngles[1], { A: 1 }),
        rawUnitVal(this.targetAngles[2], { A: 1 }),
      )
    }
    throw new Error(`serial backend: unknown read channel '${channel}'`)
  }

  write(channel: string, value: TorqueValue): void {
    if (channel !== "targets") {
      throw new Error(`serial backend: unknown write channel '${channel}' (try "targets")`)
    }
    if (!isVec3(value)) throw new Error('serial backend: write("targets", ...) expects a Vec3 of Angles')
    const comps = [value.x, value.y, value.z]
    for (let i = 0; i < 3; i++) {
      const rad = comps[i].canon
      this.targetAngles[i] = rad
      this.send(`T ${i} ${angleToPulseUs(rad)}\n`)
    }
  }

  private send(s: string): void {
    if (this.fd !== null) {
      fs.writeSync(this.fd, s)
    }
  }
}
