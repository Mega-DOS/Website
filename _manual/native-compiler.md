---
title: Build a C compiler on Q35
description: Remove the first compiler and run 83 programs with its successor.
seo_description: Build a new C compiler inside Mega-DOS on Q35. Remove the seed compiler, run 83 programs and check a 64-bit result that depends on an unused branch.
group: Guides
order: 35
date: 2026-12-30
author: Mega-DOS contributors, co-authored with OpenAI Codex
icon: chip
featured: true
---

The [Stage 0 tools](/docs/stage-0/#building-a-program-in-memory) will
build a compiler from C source in guest memory. A host script drives
the monitor over the serial port. It removes the first compiler, checks
that the monitor refuses to run it, then uses the new compiler with the
original assembler and linker. Allow the script to finish all 83 programs.

## Prepare four checkouts

Use an Apple silicon Mac with Git, Make, Python 3.9 or later, Apple Clang
21.0.0, Zig 0.14.1’s LLD 19.1.7 and QEMU 10.0.12. The test checks the
seed tools byte for byte. Start in an empty directory and keep the
four checkouts separate from any used for [COPY](/docs/native-copy/).

| Directory | What it supplies |
| --- | --- |
| `Core` | The monitor, firmware setup and Q35 driver |
| `Core-cc65` | The older image writer used to build the seeds |
| `Buildchain-reviewed` | The tested versions of CC, AS and LD |
| `Compiler` | The new compiler source, test programs and observer |

```sh
git clone --no-checkout \
  https://github.com/Mega-DOS/Core.git Core
git -C Core switch --detach \
  eb324e30039bfddfb7d7194b389435084feb5703
git clone --no-checkout \
  https://github.com/Mega-DOS/Core.git Core-cc65
git -C Core-cc65 switch --detach \
  ac82d547e7a8ab3bd1ab0c38ef29e6761cb0c3ab
git clone --no-checkout \
  https://github.com/Mega-DOS/Buildchain.git \
  Buildchain-reviewed
git -C Buildchain-reviewed switch --detach \
  9ab82c03c4db6270562156b416c1a30329f31939
git clone --no-checkout \
  https://github.com/Mega-DOS/Buildchain.git Compiler
git -C Compiler switch --detach \
  a87cdeaa5b301383b87073e792b1603e64d77258
```

[Prepare QEMU and the reference firmware](https://github.com/Mega-DOS/Core/blob/eb324e30039bfddfb7d7194b389435084feb5703/docs/tools/qemu.md#prepare-the-host)
in `Core`. Put Zig on your path. If you used Core’s local Python install
of Zig, run the following from the parent of all four directories.

```sh
export PATH="$PWD/Core/.build/tools/ziglang:$PATH"
```

## Build and run

Stay in the parent directory. First check the compiler against Clang on
the host. Build the monitor and seed tools. The last command boots Q35
and builds the new compiler **inside Mega-DOS**.

```sh
(cd Compiler && make test-compiler MD_CORE=../Core-cc65)
(cd Core && make build)
(cd Buildchain-reviewed && \
  make stream-compiler assembler linker \
  MD_CORE=../Core-cc65)
(cd Compiler && make compiler-q35 \
  CORE=../Core STAGE0=../Buildchain-reviewed)
```

Look for `Arithmetic pairs passed 81`, `Witness returned 4294967297` and
`Native C23 first program passed`. The first 81 programs add pairs of
integer types in both orders. One more checks bit 63 and two narrowing
conversions. The [last program](https://github.com/Mega-DOS/Buildchain/blob/a87cdeaa5b301383b87073e792b1603e64d77258/compiler/witness.c)
checks a conditional expression. Reading only the low 32 bits would give 1.

## Check the handoff

Open `report.json` in the private evidence directory printed by the
last command. Check these fields even if the terminal showed the right number.

| Field | Expected result |
| --- | --- |
| `outcome` | `passed` |
| `dirty` and `compiler_dirty` | Both `false` for clean checkouts |
| `buildchain` and `compiler_revision` | The revisions of `Buildchain-reviewed` and `Compiler` respectively |
| `stage0_cc_removed` | `true` after the monitor refuses to run the removed CC |
| `builds.witness.before_run` | Only `PROGRAM` remains in the buffer list |

If the seed check fails, compare the tool versions and revisions with
[the tested setup](https://github.com/Mega-DOS/Buildchain/blob/a87cdeaa5b301383b87073e792b1603e64d77258/compiler/README.md#reproduce-the-checks).
Rebuild the seeds in `Buildchain-reviewed` using the writer in `Core-cc65`.

The new compiler accepts small integer functions. It cannot yet read its
own source. The [three-boot rebuild](/docs/stage-0/#self-hosting) uses
the separate Stage 0 compiler.

For the follow-on test, see [how the guest links two C sources](/docs/stage-0/#linking-two-c-sources).
That test uses its own pinned compiler and ordinary AS and LD.
