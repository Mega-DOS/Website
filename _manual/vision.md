---
title: The Mega-DOS vision
description: What Mega-DOS is for, what runs in the emulator today, and a tour of the personal computer we want to build.
group: Learn
order: 19
date: 2026-12-31
author: Mega-DOS contributors, co-authored with OpenAI Codex
---

Mega-DOS is an attempt to build a personal computer that a person can
still understand.

You turn the machine on and get to work. From a prompt you can look at
the machine, edit a file, build a program and run it. If the program
you want to change is the operating system itself, the machine should
already contain what you need to do that, with the network unplugged.

In this project, DOS means the whole base system: the protected core,
the everyday services, the command prompt and the tools. It is our take
on what a simple personal system could be on today’s 64-bit machines.
It draws on the directness people remember from DOS, the Amiga,
classic Mac OS and early Linux. It does not run old DOS programs.

The lasting promise is ownership. The system should stay small enough
to take apart, integrated enough to feel like one computer, and capable
enough for real work. Once you install software, you decide whether it
stays. A later update should not put back a drawing program you threw
away.

**Today this is earlier than that computer.** Mega-DOS boots in the
[QEMU emulator](/docs/quick-start/). Use that emulator only, and keep
the development image off a real PC. On a 128 MiB demonstration machine
it reaches a prompt. With tools brought over from another computer, it
can [compile two C files](/docs/stage-0/#linking-two-c-sources), link
them in memory and run the result. A first C compiler built on that
machine has translated a set of test programs. Unsaved work at that
prompt disappears when the machine resets. An ARM64 machine can start
in the emulator and count its memory. The interactive prompt is on the
emulated PC.

This page is a tour of the system we hope to build. The prompt, editor
and desktop in the pictures are where the project is going. We’re still
working toward [the first workstation](https://github.com/Mega-DOS/Design/issues/46).
There’s a long, *long* way to go.

Suppose we ship a drawing program with Mega-DOS. You use it for a week,
find one you like better and throw ours away. Six months later you install
a system update. What do you expect to find in your applications directory?

We think our drawing program should still be gone.

We want the pleasure of turning on a computer and getting straight to
work at the prompt. We’d like to keep that kind of control over the rest
of the machine, too.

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

How many colors did you use in that sunset? Open a full-screen editor,
write a little utility to count them and save it as `COLORS.C`. Start a
build. The compiler promptly uses up its memory allowance and goes into
an infinite loop. You’ve got one CPU. Now what?

Picture a command line that lets you switch among text windows and
running jobs. Switch from your editor to a prompt. Type `info BUILD:`.
The machine can tell you how much memory the build is using without
waiting for the compiler to answer. Stop the whole build, switch back
and finish the line you were typing.

The system can interrupt a running program to give another one a turn.
The harder promise is that the prompt must still work when ordinary
memory runs out. We want to [reserve what it takes to stay in
control](/design/specs/10/#e3--keeping-control-of-a-build) before
letting the compiler start. [Try the text switcher](/architecture/machine/).

## Which file did you mean?

Start another build in Counter. Before the compiler even starts, switch
the prompt to Paint. Both projects have a `COLORS.C`. Open `SRC:COLORS.C`
at the prompt and you’ll see Paint’s palette code. The compiler gets
your color counter through exactly the same path.

By default, **every job remembers what names meant when it started**.
The build remembers what `SRC:` meant when you started it. That gives
each job its own view of the machine. You can still save a new revision
in the very directory the build remembers.

Now give the text editor a build command. It could pin the revision
you saved and pass it to the compiler. Fix a typo and save again. When
the compiler complains about the very thing you just fixed, ask the
editor to [show you line 12 as the compiler saw it](/architecture/names/).

In [the proposed way names work](/design/specs/10/#job-namespaces) you
could also use a name like `BUILD:` to inspect the running job itself.
We want a name to be able to mean something local to the job using it.

## Look inside a file

Pick a picture in an object browser. You should be able to see its
properties, inspect its bytes and find out what program knows how to
open it. Send those bytes through a pipe to your utility. The pipe
doesn’t have to understand pictures.

Now suppose you want to reduce every picture in a collection to 16
colors. Take a snapshot of the collection and make a writable clone.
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
You can build a replacement, try it on `COLORS.C` and rebuild
Mega-DOS itself. A read-only release gives you a known version to come
back to while you try a new one.

Our test for independence is to disconnect the network, rebuild the base
system from local sources, boot it, then do the whole thing again using
the tools we just built. That second pass is where we find out whether
we forgot to bring anything along. [How we test rebuilding the system](/design/specs/09/)

## Why 128 MiB?

Give the editor, the compiler and the rest of the machine one CPU and
128 MiB of RAM. Turn off swap. Ask for the same working session, including
the failed build. Now we have to account for every buffer we keep and
every copy we make. That’s the [reference test for interactive work](/design/specs/02/#p1--two-workloads-to-demonstrate).
The larger offline rebuild has a separate allowance of up to 32 MiB of swap.

## How far do you want to go?

You might be perfectly happy with the text system. We’d like to go on
to put several prompts in graphical windows and eventually build a desktop where
you can browse your pictures and open one in the drawing program you
chose. The same utility should still work in a script, in a window or
at a full-screen prompt. People should be able to stay on the text
system.

There’s a simple test for each addition. Take it away and repeat the
work you could do before it arrived. Remove the graphical window
manager, boot to the prompt and build the utility again. It should
still be able to tell you how many colors are in that sunset.

Follow `COLORS.C` through the proposed architecture in
[Inside Mega-DOS](/architecture/). For the history behind the project,
read [“But why tho”](/blog/but-why-tho/).
