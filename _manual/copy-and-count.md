---
title: Copy five bytes and count them
seo_description: Run COPY and COUNT on Mega-DOS in QEMU. Pass five bytes between programs in a monitor buffer and inspect the result in hexadecimal.
description: Run two programs on the same bytes without a trip back to the host.
group: Guides
order: 32
date: 2026-12-26
author: Mega-DOS contributors, co-authored with OpenAI Codex
---

Use one program’s output as the next program’s input. Start with
[Q35 set up](/docs/quick-start/#prepare-the-host) and read about
[monitor buffers](/docs/stage-0/#monitor-buffer) and
[stream grants](/docs/stage-0/#programs-and-streams).

## Build and boot

In Core, build the two programs. Then start a fresh guest.

```sh
make programs
make run
```

## Load the programs

Enter these lines in the terminal. [`create`](/docs/commands/#create)
reserves space in the guest. [`:load`](/docs/host-controls/#load)
reads the executable from the host.

```text
create COPY 4K
:load COPY .build/copy.exe
create COUNT 4K
:load COUNT .build/count.exe
```

## Copy the bytes

[`put`](/docs/commands/#put) accepts the five bytes in hex. Give the
first [`run`](/docs/commands/#run) a source, an output and a separate
diagnostic buffer.

```text
create SOURCE 5
put SOURCE 00 0D 0A 1A FF
create DEST 5
create LOG 32
run COPY SOURCE DEST LOG
```

Wait for `User CS 33  exit 0` and a fresh star. The output now fills the destination exactly.

## Count the result

Use the destination as input. Inspect both results with
[`exam`](/docs/commands/#exam), then check their
[completion states](/docs/commands/#buffers).

```text
create LENGTH 8
run COUNT DEST LENGTH
exam DEST 0
exam LENGTH 0
buffers
```

The destination should contain `00 0D 0A 1A FF`. The length buffer
should hold one byte, `35` in hex, the ASCII digit **5**.
The log should be complete and empty. For a deliberate short write,
[continue this session in Core](https://github.com/Mega-DOS/Core/blob/main/docs/test/guest-programs.md#see-a-short-write).

Here the host supplied the COPY executable. In a fresh session,
[build COPY from C on Mega-DOS](/docs/native-copy/).
