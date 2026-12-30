---
title: Build COPY from C
description: Compile, assemble, link and run COPY on the Q35 guest.
seo_description: Build COPY from C inside Mega-DOS on Q35. Load three seed tools, run them in sequence and check that four bytes survive a trip through the program.
group: Guides
order: 33
date: 2026-12-30
author: Mega-DOS contributors, co-authored with OpenAI Codex
icon: disk
featured: true
---

Start with [COPY’s C source](https://github.com/Mega-DOS/Buildchain/blob/629a3e7497f09ce7750b04c66dd0ea613ddfbdc8/experiments/ccstream/copy.c).
Finish with a program running on Mega-DOS and four bytes in its output
buffer. One of those bytes is zero.

First [boot the Q35 monitor](/docs/quick-start/) with the reference
firmware. Close that guest with [`:quit`](/docs/host-controls/#quit).
Read [how the seed tools work together](/docs/stage-0/#building-a-program-in-memory)
before starting a fresh session.

## Build the three tools on the host

Start in your current Core checkout. The commands below create two
sibling directories. If `Core-cc65` or `Buildchain` already exists
beside Core, start with a fresh workspace.
The older Core checkout supplies the program image writer these tools
expect. Your current checkout boots the guest.

The tested build used Apple Clang 21.0.0 and Zig 0.14.1’s LLD 19.1.7.
Both checkouts need the linker. If you installed Zig in Core’s local
tool cache, add it to your path for this terminal session.

```sh
export PATH="$PWD/.build/tools/ziglang:$PATH"
```

Use these revisions together. The buffer sizes below fit this particular
set of tools.

```sh
git clone https://github.com/Mega-DOS/Core.git ../Core-cc65
git -C ../Core-cc65 switch --detach \
  ac82d547e7a8ab3bd1ab0c38ef29e6761cb0c3ab
git clone https://github.com/Mega-DOS/Buildchain.git ../Buildchain
git -C ../Buildchain switch --detach \
  629a3e7497f09ce7750b04c66dd0ea613ddfbdc8
(cd ../Buildchain && make stream-compiler assembler linker \
  MD_CORE=../Core-cc65)
```

Check that the build printed a hash for each of `CC.EXE`, `AS.EXE` and
`LD.EXE`. From your current Core directory, boot a new guest.

```sh
make run
```

## Load the tools and the source

At the star, enter each line separately. [`create`](/docs/commands/#create)
reserves a [monitor buffer](/docs/stage-0/#monitor-buffer).
[`:load`](/docs/host-controls/#load) fills it from the host.

```text
create CC 16K
:load CC ../Buildchain/.build/ccstream/CC.EXE
create AS 16K
:load AS ../Buildchain/.build/as/AS.EXE
create LD 16K
:load LD ../Buildchain/.build/ld/LD.EXE
create SOURCE 4K
:load SOURCE ../Buildchain/experiments/ccstream/copy.c
```

The last upload should report `Loaded 1066 bytes into SOURCE`.
That’s the last file the host sends.

## Compile, assemble and link

Give each [`run`](/docs/commands/#run) an input, a fresh destination
and a [diagnostic stream](/docs/stage-0/#programs-and-streams).
Wait for `User CS 33  exit 0` and the next star before moving on.

```text
create ASSEMBLY 32K
create CCLOG 512
run CC SOURCE ASSEMBLY CCLOG
```

Pass the compiler’s output to the assembler.

```text
create OBJECT 16K
create ASLOG 512
run AS ASSEMBLY OBJECT ASLOG
```

Link the object into a new buffer named `COPY`.

```text
create COPY 16K
create LDLOG 512
run LD OBJECT COPY LDLOG
```

If a tool fails, stop there. Check [`buffers`](/docs/commands/#buffers)
for incomplete output and use [`exam`](/docs/commands/#exam) at offset
zero on that tool’s log. A fresh boot clears all the buffers.

## Copy four bytes

Use [`put`](/docs/commands/#put) to supply four bytes in hex.
Give the buffer LD just filled to [`run`](/docs/commands/#run).

```text
create SRC 4
put SRC 2F 2F 00 1D
create DEST 4
create LOG 32
run COPY SRC DEST LOG
exam DEST 0
```

Check for exit zero. The [hex dump](/docs/commands/#exam) should show
**`2F 2F 00 1D`** at offset zero. The text column reads `//..`.
The final `1D` shows that COPY kept reading past the zero.

Close the guest with [`:quit`](/docs/host-controls/#quit).
To try empty input, every byte value and a destination that fills up,
[run the four-boot test in Core](https://github.com/Mega-DOS/Core/blob/main/docs/test/native-copy.md#repeat-the-four-boots).

To see what happens when the same three tools build another compiler,
[try the native compiler test](/docs/native-compiler/) in a fresh workspace.
It uses newer seeds than this COPY exercise.
