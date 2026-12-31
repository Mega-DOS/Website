---
title: Inside Stage 0
seo_description: Follow Mega-DOS from UEFI exit to the monitor prompt. See how the guest compiler, assembler and linker build a program from two C sources in memory.
description: Follow a boot from firmware exit to rebuilding the tools.
group: Learn
order: 20
date: 2026-12-31
author: Mega-DOS contributors, co-authored with OpenAI Codex
icon: chip
featured: true
---

How do you compile a program on a computer that can’t open a source file yet?
Follow a Q35 boot to the monitor prompt. By the end, you’ll see how three
programs can build a fourth using only the bytes in memory.

## Reference machine

Your **host** builds the boot image and runs QEMU. The emulated computer
inside QEMU is the **guest**. Start a fresh guest and you get a new copy
of the disk. The [reference PC](/design/adr/0006/) has one x86-64 CPU,
128 MiB of RAM and a virtual NVMe disk.

The PC uses QEMU’s Q35 chipset. There’s a second guest for ARM64
(AArch64). It reaches [a serial checkpoint](/docs/arm-checkpoint/)
after counting memory. The interactive examples use Q35.

## Firmware handoff

Who prints the next line when firmware stops helping? UEFI firmware
loads the boot image and starts it. The loader copies the boot paths,
disk identity and memory map into a **handoff**. Then it gives up
firmware boot services. From here on, even one character requires
Mega-DOS to drive a device.

The **hardware abstraction layer** (HAL) does the machine-specific work.
On Q35 it sets up a serial port called COM1 early enough to explain
a failed boot. The microkernel decides when the machine is ready for
a developer.

## Where the devices are

Why can the same PC have different device addresses after a firmware change?
Firmware assigns address ranges to devices during startup.
The HAL reads the host bridge to find **ECAM**, the window the CPU can
use to access PCI Express configuration registers. It checks that
window against the firmware’s ACPI tables and final memory map.

The **framebuffer** is the memory where the guest draws pixels.
Firmware describes the active screen mode. The HAL checks that its
pixels fit inside the actual VGA device’s memory window. Its **stride**
is the distance in pixels from one row to the next. A row can include
padding. [Compare two real boots](/docs/compare-ovmf/) to see what moves.

## Who can write to RAM

A disk controller can write directly to RAM without asking the CPU to
copy each byte. This is **direct memory access** (DMA). Before taking
commands, the HAL lets the controller write to one page. It checks that
a write outside the page fails. Then it revokes permission and checks
that a second write to the original page also fails.

