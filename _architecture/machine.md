---
title: The shape of the machine
description: Switch between text windows on a single CPU. Stop a runaway build that won’t give up its turn.
order: 1
icon: chip
date: 2026-12-31
author: Mega-DOS contributors, co-authored with OpenAI Codex
---

Mega-DOS is our take on **what DOS could have been**. Imagine sitting
down at a PC that boots straight to a prompt. You can switch between
text windows, find out what a running program is up to and put a stop
to it. You haven’t even installed a graphical desktop.

Let’s give the machine one CPU, 128 MiB of RAM and no swap. You’re
writing `COLORS.C` to count the colors in [a sunset](/docs/vision/).
You start a build and get as far as typing `// Handle indexed col`
when you realize the compiler has used its entire memory allowance
and gone into an infinite loop.

**Proposed.** Try this text-mode task switcher. Look at the build log.
Switch to **Prompt**, run `cancel 7`, then switch back to **Editor**.
Where’s the cursor?

<!-- figure:session -->

**You choose who gets the keyboard. The kernel chooses who gets the CPU.**
The switcher changes which program you see and where your keystrokes
go. The other programs can keep running. Even if the compiler never
calls DOS again, a timer lets the kernel interrupt it and give another
thread a turn. That’s [preemptive multitasking](/design/specs/07/#k4--threads-scheduling-and-faults).

**Specified.** You must be able to get back to the prompt, inspect the
build and stop it even when ordinary memory runs out. Try a harder case.
Your disk is slow and a file copy has stalled. You still have to be able
to cancel the build. The system [sets resources aside for that](/design/specs/01/#j8--resource-accounting-and-safe-failure)
before it lets the build start.

## Where is DOS?

Close the prompt. Where did DOS go?

The **shell** is the program that reads your commands. It runs in a
process of its own. So does the editor. Each can ask the file service
to open a file. Once the editor has its own open file and the right to
use it, the shell can go away and the editor can keep reading.

In our design, **DOS is the whole base operating system**. Choosing
another shell changes how you talk to it. A graphical job inspector
could ask the same service the prompt just asked about job 7. You
could even replace your shell while the editor stays open. A protected
copy of the built-in interpreter stays available in case your favorite
won’t start.

Follow a read from the editor to the disk. Then try canceling the
build or closing the shell.

<!-- figure:machine -->

A **library** is a different arrangement. Suppose the editor uses a
routine that assembles a line of text from several reads. The routine
runs inside the editor, uses its memory and can exercise its rights.
The file service lives across a process boundary. It decides which
revision the editor has open and whether it can start a second write.
[Who runs the machine](/design/specs/10/#e1--who-runs-the-machine)

## Three ways to draw a boundary

On this machine a **thread** gets a turn on the CPU. Each thread belongs
to a **process**, which gives it an address space. Several threads in
one process can reach the same variables. Two processes need explicit
permission to share a region of memory.

The build needs a third boundary. You’d like one command to stop the
compiler, the assembler and any helpers the build started. You’d also
like to know, before they start, whether the machine can afford them.

That’s a **job**. The tools draw on one memory guarantee and can be
stopped together. Each process still has its own private memory.
The proposed session gives the editor, prompt and build separate jobs.
The build log is a window onto the build. Closing that window can leave
every tool in the job running. Canceling the job can stop them all.
[Jobs, processes and threads](/design/specs/01/#execution-and-authority)

## Follow a read all the way down

The editor wants the next few thousand bytes. Suppose they’re on disk
and nobody has a copy in memory.

1. The editor sends a request using its handle to the open file. A
   **grant** gives a particular recipient permission to perform particular
   operations for a limited lifetime. The handle is how the recipient
   refers to that grant locally.
2. The microkernel checks the call and delivers it to the file service.
   The file service knows which bytes in which revision the editor means.
   It works out which disk blocks it needs.
3. The storage driver checks that the request fits the permitted range
   on the right disk. It can submit a command directly through the device
   queues it’s been granted. The controller can transfer data into memory
   made available for that operation.
4. The driver reports completion. The file service can now satisfy the
   editor’s read. The editor gets bytes. It never needed a disk address.

The file service belongs to the **Executive**, the group of user-space
services that supplies the operating environment. Even services sharing
the Executive’s job need grants to call one another.

The **microkernel** enforces isolation, delivers messages and schedules
threads. The **hardware abstraction layer** (HAL) does the platform work,
including programming the hardware that limits device access to memory.
On x86-64 these two run in ring 0. The storage driver runs in ring 3,
just like the editor.

> **Why trust a driver at all?** A disk controller can read the right
> page of memory and still write it to the wrong block. Memory protection
> and permission to write a disk range are two separate checks. That’s
> why the [driver enforces block grants](/design/adr/0020/).

## Now stop the build

The most interesting line in the prompt window may be `info BUILD:`.
How did you get an answer from a compiler that’s stuck in a loop?

You asked DOS about the job. The service that manages it can report
how much memory it’s using without asking the compiler a thing.
[`info`](/design/specs/10/#inspection-and-info) can inspect a file,
a device or a running job through the same command.
Cancellation takes a separate grant. Even the number 7 can eventually
belong to another job. An old reference must never stop its successor.

Watch the two messages after `cancel 7`. Why does DOS need both?
Once the kernel accepts cancellation, it stops the job’s processes
and cuts off access derived from the job. But a disk controller may
still be writing into a page of memory. DOS has to wait until that
transfer has finished or stopped before handing the page to anyone else.

You can [cancel the build](/design/specs/10/#e3--keeping-control-of-a-build)
and go right back to typing. The editor has its own job. You can also
run yesterday’s color counter. The build was working on a private
replacement and never published it.

<details>
<summary>What if we put the editor in the build job?</summary>
<p>Canceling the whole job could take the editor with it. Process isolation
keeps the compiler from scribbling over the draft. It can’t save the draft
if we explicitly ask the kernel to terminate both processes.</p>
</details>

## Try the ancestor of the prompt

**Implemented.** [Boot the machine monitor](/docs/quick-start/) in QEMU.
During a supervised run, a [serial BREAK](/docs/stage-0/#break-and-suspension)
can suspend a program. Inspect its registers, then use
[`cont`](/docs/commands/#cont) to let it run again. The monitor allows
one supervised run at a time. The switcher above shows the workstation
we want to build.

That star at the prompt belongs to a privileged developer tool inside
the microkernel. It can diagnose trouble before the first user process
starts. The DOS shell in our example will have to work even on a
[consumer installation with the monitor omitted](/design/adr/0007/).

Try the build again. This time you get an error on line 12 of
`COLORS.C`. How did the compiler find that typo after you fixed it?
