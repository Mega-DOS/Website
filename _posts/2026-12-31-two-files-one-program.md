---
title: Two files, one program
topic: Field Notes
tags: [Self-hosting, Monitor]
description: Change one C file on Mega-DOS, keep the other object, and link again. Here is what that test buys us on the way to a workstation.
author: Mega-DOS contributors, co-authored with OpenAI Codex
---

The first run printed **42**. We changed one line in a second C file,
compiled just that file, and linked again. The next run printed **43**.
The first object stayed byte for byte the same.

In [the last Field Notes](/blog/i-deleted-the-compiler/) we built a C
compiler inside Mega-DOS and took away the seed compiler that built it.
This time we asked the guest-built compiler to handle a call across two
files. The caller returns `1 + helper(40)`. The helper adds one.
Change it to add two and the caller gets a different answer without
being rebuilt.

## Follow the call

The host sends the two original C sources over serial. CC and AS turn
each one into an object in guest memory. The caller's object has a
relative call that still needs a destination. The monitor's
[`objects` command](/docs/commands/#objects) collects the pair and LD
finds the helper and fills in the displacement. The monitor runs the
result from its output buffer. After that, the host can read back the
assembly, objects and program to check what happened.

We tried a missing helper, a duplicate helper and an object assembled
without the ordinary program record. Each link was refused in both
input orders. Both earlier programs still ran. On QEMU 10.0.12 and
11.2.0, the maintained test matched 97 files and got back every frame
and buffer it used. Peak buffer use was 176 KiB for the direct test and
656 KiB including the compiler build. Those are charges against the
monitor's buffer pool. The [test guide](/docs/stage-0/#linking-two-c-sources)
points to the separate process frame counts and exact revisions.

The compiler source also moved into nine ordered parts. Before building
it, Buildchain puts those parts back together and checks that they
reproduce the same 21,763-byte seed input. The paired runs compared the
output of the split and unsplit sources on both engines. That gives us a
baseline for changing how the compiler represents a function internally.
[Compiler source split and comparison](https://github.com/Mega-DOS/Buildchain/issues/27#issuecomment-8242337472)

## What else is ready to try?

- **Two text UI clients on the host.** The C library takes key events
  and draws into an application-owned cell grid. Tests cover 80 × 25
  and 100 × 37 screens, an accepted UTF-8 edit and Escape restoring
  the old view. The resident guest console still needs job control.
  [Build the host clients](https://github.com/Mega-DOS/Core/blob/4feeb1390bf4771c88097ef5aa434cc3a6f0e565/tui/docs/README.md)
- **An independent kernel image example.** Core can inspect the
  non-booting example and refuse an actual kernel build when required
  evidence is missing. The independent entry and boot still have to
  pass. The Q35 handoff also still stops on a pending UART interrupt
  where safe retirement has yet to be established.
  [Image checks](https://github.com/Mega-DOS/Core/issues/54#issuecomment-8237303798) ·
  [GO stop evidence](https://github.com/Mega-DOS/Core/issues/64#issuecomment-8242336190)
- **A design for bounded disk writes.** The controller driver checks
  which disk, range and operation a service is allowed to use. Giving
  a controller access to a buffer in RAM answers a different question.
  The new contract has host-model evidence. The first live service
  read and durable project save are still ahead.
  [Block grant decision](/design/adr/0020/)

## What would make this a workstation?

Start with a saved project on a one-CPU, 128 MiB AMD64 guest. Edit one
file while an earlier version builds, pull up DOS or a live log, cancel
a build without losing the last good program, then reboot and open the
project again. The preview requires both FILTER and CHARMAP on both
QEMU engines, under the [swap-free interactive workload](/design/specs/02/#p1--two-workloads-to-demonstrate).
On AArch64 the
[current checkpoint](/docs/arm-checkpoint/) reaches EL1. The preview adds
a checked return from a user-mode program and a contained write fault.
[Workstation preview scope](https://github.com/Mega-DOS/Design/issues/46)

The [six-suite VM baseline](https://github.com/Mega-DOS/Core/issues/91#issuecomment-8235299657)
has its own pinned revisions. The newer Core revision passed four short
boots and the two-source test. Preview acceptance requires one candidate
to pass the integrated demonstrations, memory and recovery checks, and
full VM matrix.
[Preview acceptance](https://github.com/Mega-DOS/Design/issues/47)

Stage 1 goes further. Two clean offline rebuilds must boot in succession
and each must build and exercise C23 and Objective-C23 tools from local
sources. For now, the two C files live in monitor buffers. The workstation
test asks us to open those files, keep editing while they build, and find
them again after a reboot.
[Stage 1 rebuild requirements](/design/specs/09/#when-a-service-needs-objective-c23)
