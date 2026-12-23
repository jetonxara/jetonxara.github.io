# Porta

A 16-bit computer built from 10,328 NAND gates, with its own operating system. *Porta* means "gate".

**Try it:** https://jetonxara.github.io/projects/porta/

## The processor

Everything in [cpu.js](cpu.js) is made of one part, the two-input NAND gate: registers, a carry-shortcut adder, a shifter, a multiplier and the control.

- Four instructions at once (fetch, read, work, keep), with answers passed straight to the next instruction
- A jump guesser with 16 entries, right about 90% of the time on the kilim test
- 1.08 clock ticks per instruction there, about 3.1 times faster than the [first version](first-version.js)

[layout.js](layout.js) places and wires the gates for the drawing. [gates-wasm.js](gates-wasm.js) turns the list of gates into WebAssembly, which runs them at up to about 1.5 million instructions a second.

## Vatra, the operating system

*Vatra* means "hearth". It is written in a low-level form of [Fillo](../fillo), and [low.js](low.js) compiles it to machine code.

| Part | What is in it |
|---|---|
| [vatra-numbers.js](vatra-numbers.js) | Floating-point numbers with 32 bits, sine, logarithms, powers |
| [vatra-core.js](vatra-core.js) | Memory clean-up, the machine that runs Fillo, the disk, and a Fillo compiler that runs on the chip |
| [vatra-desk.js](vatra-desk.js) | Windows, start menu, dock, mouse and keyboard |
| [vatra-apps.js](vatra-apps.js) | Files, code editor, calculator with graphs, monitor, settings, drawing |

## What is simulated

The memory, the disk and the [graphics unit](gpu.js) are simulated as one block each, not as gates. At full speed an ordinary emulator of the same processor does most of the work and hands its exact state to the gates. Choose "Only gates" and nothing but the gates runs the instructions.

## Tests

```
node test.js           # the gates against an emulator, instruction by instruction
node test-numbers.js   # the numbers against JavaScript's
node test-vatra.js     # the operating system
```

Letters: Sofia Sans and Sometype Mono, SIL Open Font License. Built with the help of AI tools.
