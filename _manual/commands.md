---
title: Monitor commands
seo_description: Find syntax and results for Mega-DOS monitor commands, including memory inspection, serial file transfers and running a program.
description: Look up syntax, arguments and results.
group: Reference
order: 40
icon: folder
featured: true
date: 2026-12-30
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
Addresses and the ECAM byte count are hexadecimal. The **Frames** line
reports the [live pool](/docs/stage-0/#physical-frames). Counts are decimal.
**Stack** is the hexadecimal physical address of a suspended program’s stack, or zero.

**Last reservation peak** counts the most frames claimed at once during
the latest reservation attempt. It survives release and rollback. A command
refused before reservation leaves the previous reading in place. For the
peak since boot, read **Frames** instead.

### map

`map` prints the [guest](/docs/stage-0/#reference-machine) disk identifier,
boot paths and final firmware memory map. It preserves the
[boot ledger](/docs/stage-0/#physical-frames) even after frames change hands.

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

### objects

`objects dest a b [c [d]]` collects two, three or four objects in the
order you name them. Use distinct, complete, nonempty
[monitor buffers](/docs/stage-0/#monitor-buffer) for the inputs.

[Create](#create) a separate empty destination. Add up the object
lengths, then allow 16 extra bytes for two objects, 20 for three or
24 for four. The total must fit both the destination and the 128 KiB
limit. In the [four-object example](https://github.com/Mega-DOS/Core/blob/main/monitor/docs/operator.md#link-four-objects),
`objects PACK A H D G` needs 1,018 bytes in `PACK` for 994 bytes of
objects and 24 bytes of framing.

A refusal leaves every buffer unchanged. On success, use the destination
as the input to [run](#run) with LD. The linker checks the format, roles
and symbols. Pass a single object straight to LD. See the
[worked example](https://github.com/Mega-DOS/Core/blob/main/monitor/docs/operator.md#collect-guest-objects-for-ld).

### run

`run name [input [output [log]]]` starts a [supervised program](/docs/stage-0/#programs-and-streams).
The first buffer must hold a complete [accepted image](https://github.com/Mega-DOS/Core/blob/main/monitor/docs/program.md#accepted-image).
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

**Only use this in a disposable Q35 guest.** Both `go address` and
`go takeover` [give up the machine](/docs/stage-0/#giving-up-the-machine).
Submitting either form ends the monitor session without confirmation,
even with an invalid address. There is no guaranteed return or BREAK recovery.

The address form runs code at a hexadecimal scratch address with kernel
privileges. For a worked example, see
[Billy Gets the Computer](https://github.com/Mega-DOS/Core/blob/main/monitor/docs/billy.md).
If the guest reports `STOP  GO pending interrupt`, it stopped before
the jump. Keep the serial log for [Core #64](https://github.com/Mega-DOS/Core/issues/64).

The takeover form tests a [VT-d root change after a disk read](https://github.com/Mega-DOS/Core/blob/main/hal/docs/dma.md#change-roots-after-a-read).
On success the guest prints `TAKEOVER OK` and halts. The experiment stays
inside the running image.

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
| `conventional` | Mark and hold every free frame of conventional RAM. |
| `frames` | Mark and hold all remaining free frames. An upload can still arrive, but it needs a free frame to run. |
| `release` | Free the frames held by both memory tests. A suspended program keeps its stack. |
| `nvme` | Report controller identity and namespace geometry. |
| `driverfault` | Stop a deliberately faulting driver and revoke its device binding. |

Use [`status`](#status) to compare [physical frame](/docs/stage-0/#physical-frames)
counts before and after a test. See [Measure RAM recovered from firmware](/docs/reclaimed-ram/).
