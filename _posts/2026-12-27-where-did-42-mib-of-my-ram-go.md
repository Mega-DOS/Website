---
title: Where did 42 MiB of my RAM go?
date: 2026-12-27 16:11:12 -0600
topic: Stage 0
tags: [Boot process, Monitor, Self-hosting]
description: I gave Mega-DOS 128 MiB of RAM. By the time we got around to asking how much we had, we had a little less than 80. I'd like the rest of it, please.
seo_description: We followed 42 MiB of UEFI boot services memory into the Mega-DOS allocator and one particular 4 KiB page all the way to a running program’s stack.
author: Justin "cTwelve" Croonenberghs, co-authored with OpenAI Codex
author_name: Justin "cTwelve" Croonenberghs
---

I have a computer with exactly 128 MiB of RAM in it. I know this because I installed it myself.

```text
-m 128
```

Didn't even have to get down on the floor.

Now, as I [mentioned the other day](/blog/but-why-tho/#resource-discipline), by the time we got around to asking the firmware how much of that memory we could have, we had a little less than 80 MiB.

I think, having gone on at some length about the profligate use of resources in modern operating systems, I owe you some explanation as to how I managed to use 50 MiB of RAM to print an asterisk.

```text
*
```

To be fair, it is a *very* nice asterisk.

## When Are You Through With It?

One of the more delightful things about writing an operating system for a modern PC is that, by the time your operating system gets around to running, there's already a fairly substantial body of software running on the thing. It knows how to find a disk, read a filesystem, load an executable, put characters on the screen, allocate memory…

In fact, at the moment, the UEFI firmware can do quite a few things I'd very much like Mega-DOS to be able to do.

But there's a catch, as always. If I'm going to be in charge of doling out the RAM on this machine, at some point the fellow who's *presently* doling it out and I are going to have to come to an understanding.

So, having availed ourselves of all this lovely software to get Mega-DOS into memory, we call a routine named [`ExitBootServices()`](https://uefi.org/specs/UEFI/2.11/07_Services_Boot_Services.html#efi-boot-services-exitbootservices). And suddenly we're sitting in front of a *remarkably* primitive computer. In some ways, even more primitive than the original IBM PC!

Take that asterisk. On an IBM PC with a [Color/Graphics Adapter](https://www.minuszerodegrees.net/manuals/IBM_5150_Technical_Reference_6025005_AUG81.pdf#page=73) in text mode, I could poke the character code into video memory, tell it what color I wanted and the card knew perfectly well what an asterisk looked like.

Anybody remember the [ASCII code](https://man7.org/linux/man-pages/man7/ascii.7.html) for an asterisk, in decimal?

42\.

On a modern PC I can't count on having a text mode at all. A moment ago I could ask the firmware to print an asterisk for me. I've just kicked the fellow who knew how to do that out of my house!

Fortunately, before we threw him out, we asked him where he kept the [framebuffer](/docs/stage-0/#where-the-devices-are). So we can put dots on the screen. Which dots? Well, now we get to design a font.

Allow me, with the aid of eleven of your asterisks, to show you [one of ours](https://github.com/Mega-DOS/MD-Core/blob/1bdb9b295da1f723f4d9d3c737582304a9e7a7de/executive/docs/README.md#how-do-you-draw-a-star).

```text
    *
*   *   *
  * * *
*   *   *
    *
```

Now, the firmware is genuinely helpful. It's also big, it's loud and it takes up a lot of space. Kinda like me, really.

Mega-DOS, however, is on a diet. What do we get out of our rude eviction? Well, according to [Table 7.6 of the UEFI specification](https://uefi.org/specs/UEFI/2.11/07_Services_Boot_Services.html#memory-allocation-services), once `ExitBootServices()` succeeds we can have the memory occupied by the boot services code and data.

Just how much memory is that, anyway?

On our [reference PC](/design/adr/0006/), running in QEMU with a serial console, we found **10,689** pages of the stuff we could use. At 4 KiB a page, that's **41.75 MiB**.

Good Lord. We were originally going to try to fit the whole damned operating system, the editor, the compiler, the assembler and the linker in 16 MiB. I could lose two of those computers in there and have quite a respectable little machine left over.

So put all those pages on the free list and get on with it, right?

Well, I call `ExitBootServices()`. It returns.

What stack did it return on?

For that matter, the processor is busily translating the addresses I'm using into physical addresses. Where are the tables it's consulting to do that? If I give the page containing one of those tables to my editor, how much of this paragraph do you suppose I'm going to get typed before things get *very* interesting?

And then there's the disk controller. It can [write to RAM](/docs/stage-0/#who-can-write-to-ram) quite independently of whatever the CPU happens to be doing. I'd just as soon it and I were in agreement as to where.

So we make a copy of the information we need from the firmware, get the disk controller stopped and [check which memory we can let it write to](https://github.com/Mega-DOS/MD-Core/blob/1bdb9b295da1f723f4d9d3c737582304a9e7a7de/hal/docs/dma.md). We get the processor running on our own stack, using our own tables. We leave the first MiB alone, along with the running image, the firmware's runtime services and anything else that still has a claim on the memory.

*Now* I'd like to know if anybody's using those pages.

## Let's Scribble All Over Them

One of the really neat things about doing this in an emulator is that I can ask the computer how much memory it has, get an answer, and then go around behind its back and look. I'm sneaky like that.

So [we did](https://github.com/Mega-DOS/MD-Design/blob/4d0bd23b6908fdf22db9515b24c668f9485ecb38/research/uefi-reclamation.md#what-the-guest-overwrote). Codex and I put together a special build of Mega-DOS that wrote a value derived from the physical address into every eight-byte word of every one of those pages. Write the *whole lot* before reading any of it back.

Why bother? Well, suppose I've managed to give you the same page of RAM at two different addresses. If you write a pattern to the first page, read it back, write a different pattern to the second page and read *that* back, everything works beautifully.

Go have another look at the first page.

Once Mega-DOS had checked its own work, we had it read four sectors off the disk, checked the answers against the disk image on the host, then asked QEMU for the contents of physical memory and checked every last word again.

Everything was where we'd left it.

So we taught the [physical memory allocator](https://github.com/Mega-DOS/MD-Core/blob/1bdb9b295da1f723f4d9d3c737582304a9e7a7de/microkernel/docs/frames.md) about the additional RAM. If you [boot the monitor](/docs/quick-start/) and type [`status`](/docs/commands/#status), you'll get a line like this one.

```text
Frames before 19675  released 10689  free 30364
```

Divide by 256 to get MiB. We started with 76.86 MiB in the allocator and ended up with **118.61 MiB free** at the asterisk.

And [the other 9.39 MiB](https://github.com/Mega-DOS/MD-Design/blob/4d0bd23b6908fdf22db9515b24c668f9485ecb38/research/workstation-memory.md#what-the-guest-measured)? We're keeping 1,749 pages out of circulation for the reasons mentioned above. The whole of Mega-DOS, as it presently exists, occupies the remaining 655 pages. That's a shade over 2½ MiB, *two of which* we've set aside for [monitor buffers](/docs/stage-0/#monitor-buffer).

That leaves 572 KiB for the rest of the works. Including the font.

Incidentally, we booted the very same disk with [the firmware that comes with UTM](/docs/compare-ovmf/) and got back only 30.53 MiB. We ended up with **119.36 MiB free**. That firmware had left us rather more to start with.

These are cold boots of a single-processor virtual PC. I'd be very interested to see what a few real PCs have to say on the subject when we're ready to try it. I've also developed a renewed interest in [that 64 MiB machine](/design/adr/0006/#why-128-mib).

## What Did We Do With It?

Well, I can tell you *exactly* what we did with the first 4 KiB.

Here's a line out of the original UEFI memory map on that first machine.

```text
UEFI type  physical base  pages  attributes (hex)
4  900000  E80  F
```

Type 4 is boot services data. Keep an eye on physical address `900000`. That's 9 MiB up from the bottom of memory.

We [uploaded a little program](https://github.com/Mega-DOS/MD-Core/blob/1bdb9b295da1f723f4d9d3c737582304a9e7a7de/test/guest/x86_64/stack.py) to the monitor and ran it. As far as the program is concerned, its stack lives at `40005000`. Let's have a look at its page tables from outside the machine and see where that is.

```text
STACK  VA 40005000..40005FFF RW/NX -> PA 900000
```

Well, hello there.

Remember [our infinite loop](/blog/but-why-tho/#why-now)? We've made a small improvement to it. It now writes `StackTag` all over its stack, 512 times, before it goes off to count how many times it's been around the loop.

We interrupt it, and while it's sitting there minding its own business, we allocate *all 30,363 remaining free pages on the machine*.

Type [`cont`](/docs/commands/#cont). Interrupt it again. The count has gone up. All 512 copies of `StackTag` are right where we left them.

Now [kill it](/docs/commands/#abort).

How much free memory have we got?

One page.

[Run another program](https://github.com/Mega-DOS/MD-Core/blob/1bdb9b295da1f723f4d9d3c737582304a9e7a7de/test/q35/execution/check_stack.py#L180-L197). I think you can probably guess where its stack wound up. Before it gets around to writing anything there, have QEMU look at all 4,096 bytes.

How many copies of `StackTag`?

*None.* Every last byte at `900000` through `900FFF` is zero.

I find it immensely satisfying that I can point to one particular piece of RAM and tell you who was using it, what they put there, when we'd have been in a hell of a lot of trouble if we'd erased it and when we'd have been in a hell of a lot of trouble if we *hadn't*.

Incidentally, I asked a question the other day. If the compiler gets itself wedged while using every last byte we've agreed to give it, where do we get the memory to run the command that kills it?

Well, we haven't got a compiler yet, but we *do* have an infinite loop and we've gone to considerable trouble to run out of memory. Where did we get the memory to run `abort`?

In this particular instance we cheated. [It's built into the monitor](https://github.com/Mega-DOS/MD-Core/blob/1bdb9b295da1f723f4d9d3c737582304a9e7a7de/monitor/monitor.c#L275-L276).

You paid for it when you bought the asterisk.
