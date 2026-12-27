---
title: Measure RAM recovered from firmware
description: Count the pages the kernel can reuse and return them to the free pool.
group: Guides
order: 36
date: 2026-12-27
author: Mega-DOS contributors, co-authored with OpenAI Codex
---

Find out how much RAM your Q35 guest recovered from UEFI. Use a
[fresh serial prompt](/docs/quick-start/#start-the-guest) with no suspended
program. Read [physical frames](/docs/stage-0/#physical-frames) first.
Use a disposable guest. This test temporarily fills the entire free pool.

## Count the free frames

Save the [firmware map](/docs/commands/#map) and the
[`status`](/docs/commands/#status) reply.

```text
map
status
```

Find the line beginning with **Frames before**. Check that **owned** is
zero and **free** equals **before** plus **released**. Divide **released**
by 256 to get MiB. Compare your result with the
[measurements for both firmware pairs](https://github.com/Mega-DOS/Design/blob/main/research/workstation-memory.md#what-the-guest-measured).

## Spend the two pools

Hold the conventional frames with [`test conventional`](/docs/commands/#test).

```text
test conventional
status
```

The remaining free count should equal **released**. Now ask for every
remaining frame twice.

```text
test frames
test frames
status
```

The first request should hold the entire released count. The second should
report `Held 0 frames`. Look for zero free frames. You can still use the
[monitor buffers](/docs/stage-0/#monitor-buffer).

## Return the frames

Run [`test release`](/docs/commands/#test) twice and compare the final
replies with the ones you saved.

```text
test release
test release
status
map
```

The second release should report `Returned 0 frames`. The free count
should be back where it started. **Peak** keeps the highest owned count.
The firmware map should be identical. If the numbers disagree, save the
transcript and [check the raw descriptors](https://github.com/Mega-DOS/Core/blob/main/docs/test/regression.md#check-reclaimed-ram).
