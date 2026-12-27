---
title: Boot the monitor
seo_description: Boot Mega-DOS on a disposable QEMU PC, reach the serial prompt, and write and inspect five bytes in a monitor buffer.
description: Get to your first prompt in QEMU.
group: Quick start
order: 10
icon: monitor
featured: true
date: 2026-12-27
author: Mega-DOS contributors, co-authored with OpenAI Codex
---

Boot a disposable virtual PC and get a reply from Mega-DOS over its serial port.
**Use QEMU only. Keep this development image off physical hardware.**

For the [guest screen](/docs/display/) or the [Arm checkpoint](/docs/arm-checkpoint/),
use the corresponding quick start.

## Prepare the host

On a POSIX host with Git, fetch the implementation.

```sh
git clone https://github.com/Mega-DOS/Core.git
cd Core
```

For Q35, follow [Core’s host setup](https://github.com/Mega-DOS/Core/blob/main/docs/README.md#run-the-monitor)
for the compiler, linker and emulator. Put the reference OVMF code and
variables in `.build/firmware/` or supply a matched pair as shown below.

## Start the guest

With the reference pair in place, run this command from Core.

```sh
make run
```

To use the pair bundled with UTM 5.0.9 on macOS instead, run this
from the same directory.

```sh
fw=/Applications/UTM.app/Contents/Resources/qemu
make run Q35_ARGS="--code $fw/edk2-x86_64-code.fd --vars $fw/edk2-i386-vars.fd"
```

The [startup check](/docs/stage-0/#who-can-write-to-ram) deliberately triggers
VT-d permission errors. Wait for
`MEGA-DOS MACHINE MONITOR` and a star (`*`). If the machine stops before the
star, compare your setup with the [boot checks](/docs/compare-ovmf/#if-the-guest-resets).

## Check the prompt

Enter each line separately at the [monitor prompt](/docs/stage-0/#machine-monitor). Omit the star.

```text
help
test fail
```

You should get a [command list](/docs/commands/#help), followed by
`FAIL  expected test failure`. Now change the case of the second word.

```monitor-refusal
test FAIL
```

The monitor replies `Unknown command or arguments. Try help`. Type
[`help`](/docs/commands/#help) again to get the list back.

## Read five bytes back

Use [`create`](/docs/commands/#create) and [`put`](/docs/commands/#put)
to put five letters in a [monitor buffer](/docs/stage-0/#monitor-buffer).

```text
create NOTE 4K
put NOTE 48454C4C4F
exam NOTE 0
buffers
peek NOTE 4
```

Look for `HELLO` on the right of the [hex dump](/docs/commands/#exam)
and a length of 5 beside `NOTE` in the [inventory](/docs/commands/#buffers). The
[last byte](/docs/commands/#peek) is `4F` at offset 4.
Try to read one byte past the end.

```monitor-refusal
peek NOTE 5
```

Expect `Outside buffer length`. Release the [buffer](/docs/commands/#drop).

```text
drop NOTE
```

Type [`:quit`](/docs/host-controls/#quit) to close QEMU. The next boot starts fresh.
Try [measuring recovered RAM](/docs/reclaimed-ram/) or
[passing bytes between programs](/docs/copy-and-count/) next.
