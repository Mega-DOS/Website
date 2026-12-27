---
title: Monitor commands
seo_description: Find syntax and results for Mega-DOS monitor commands, including memory inspection, serial file transfers and running a program.
description: Look up syntax, arguments and results.
group: Reference
order: 40
icon: folder
featured: true
date: 2026-12-26
author: Mega-DOS contributors, co-authored with OpenAI Codex
---

The [machine monitor](/docs/stage-0/#machine-monitor)
accepts up to 79 printable ASCII characters per line. Type guest command names and
`test` subcommands in lowercase. `help` works.
`HELP`, `HeLp` and `test FAIL` are refused. Buffer names are case-sensitive.
Square brackets mark optional arguments. Omit the brackets when typing.
For a line beginning with a colon, use the [host controls](/docs/host-controls/).

Jump to [machine state](#machine-state), [memory](#memory),
[transfers](#transfers), [programs](#programs) or [disk and tests](#disk-and-tests).

## Machine state

### help

`help` lists the commands available at the [monitor prompt](/docs/stage-0/#machine-monitor).

### status

`status` reports the [guest’s](/docs/stage-0/#reference-machine) memory
counts, interrupts, boot source, scratch range and free buffer space.
It also shows the [PCIe window and optional graphics mode](/docs/stage-0/#where-the-devices-are),
controller state and [DMA evidence](/docs/stage-0/#who-can-write-to-ram).
Addresses and the ECAM byte count are hexadecimal.

### map

`map` prints the [guest](/docs/stage-0/#reference-machine) disk identifier, boot paths and final firmware memory map.

### regs

`regs` displays the suspended program’s registers. When no program is suspended,
it samples the [monitor](/docs/stage-0/#machine-monitor) instead. Both views are read-only.

## Memory

### create

`create name size` reserves an empty [monitor buffer](/docs/stage-0/#monitor-buffer).
Use decimal bytes, `K` or `k` for KiB, or `M` or `m` for MiB. Names start with a letter
and allow letters, digits, dots, underscores and hyphens up to 16 characters.

### put

`put name hexbytes` fills an empty [buffer](/docs/stage-0/#monitor-buffer).
Give hex digits as one string or as space-separated byte pairs. Use `-` for
zero bytes. Invalid input leaves the buffer empty.

### buffers

`buffers` lists [buffer](/docs/stage-0/#monitor-buffer) names, lengths, capacities and states, followed by free space.

### exam

`exam name offset` displays up to 64 bytes of a [buffer](/docs/stage-0/#monitor-buffer)
in hex and ASCII. `exam address` reads physical scratch instead.
Both positions are hexadecimal. A read stops at the end of available data.

### peek

`peek name offset` reads one byte of a [buffer](/docs/stage-0/#monitor-buffer).
`peek address` reads one byte of physical scratch. Both positions are hexadecimal.
An offset at or beyond the length returns `Outside buffer length`.

### poke

`poke address byte` writes one byte to the [monitor’s](/docs/stage-0/#machine-monitor)
scratch page. Use hex for both arguments. Only the range printed by [status](#status) is accepted.

### place

`place name [address]` copies a complete, nonempty buffer to
[physical scratch](/docs/stage-0/#physical-scratch). The default address
is the first byte of scratch. Use hex to choose another starting address.
The whole result must fit. Success prints the inclusive range and leaves
you at the prompt. A refused copy leaves scratch unchanged.

### drop

`drop name` erases and releases a [buffer](/docs/stage-0/#monitor-buffer).
The monitor refuses to drop a buffer in use.

## Transfers

Use the [host file commands](/docs/host-controls/)
to drive these binary COM1 operations. The optional lowercase `frames` selects numbered records. These transfers use
COM1. Use the host controls for exports so the terminal can handle binary data.

### load

`load name [frames]` receives bytes into an empty [buffer](/docs/stage-0/#monitor-buffer).
An interrupted upload leaves an incomplete result.

### save

`save name [frames]` exports a complete [buffer](/docs/stage-0/#monitor-buffer).
It refuses incomplete data.

### dump

`dump name [frames]` extracts the readable prefix of an incomplete
[buffer](/docs/stage-0/#monitor-buffer) for diagnosis. It stays incomplete.

## Programs

### run

`run name [input [output [log]]]` starts a [supervised program](/docs/stage-0/#programs-and-streams).
The first buffer must hold a complete [accepted image](https://github.com/Mega-DOS/MD-Core/blob/main/monitor/docs/program.md#accepted-image).
Use a complete input and separate empty destinations. Each name must
be distinct. Omit trailing streams or use `-` to skip a position.
Absent streams stay disconnected.

A normal exit reports the exit status. Check [`buffers`](#buffers)
before reusing results. A [serial BREAK](/docs/stage-0/#break-and-suspension)
can suspend execution. A suspended program prevents a second launch.

### cont

`cont` resumes a suspended program if the [monitor](/docs/stage-0/#machine-monitor)
can restore its state safely.

### abort

`abort` terminates a suspended run and releases its private state.
The [image buffer](/docs/stage-0/#monitor-buffer) survives.

### go

**Only use this in a disposable Q35 guest.** `go address`
[gives up the machine](/docs/stage-0/#giving-up-the-machine) to code at
a hexadecimal scratch address. The code runs with kernel privileges.
Submitting the command ends the session even if the address is invalid.
There is no confirmation or guaranteed return. For a worked example, see
[Billy Gets the Computer](https://github.com/Mega-DOS/MD-Core/blob/main/monitor/docs/billy.md).

## Disk and tests

### read

`read block` reads one 512-byte block from the [guest’s](/docs/stage-0/#reference-machine)
matched boot disk. Use a decimal block number. An out-of-range block or a
changed disk identity produces a refusal.

### test

`test` has these lowercase subcommands on the [reference machine](/docs/stage-0/#reference-machine).

| Subcommand | Expected behavior |
| --- | --- |
| `fail` | Report a deliberate short write and return to the prompt. |
| `user` | Return the ring 3 code selector. |
| `fault` | Report a denied user write to scratch. |
| `timer` | Preempt and resume a loop four times, then contain its fault. |
| `nvme` | Report controller identity and namespace geometry. |
| `driverfault` | Stop a deliberately faulting driver and revoke its device binding. |
