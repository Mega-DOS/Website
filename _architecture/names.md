---
title: Everything has a name
description: The compiler reports a typo you’ve already fixed. Ask the editor to show you line 12 as the compiler saw it.
order: 2
icon: folder
date: 2026-12-31
author: Mega-DOS contributors, co-authored with OpenAI Codex
---

The compiler complains about `is_nwe` on line 12 of `SRC:COLORS.C`.
You could swear you just fixed that. In the editor, line 12 says
`is_new`. At the prompt, line 12 says `set_palette`.

All three are right.

Rewind to the instant you started the build. You had two projects,
Counter and Paint, each with its own `COLORS.C`. You asked the editor
to build revision 7 of Counter. Then, **before the compiler even
started**, you switched the prompt to Paint and saved your correction
in Counter as revision 8.

**Specified.** By default, each job automatically takes a snapshot of
its naming environment at launch. The build remembers that `SRC:`
meant Counter. Even a tool it starts later can use that view. Keeping
the exact bytes of `COLORS.C` takes a second step, called **pinning a
revision**.

**Proposed.** Try a text editor that knows how to run the compiler.
Expand the comparison under the error, then switch to the prompt.
Come back to the compiler and turn off the revision pin. Which part
of the build changes?

<!-- figure:names -->

## Show me what the compiler saw

Imagine pressing a key on that error message. The editor opens a
read-only view of revision 7 beside your work. There’s the typo.
You can dismiss the message and keep typing in revision 8.

We’d like that to work in a plain text editor with a build command.
The editor could pin the saved source, give the compiler read access
to that revision and keep its own reference while you review the
errors. You could come back ten minutes after the compiler exited
and still see the line it complained about.

There’s a limit to what a filename and a line number can tell you.
If the editor simply reopened `SRC:COLORS.C`, it would show you the
corrected line. Hand that path to the prompt and you’d be editing
the palette of a completely different program.

## One machine, several views

A **namespace** is the set of names you can use and what they mean in
your current context. A **binding** connects a name like `SRC:` to a
particular starting point. The colon alone tells you very little about
what’s on the other side. A **view** is the part of the namespace
you can see, with the bindings chosen for you.

Here’s a small piece of the proposed Executive object tree. The names
on the right belong to one particular view of it.

```text
/
├── Devices
│   └── Console
│       └── 0             CON:
├── Jobs
│   └── 7                 BUILD:
├── Configuration
│   └── Console           SETTINGS:
└── Volumes
    └── User
        └── Projects
            ├── Counter   SRC:
            └── Paint
```

The **object manager** assembles a view for a job. The compiler can
receive a starting point in `Counter` without being able to list
`Projects` or even see the root of this tree. We’re still working out
the spelling of absolute paths and which clients will see them.

An **object** is something a service can identify and let you inspect.
A file can outlive the machine’s next reboot. A job exists for one run.
The console can accept bytes. All three can have names. Each service
defines the operations that make sense for its particular object.
[The proposed object manager](/design/specs/10/#proposed-object-manager)

> **Where the ideas came from.** OpenVMS gave us an example of logical
> names with different scopes. Windows NT puts live objects in named
> directories. Plan 9 lets a process have its own view of the machine.
> In Mega-DOS we want a build to take its working vocabulary with it.
> [Sources and design notes](/design/specs/10/#proposed-object-manager)

## Three questions for one line of C

Suppose the build started when revision 7 was current. You fix a typo
and save revision 8 in the same project.

**Where should I look?** The build’s captured `SRC:` still leads to
`Counter`. Starting the assembler later in the same job can give it
that same binding, even if you’ve changed projects twice since lunch.
You can explicitly [share a live name table](/design/specs/10/#job-namespaces)
if you want subsequent lookups to follow the prompt instead.

**Which bytes will I get?** In the proposed file service, an ordinary
reader gets a stable revision when it opens the file. Open it before
the correction and you can finish reading 7. Open it afterward and you
get 8. Pinning the input at launch moves that choice earlier, even
if the compiler doesn’t run until much later. Your unsaved changes
belong to neither revision.

**May I read them?** The file service checks the caller’s rights. You can
send a tool the string `SRC:COLORS.C` and give it no permission to open
the file. You can also do the reverse. Give a helper read access to
an open file without telling it the file’s name. A pin keeps the version
stable. Revocation can still end the helper’s access.
[File access and visibility](/design/specs/08/#d13--access-sharing-and-visibility)

<details>
<summary>Can the compiler get away with misspelling the filename?</summary>
<p>Suppose a secret Canadian contingent slipped a <code>U</code> into
the compiler’s spelling of <code>COLORS.C</code>. If it prints that name
in a diagnostic, we have our first clue. If it tries to open the file
by that name, the lookup fails in both projects. Give it a read handle
to the open file and it can compile every byte without spelling the
name at all.</p>
</details>

## Two handles and one cursor

There’s another distinction hiding in the word *open*. Read three bytes
from a file containing `ABCDEFGHIJ`. Give a helper a read handle to
**that same open**. Meanwhile a second program opens the file independently.

| Reader | Request | Bytes returned |
| --- | --- | --- |
| You | Read three | `ABC` |
| Helper | Read two | `DE` |
| Second program | Read two | `AB` |

You and the helper each have a handle. You [share one open](/design/specs/10/#opens-and-delegation),
so you share a position in the file. The second program has a cursor
of its own, even though all three readers see the same revision.

<details>
<summary>Which byte will you read next?</summary>
<p><code>F</code>. The helper advanced your shared cursor to the sixth byte.
If you want the helper to scan the whole file without moving your place,
arrange an independent open for it.</p>
</details>

## Where do names begin?

If the object manager is itself a program on disk, how can the system
open it before it knows any names? The proposed startup sequence gives
the first processes explicit references to the objects they need.
The file service can read a known block through the driver before any
process can look up `SYSTEM:`. Once it has verified the selected system
snapshot, the rest of the environment can come up.
[From the first process to the prompt](/design/specs/10/#e2--from-the-first-process-to-the-prompt)

**Implemented.** Try [inspecting a monitor buffer](/docs/inspect-the-boot-image/).
The host knows a path on your computer. The monitor knows a short buffer
name. An uploaded program can read a stream it’s been granted. The
proposed job namespace adds a way to find another file midway through
a run, such as a header named in the source.

So far we’ve looked at the machine through a program’s eyes. What would
we find if we took the disk out?
