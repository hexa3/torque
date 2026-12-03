# torque

**[examples](examples/)** · [source](src/) · [arduino firmware](firmware/torque_servo.ino) · [all my projects](https://sheheryar.xyz/projects) · [me on github](https://github.com/hexa3)

<img src="pics/arm-path.svg" width="800" alt="Two plots of the simulated robot arm's end effector moving between three waypoints, a top view and a side view, drawn from real output of examples/07_arm_sim.tq">

*the tip of a pretend robot arm, driven by a 50hz torque loop. every dot is a real `[ee]` line the program printed*

its a little programming language for robots. u write `120mm + 30cm` and it knows thats 420 mm. u write `loop control @ 50hz, deadline: 4ms` and it runs that loop 50 times a second and yells at u if a tick ever takes longer than 4ms. and the exact same file can drive a fake arm on ur laptop or a real one over usb.

```
loop control @ 50hz, deadline: 4ms {
    let cur = read("angles")
    let cmd = cur + (waypoint - cur) * 0.5
    write("targets", cmd)
    publish(/joint_state, cur)
}
```

it runs on plain [node](https://nodejs.org) (22.6 or newer) using its [built in typescript support](https://nodejs.org/api/typescript.html), so theres nothing to install. no npm install, no build step, zero dependencies.

```
git clone https://github.com/hexa3/torque && cd torque
node src/cli.ts run examples/07_arm_sim.tq --for 3s
```

## whats inside

it goes text → tokens → tree → checks → run. all of it is handwritten, no parser generators or anything:

<img src="pics/pipeline.svg" width="800" alt="Diagram: a .tq file goes through the lexer, parser, allocation checker and interpreter, which feeds the scheduler and the bus, which drive either the sim backend or the serial backend. The live tuner pokes the scheduler and torque tools reads the parsed functions.">

- **[lexer](src/lexer.ts)**: turns text into tokens. `120mm` is one token, not a number and a name
- **[parser](src/parser.ts)**: a [recursive descent](https://en.wikipedia.org/wiki/Recursive_descent_parser) parser that makes the [ast](src/ast.ts)
- **[checker](src/checker.ts)**: makes sure loops dont allocate memory while theyre running
- **[interpreter](src/interpreter.ts)**: walks the tree and runs it, with [units](src/units.ts) and [types](src/types.ts) checked as it goes
- **[scheduler](src/scheduler.ts)**: runs loops at their hz without drifting, counts overruns
- **[bus](src/bus.ts)**: topics like `/joint_state`, kinda like [ros topics](https://docs.ros.org/en/rolling/Concepts/Basic/About-Topics.html) but tiny and in one process
- **[backends](src/backends/)**: a [sim arm](src/backends/sim.ts) and a [serial one](src/backends/serial.ts) that talks to an arduino
- **[live tuner](src/live.ts)** and **[tool export](src/tools.ts)**: more on those below

## units are real

numbers can have units glued on and the math keeps track of them. this is [dimensional analysis](https://en.wikipedia.org/wiki/Dimensional_analysis), and its what would have saved the [mars climate orbiter](https://en.wikipedia.org/wiki/Mars_Climate_Orbiter) lol

| it converts stuff for u | and it refuses nonsense |
|---|---|
| <img src="pics/units.svg" width="390" alt="Terminal: 120 mm + 30 cm = 420 mm, converted to meters and inches, a half turn in radians, and a velocity of 5 m/s"> | <img src="pics/unit-error.svg" width="390" alt="Terminal: running 02_unit_error.tq fails with type error: cannot add Length and Angle"> |
| [`01_units.tq`](examples/01_units.tq): mm, cm, inches, deg, rad, s, ms, all mixed | [`02_unit_error.tq`](examples/02_unit_error.tq): adding a length to an angle is an error, not a number |

theres also frames, so u can say "this point is 100mm out from the tool, where is it from the base" and it chains the transforms for u:

<img src="pics/frames.svg" width="600" alt="Terminal: a point in the tip frame is converted to the base frame, then the frame is moved and the answer changes">

*[`10_frames.tq`](examples/10_frames.tq). move a frame and everything attached to it moves too*

## loops have deadlines

every `loop` says how fast it runs and how long one tick is allowed to take. when the program ends u get a little report:

| a happy loop | a loop that cant keep up |
|---|---|
| <img src="pics/blink.svg" width="390" alt="Terminal: the heartbeat loop runs at 50hz, 21 ticks, 0 overruns, achieved 49.88hz"> | <img src="pics/overrun.svg" width="390" alt="Terminal: the too_slow loop takes about 5ms per tick with a 500us deadline, every tick is an overrun"> |
| [`04_blink.tq`](examples/04_blink.tq): 50hz, 0 overruns | [`05_overrun.tq`](examples/05_overrun.tq): 500us deadline but each tick takes 5ms, so every tick overruns |

the scheduler plans each tick from the start time instead of "now + period", so it doesnt drift over time. my first try used `setInterval` and it drifted like crazy, so i rewrote it.

## loops cant allocate

in real robot code u dont want a control loop allocating memory in the middle of running, cuz the garbage collector can pause at a bad time. so `torque check` looks through every loop (and every function those loops call) for `[...]`, `{...}`, `push`, `pop` and string building, and refuses to run the program if it finds any:

<img src="pics/alloc-lint.svg" width="800" alt="Terminal: torque check on 11_alloc_lint.tq reports a dynamic allocation of an array literal inside an armed loop and FAILED (1 error)">

*[`11_alloc_lint.tq`](examples/11_alloc_lint.tq). `print()` only gets a warning, once per loop, cuz u kinda need it for debugging*

## topics

loops can `publish` to a topic and `on /topic -> x { }` handlers get the value. queues are bounded so a slow handler cant eat all the memory:

<img src="pics/topics.svg" width="600" alt="Terminal: a filter handler smooths a published angle until it settles near 100 degrees">

*[`06_topics.tq`](examples/06_topics.tq): a low pass filter listening to a sensor topic*

## change numbers while its running

mark a variable `live` and u can change it while the loops keep going, either by typing into the program or with `--tune` to schedule a change:

| `--tune "kp=8@600ms"` | typing into it |
|---|---|
| <img src="pics/live-tune.svg" width="390" alt="Terminal: an oscillator loop prints sin(phase), then at 600ms kp is set to 8 and the output changes"> | <img src="pics/repl.svg" width="390" alt="Terminal: vars shows speed = 1, set speed 0.5 changes it, get speed shows 0.5, help lists the commands"> |
| [`09_live.tq`](examples/09_live.tq): kp goes to 8 at 600ms and u can see the wave change | `set speed 0.5` takes any torque expression, like `set kp 2*0.5+1` or `set angle 45deg` |

if a variable has a type (`live gain: Angle = 10deg`) it stays checked, so `set gain 2m` gets rejected.

## llms can call ur functions

put `#[tool("...")]` on a function and `torque tools` spits out json that u can paste straight into the [anthropic api](https://docs.anthropic.com/en/docs/build-with-claude/tool-use) `tools` list or an [mcp](https://modelcontextprotocol.io) server. it writes both `input_schema` and `inputSchema` cuz the two use different spellings (i forgot the mcp one at first). units turn into descriptions so the model knows `x` is in meters:

<img src="pics/tools.svg" width="700" alt="Terminal: JSON tool definitions for move_to, with x, y and z described as Length in meters, and the description ending with Returns String.">

*[`08_tools.tq`](examples/08_tools.tq)*

## real hardware

`--backend serial --port /dev/ttyACM0` swaps the fake arm for an arduino with a [pca9685](https://www.nxp.com/docs/en/data-sheet/PCA9685.pdf) servo board. the [sketch](firmware/torque_servo.ino) uses the [adafruit pwm servo library](https://github.com/adafruit/Adafruit-PWM-Servo-Driver-Library) and the protocol is just lines of text:

<img src="pics/wiring.svg" width="800" alt="Wiring diagram: laptop over USB to an Arduino Uno, Uno 5V, GND, A4 and A5 to the PCA9685 VCC, GND, SDA and SCL, and channels 0, 1 and 2 to the base yaw, shoulder and elbow servos. Below: the T and A line protocol.">

*laptop sends `T ch pulse`, the board answers `A ch centidegrees`*

no code changes between sim and hardware, same `.tq` file. [`move_servo.tq`](examples/move_servo.tq) is a tiny one to try first.

## using it

<img src="pics/help.svg" width="700" alt="Terminal: torque --help showing the run, check, ast and tools commands with examples">

there are 12 [examples](examples/), start with `01` and go up. [`07_arm_sim.tq`](examples/07_arm_sim.tq) is the big one that uses basically everything.

## what i still need to do

hook it up to an actual arm :) the serial side has only been tested by pointing `--port` at a file and reading what it wrote.

## Acknowledgments

[crafting interpreters](https://craftinginterpreters.com) by bob nystrom, i would not have figured out the parser without it.

## Contact

if u have any questions [email me](mailto:hello@sheheryar.xyz) :)

---

[home](https://sheheryar.xyz) · [all projects](https://sheheryar.xyz/projects) · [repository](https://github.com/hexa3/torque)