That’s why you can see permission faults during a successful boot.
The [startup experiment](https://github.com/Mega-DOS/Core/blob/main/hal/docs/dma.md)
leaves the controller offline. The driver gets temporary access for a
[block read](/docs/commands/#read).

## Physical frames

Why does the guest have more RAM to spend than firmware marked as available?
The [handoff](#firmware-handoff) records which pages belonged to firmware
at exit. The **boot ledger** keeps that answer for the rest of the boot.

On Q35 the kernel divides RAM into 4 KiB **frames**. Its **live pool**
starts with usable conventional frames. Once the kernel controls its
stack, address translations and exceptions, and [DMA is contained](#who-can-write-to-ram),
it admits eligible boot services frames once. The live image, low memory
and reserved pages stay out. ArmVirt stops before this step.

Suppose the pool starts with 19,675 frames and gains 10,689. The kernel
now has 30,364 frames to divide between free and owned. Giving one to
a program reduces the free count by one. The boot ledger stays the same.
[Check the counts on your guest](/docs/reclaimed-ram/).

## Machine monitor

The **machine monitor** is the microkernel’s privileged developer
interface. A star (`*`) means it’s ready for a command. Ask for
[`status`](/docs/commands/#status) to see the evidence saved during
startup. Compare the [live pool](#physical-frames) with the original
firmware records from [`map`](/docs/commands/#map).

The [serial terminal](/docs/quick-start/) and [guest keyboard](/docs/display/)
edit separate lines. Both see ordinary replies. Start a word on the
keyboard, issue a serial command and the unfinished word reappears
under the reply.

The host handles [lines beginning with a colon](/docs/host-controls/).
It can open a file on your computer and send the bytes over COM1.
The guest never needs the host path.

## Monitor buffer

Where do the bytes go? A **monitor buffer** is a named piece of guest RAM.
Its **capacity** is how much it can hold. Its **length** is how much has
arrived. A complete buffer can have length zero. An interrupted transfer
can leave a readable prefix marked incomplete.

[Inspect two uploads](/docs/inspect-the-boot-image/) to see how a byte
can be readable even when the file is incomplete. A reset discards every
buffer. Its storage comes from a fixed 2 MiB reserve inside the guest
image. Releasing firmware pages leaves this limit unchanged.

## Physical scratch

A buffer offset counts from the start of a named buffer. A physical
address names a location on the machine. The monitor reserves one
4 KiB **scratch page** for experiments with physical addresses.
Find its current range with [`status`](/docs/commands/#status).

[`place`](/docs/commands/#place) copies bytes there. Changing the copy
with [`poke`](/docs/commands/#poke) leaves the original buffer intact.

## Programs and streams

How can a program copy a file without access to the whole machine?
[`run`](/docs/commands/#run) starts a supervised process. A **grant**
gives it permission to use one buffer in one role for that run.

An uploaded program also needs a private stack. The kernel clears a
[frame](#physical-frames) before mapping it for the program. A suspended
program keeps the frame until it finishes, faults or is aborted.

Input supplies bytes. Output receives the result. The diagnostic stream
receives messages. Each destination has its own completion state, so a
failed copy can still leave a complete explanation.
[Pass a result to a second program](/docs/copy-and-count/) without
moving the bytes back to the host.

## BREAK and suspension

**BREAK** is a serial line signal. At the prompt it cancels both drafts.
During a supervised run it can suspend the process. Its buffers stay
in use while you [inspect the saved registers](/docs/commands/#regs).
You can [resume a safe run](/docs/commands/#cont) or
[end it](/docs/commands/#abort).

## Giving up the machine

What if you want to try a replacement for the monitor itself?
[`go`](/docs/commands/#go) hands privileged control to a scratch address.
The monitor gives up control. **There is no promised return or BREAK
recovery.** Only try this in the disposable guest.

## Building a program in memory

Who builds the first compiler? The host builds three programs from
[Buildchain](https://github.com/Mega-DOS/Buildchain). These first copies
are the **seed tools**. Send them to the monitor along with the C source
for COPY. Each tool gets a separate turn on the guest CPU.

| Tool | Reads | Writes |
| --- | --- | --- |
| Compiler (CC) | C source | Assembly text |
| Assembler (AS) | Assembly text | One object file |
| Linker (LD) | One object file or a collection of objects | A runnable program |

The monitor owns the [buffers](#monitor-buffer). When AS exits, the kernel
can reclaim its stack while the object stays available to LD. If you
interrupt the link, you can [try again with the same object](https://github.com/Mega-DOS/Core/blob/main/docs/test/linker.md).

[Build COPY from C](/docs/native-copy/) and give the linker’s output
buffer directly to [`run`](/docs/commands/#run). The guest has everything
it needs to execute the program.

### Linking two C sources

What if a function lives in a second file? Give the guest compiler two
C buffers. Each starts with `#pragma megados role program` so the
assembler emits an ordinary program object. The caller's object carries
an unresolved reference to `helper`. The second object defines it.
[`objects`](/docs/commands/#objects) collects both guest buffers for LD.
The linker resolves the call and writes a program that the monitor can run.

The [maintained two-source test](https://github.com/Mega-DOS/Core/blob/4feeb1390bf4771c88097ef5aa434cc3a6f0e565/docs/test/two-source.md)
gets **42**, uploads only a changed helper, and gets **43**. It checks
that the caller object is identical and that rejected links leave the
last good programs runnable. QEMU 10.0.12 and 11.2.0 produced the same
97 checked files. The host supplies the original sources and drives the
test over serial. Compilation, assembly, collection, linking and execution
all happen in guest memory.

## Self-hosting

The [first comparison](https://github.com/Mega-DOS/Core/blob/main/docs/test/ld-trial.md)
used individual functions from LD. Both compilers stopped at the headers
in the original source. We wrote self-contained versions of the three
tools that the Stage 0 compiler can read.

In the [three-boot test](https://github.com/Mega-DOS/Core/blob/eb324e30039bfddfb7d7194b389435084feb5703/docs/test/toolchain.md),
the first guest builds replacements for CC, AS and LD. On each of the
next two boots, the previous replacements build all three tools again.
The host carries the sources and executable images between boots.
The monitor loses its buffers at reset. Reopening saved work from disk
is still part of [Stage 0 self-hosting](/design/specs/09/#stage-0--replacing-the-tools).

Stage 0 CC can also [build a new C compiler](/docs/native-compiler/).
That compiler handles a small part of C23. It can build programs with
the existing assembler and linker, but it cannot yet build itself.

The next step after tool replacement is to
[build and boot the first DOS workstation](/design/specs/09/#building-the-first-workstation).
Stage 1 asks that workstation to rebuild and boot the full base system twice, offline.
