---
title: The Mega-DOS vision
description: Take a tour of the personal computer we want to build, from the first prompt to a desktop you can take apart.
group: Learn
order: 19
date: 2026-12-31
author: Mega-DOS contributors, co-authored with OpenAI Codex
---

Suppose we ship a drawing program with Mega-DOS. You use it for a week,
find one you like better and throw ours away. Six months later you install
a system update. What do you expect to find in your applications directory?

We think our drawing program should still be gone.

**This is a tour of the system we hope to build.** Today you can
[boot the Stage 0 monitor](/docs/quick-start/) in QEMU and watch the guest
[build a program from two C files](/docs/stage-0/#linking-two-c-sources).
We’re still working toward [the first workstation](https://github.com/Mega-DOS/Design/issues/46).
There’s a long, *long* way to go.

## A small immutable core that doesn’t get in the way

We want you to be able to answer two questions independently. Which
version of Mega-DOS did I boot? What have I decided to keep on this machine?

The **system** needs a small, protected core. That includes the software
that starts the machine, provides basic services, enforces access rules,
installs updates and helps you recover from trouble. Each installed
version is read-only. An update prepares another version alongside it.

On the **machine** side we expect to install most of the applications
that come with Mega-DOS. You might keep our drawing program for twenty
years because it’s the only thing that opens your old pictures. We’re
still working out which applications to ship. [You decide which ones
to keep.](/design/adr/0005/)

Your **personal files** have a history of their own. Suppose you save a
picture of a sunset just before you restart to try a system update. If
the new version fails to boot, the machine should [recover the previous
system and its settings](/design/specs/08/#d1--what-moves-together).
When you open the picture, you should see the sunset you just saved.

## A day at the prompt

How many colours did you use in that sunset? Let’s write a little utility
to count them. Open the full-screen editor, save `COLOURS.C` and start a
build. While it runs, keep typing. You’ve just remembered a file format
you forgot to handle.

Now the compiler hangs. Bring up the DOS prompt, inspect the job, stop it and go
back to the half-written line. Your last working utility is still there.
So is the part of the new one you haven’t saved.

That’s a surprisingly demanding test of a [personal operating system](/design/specs/10/).
The editor needs memory the compiler can’t spend. The prompt needs time
on the CPU. The build needs access to its inputs and somewhere to put
a new program. Only a successful build should replace the one you use.
[Jobs and grants](/design/specs/01/) give us a way to make those promises
even when a tool misbehaves.

## Which file did you mean?

We’re designing an architecture of our own by bringing together some of
the best ideas we’ve found in other systems. Consider a name as ordinary
as `SRC:COLOURS.C`.

Start the build again. While it runs, switch to a second project that
also has a file called `COLOURS.C`. Open `SRC:COLOURS.C` at the prompt
and you’ll get the second project’s file. When the compiler opens
`SRC:COLOURS.C`, it should still get the first one. The build remembers
what `SRC:` meant when you started it.

In [our proposed namespace](/design/specs/10/#job-namespaces) you could
also use a name like `BUILD:` to inspect the running job itself. We like
the way OpenVMS lets names have a local meaning, the way Windows NT
gives names to live objects and the way Plan 9 lets each process have its
own view of the machine.

## Look inside a file

Pick a picture in an object browser. You should be able to see its
properties, inspect its bytes and find out what program knows how to
open it. Send those bytes through a pipe to your utility. The pipe
doesn’t have to understand pictures.

Now suppose you want to reduce every picture in a collection to 16
colours. Take a snapshot of the collection and make a writable clone.
Try the conversion there. You can compare the two sunsets before you
decide which one to keep.

You can put disposable work on a RAM volume, too. A compiler can leave
an object file there, quit and let the linker open it later. The next
cold boot starts with an empty RAM volume.

The [object model](/design/specs/10/#what-is-an-object),
[streams](/design/specs/12/) and [datasets](/design/specs/11/) describe
how these views of the same work fit together.

## Change the operating system

What made the compiler hang? On a developer installation you should
have the source and tools to find out and fix it right there.
You can build a replacement, try it on `COLOURS.C` and rebuild
Mega-DOS itself. A read-only release gives you a known version to come
back to while you try a new one.

Our test for independence is to disconnect the network, rebuild the base
system from local sources, boot it, then do the whole thing again using
the tools we just built. That second pass is where we find out whether
we forgot to bring anything along. [How we test self-hosting](/design/specs/09/)

## Why 128 MiB?

Give the editor, the compiler and the rest of the machine one CPU and
128 MiB of RAM. Turn off swap. Ask for the same working session, including
the failed build. Now we have to account for every buffer we keep and
every copy we make. That’s the [reference test for interactive work](/design/specs/02/#p1--two-workloads-to-demonstrate).
The larger offline rebuild has a separate allowance of up to 32 MiB of swap.

## How far do you want to go?

You might be perfectly happy with the text system. We’d like to go on
to put several prompts in windows and eventually build a desktop where
you can browse your pictures and open one in the drawing program you
chose. The same utility should still work in a script, in a window or
at a full-screen prompt.

We call this [progressive extension](/design/adr/0012/). There’s a simple
test for each addition. Take it away and repeat the work you could do
before it arrived. Remove the window manager, boot to the prompt and
build the utility again. It should still be able to tell you how many
colours are in that sunset.

For the history behind the project, read [“But why tho”](/blog/but-why-tho/).
