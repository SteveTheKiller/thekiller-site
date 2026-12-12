---
title: "Replacing Explorer, Porting to Linux, and Building a Distro"
date: 2026-12-12T12:05:00-08:00
description: "KillerShell is becoming a full Explorer replacement, all of my apps are being ported to Linux, and it's all leading to my own Debian-based distro."
tags:
  - KillerShell
  - Linux
  - Debian
  - open source
  - Killer Tools
draft: false
toc: true
readingTime: true
---
I have a lot of projects going right now, so here's what they are and where they're headed.

KillerShell is growing into a full replacement for Windows Explorer.<br>
I've started porting all of my apps to Linux.<br>
And once those ports exist, I want to build my own Linux distro to put them on.

*I'm aware of how that sounds.*

## The apps come first

None of this puts the Windows apps on hold. Since December 1 I've put out nine releases across KillerPDF, KillerNotes, KillerScan, KillerShell, and KillerShot, and that work keeps going.

The Windows versions are staying native Windows apps too. Whatever I end up using on Linux goes into the Linux versions only, so your Windows download won't get bigger because of it.

## KillerShell vs. Explorer

KillerShell already puts a file manager, a terminal, a text editor, and a pile of admin tools in one window. Now I'm going after the rest of what Explorer does.

The first pieces are coming in KillerShell 1.8.0, which isn't out yet:

- **Tiling panes.** Drag a tab to the edge of a pane to split it, and build whatever layout you want. It comes back the next time you open KillerShell.
- **Tool search.** One box finds the admin tools, terminals, and window commands. It knows the Windows names too, so typing `regedit` or `task manager` works.
- **A KillerShell taskbar.** It has window buttons, a clock, and a KillerShell menu, on whichever monitors you choose.

The taskbar is off until you turn it on, and the Windows taskbar stays where it is. A separate background process watches it and starts it again if it crashes, because a taskbar that disappears on you is worse than no taskbar at all.

After that I want to make it properly customizable, with the size, the accent color, and any edge of the screen you like, including the sides.

Then come the bigger pieces: the system tray, the Start menu, the desktop, and settings. The very last step is signing in to KillerShell *instead* of Explorer. That one stays optional, and it doesn't ship until there's a reliable way back if something goes wrong.

## Everything is going to Linux

I used to be a Linux user, and back in the day I made GTK 2.0 themes. This has been a long time coming.

It's also what 2.0 means for my apps. A 2.0 is the version that runs on more than Windows.

Some of the groundwork is already done. [The KillerPDF.Engine](/blog/why-i-built-the-killerpdf-engine/) was built without any ties to Windows, and since KillerPDF 1.9.0 it handles the rendering and text extraction too. KillerScan's engine can now scan a network on Linux without root, and that goes out with the next KillerScan release. There's no Linux window on top of it yet, only the part that does the work.

The windows are the hard part. My apps are built with WPF, which only runs on Windows, so every one of them needs a new interface.

I want one toolkit for all of them, so the apps look and feel like a family and I only have to fix a button once. I haven't picked it yet. **I'm benchmarking Qt, GTK 4, and Avalonia** by building the same KillerScan window in each one and comparing:

- How long it takes to start
- How much memory it uses
- Whether it can pull off my themes, from 98SE to Trash Polka

After that come the harder tests, like scrolling a folder with 100,000 files, zooming around a huge PDF page, and typing in a very long note.

Performance matters most. If the fastest choice means more work for me, then it's more work for me. I'll post the numbers when I have them.

If you've shipped a real desktop app on Linux with any of these, I'd like to hear what went wrong. There's an [open discussion on GitHub](https://github.com/SteveTheKiller/KillerPDF/discussions/320) about it.

## And then, a distro

Once the apps run on Linux, they need somewhere to live.

I'm planning a lightweight desktop and a distro built on Debian. There are plenty of pretty Linux desktops already. I want one made for people who fix computers, with the soul of a 90s machine.

That means services, logs, disks, processes, and network tools are part of the desktop instead of six separate apps you have to go find. It also means it has to be *light*, because the computer that needs fixing is never the nice one.

I want it to work two ways:

- **Installed**, as an everyday system. I plan to use it as my own.
- **On a USB stick**, as a repair kit you can boot on a broken computer.

Debian gives me a solid base, so I can spend my time on the part people will see and use.

This is the furthest away of everything here. There's no download and no release date, and the apps have to get there first. I'm calling it **KillerLinux** for now, but that's only a working title.

## Why do all this?

Because I want to use it, and because every one of my apps has been a learning experience. An operating system is just a *much* bigger one.

It'll all be free and open source, like everything else I make, with no accounts and no telemetry.

**I'll post updates here as each piece starts working, and probably when one of them catches fire.**
<br><br><br><br><br><br>
## Project links

- KillerShell: [https://github.com/SteveTheKiller/KillerShell](https://github.com/SteveTheKiller/KillerShell)
- KillerScan: [https://github.com/SteveTheKiller/KillerScan](https://github.com/SteveTheKiller/KillerScan)
- Choosing the cross-platform stack: [https://github.com/SteveTheKiller/KillerPDF/discussions/320](https://github.com/SteveTheKiller/KillerPDF/discussions/320)
- All of my software: [https://thekiller.net/software/](https://thekiller.net/software/)
