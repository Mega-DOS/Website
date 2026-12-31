---
title: Where things live
description: Recover an earlier system, move a project’s output directory and follow a writable clone back to its snapshot.
order: 3
icon: disk
date: 2026-12-31
author: Mega-DOS contributors, co-authored with OpenAI Codex
---

It’s 4:00. You’ve prepared an operating system update. At 4:05 you
save the new version of your sunset. At 4:10 you reboot and the new
system fails its first health check.

You want the operating system from 4:00 and the picture from 4:05.
What, exactly, should the machine roll back?

**Specified.** On a native installation the system software,
machine-wide state and personal files have separate storage and
recovery rules. Try the failed update on this example UEFI disk.

<!-- figure:disk -->

## What travels together?

A **partition** gives part of the disk its own range of blocks. On
our reference PC, firmware starts a loader from the EFI System Partition.
The loader needs to learn which system to boot even if the ordinary
configuration database is unreadable.

The **boot record** selects a pair. A read-only **system snapshot**
supplies the release. A compatible **state checkpoint** supplies
machine-wide settings that release understands. If the new release
changes the settings format, the old one can still boot with the
earlier checkpoint.

The boot record itself lives outside the state it selects. Otherwise
rolling back the settings could also roll back the decision about
which pair to use. Installation records have their own protected
storage on the system partition. The two local recovery images give
the loader independent ways to start repairs.

The picture belongs to `USER:`. Once the file service acknowledges
a **durable save**, restoring the earlier boot pair must leave that
save intact. This is why the installation design starts by asking
[what moves together](/design/specs/08/#d1--what-moves-together).

> **Where do the bundled apps go?** We expect most of them to be
> installed on the machine side, outside the small immutable core.
> You decide which to keep. The exact package layout is open.
> [Owner control](/design/adr/0005/)

## A disk can hold several trees

Inside a native partition, a **dataset** is a tree of files and
directories that you can manage as a unit. Imagine a project dataset
called `Counter`. Its `Build` directory is empty. Yet when you list it
at the prompt, there’s `COLORS.OBJ`.

The trick is that you’re looking into a second dataset, `Output`.
The Executive has made it visible at that empty directory. The place
where it appears is its **mountpoint**. Changing the view can move
the entrance without copying a single file.

**Proposed.** Here’s the same set of datasets drawn three ways.
Move the output, then compare the other two views. Try making a clone
of the saved project while you’re there.

<!-- figure:datasets -->

Think back to the build. Its automatic namespace snapshot remembered
where `SRC:` led. A revision pin kept one file as the compiler saw it.
A **dataset snapshot** holds the published state of one dataset at an
instant. It can keep the whole source tree together, including headers
the compiler hasn’t asked for yet.

A **clone** starts a writable history from a snapshot. It can share
unchanged blocks with its starting point. Editing the clone leaves the
snapshot available for the next experiment.

> **An idea from ZFS.** We like the way a hierarchy of datasets lets
> an administrator set a property once and have children inherit it.
> To understand any one tree, ask who its parent is, where you can see
> it and which version it came from. You can get three different answers.
> [The three relationships](/design/specs/11/#three-relationships)

## Where did the object file go?

Browse the snapshot of `Counter` by itself. You’ll see `COLORS.C` and
an empty `Build` directory. The snapshot stops at the dataset boundary.
If you had put `COLORS.OBJ` in an ordinary directory in the project
instead, the snapshot would have included it. The spelling of the
directory makes no difference.

Suppose you restore the project while the old compiler is still running.
With the proposed **Create fresh** rule for disposable output, the
restored project gets a new, empty output directory. The original build
can finish in its original directory if it still has permission. Its
late result can’t turn up in the restored project. If the new binding
fails, the restored project reports its output unavailable.
[Restoring a project](/design/specs/08/#restoring-a-project-with-disposable-output)

<details>
<summary>Does restoring the project also restore the sunset?</summary>
<p>Only if the picture was part of that dataset when you took the snapshot.
A picture in a separate collection keeps its own history, even if you
could see the collection inside the project directory.</p>
</details>

## The other place to keep a file

We want the compiler to be able to leave a file on `RAM:` and exit.
The assembler can open it later. An ordinary name, an open file and
a published revision all make sense there. A cold boot starts with
an empty RAM volume.

The native filesystem design shares the machinery for names, trees,
revisions and transactions between RAM and disk. The backing store
determines how a change becomes visible and what can survive a reset.
On disk there’s an extra question after a save. If the machine loses
power now, which complete version can we find on the next boot?
[One filesystem, two backing stores](/design/adr/0009/)

**Implemented.** [Build COPY from C](/docs/native-copy/) to see the
earlier arrangement in Stage 0. The tools pass their work through
monitor buffers. Try rebooting the disposable guest and looking for
the buffers again.

Here’s the test we want the finished workstation to pass. Remember
the cursor blinking after `// Handle indexed col`? Finish the word,
save the file and shut down. Tomorrow morning, boot the machine,
open Counter and build `COLORS.C` again.

The old system boots. Your correction is there. And when you run
`colors sunset`, it counts the colors in the picture you saved at 4:05.
