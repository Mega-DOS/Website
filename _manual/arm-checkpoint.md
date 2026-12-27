---
title: Boot the Arm checkpoint
seo_description: Boot Mega-DOS on QEMU ArmVirt, check the ARM64 memory count after UEFI exits and confirm that the guest refuses an invalid handoff.
description: Check native startup and memory accounting on QEMU ArmVirt.
group: Quick start
order: 14
date: 2026-12-26
author: Mega-DOS contributors, co-authored with OpenAI Codex
---

Boot the [Arm guest](/docs/stage-0/#reference-machine) twice and
confirm that a deliberately invalid [handoff](/docs/stage-0/#firmware-handoff)
is refused. Use QEMU only.

## Prepare ArmVirt

[Get MD-Core](/docs/quick-start/#prepare-the-host) and follow the
[Arm host setup](https://github.com/Mega-DOS/MD-Core/blob/main/docs/tools/build.md#boot-the-arm-checkpoint).
Use an AArch64 COFF toolchain, QEMU’s AArch64 engine and the ArmVirt
firmware pair. You can skip the x86 firmware for this session.

## Check the serial output

From MD-Core, run the checkpoint.

```sh
make arm
```

Look for `MD-CORE ARM POST-UEFI OK` twice. Check that each preceding
RAM line reports 32,768 pages. The third boot should print
`MD-CORE ARM HANDOFF REFUSED`. The command then returns to the host.

For an interactive [monitor](/docs/stage-0/#machine-monitor), use the
[Q35 quick start](/docs/quick-start/).
