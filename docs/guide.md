# Guide

- [The dashboard](#the-dashboard)
- [Themes and settings](#themes-and-settings)
- [The web page](#the-web-page)
- [Commands](#commands)
- [What the numbers mean](#what-the-numbers-mean)
- [Platforms](#platforms)

## The dashboard

Press **esc** for everything: settings, themes and keys are three tabs of one
menu. Type to search it. Settings apply immediately and are saved to
`~/.systole.conf`, so there is no save step. A file passed with --config is
never rewritten.

| Control | Result |
| --- | --- |
| esc | Menu. Also clears a filter or returns to live first |
| − and + in the header, or the same keys | Sample slower or faster |
| Click or drag a waveform, ← → | Travel through recent history |
| [ and ] | Jump to the previous or next spike |
| space | Pause, or go back to live |
| Scroll over a waveform | Zoom the timeline |
| ↑ ↓, page up and down, scroll, click | Select a process. The selection sticks as the list reorders |
| home | Follow whatever is busiest again |
| v, or click the tabs | Switch between Processes, Services and Network |
| w, or click the verdict | Explain what is slowing the machine down |
| r and x on a service | Restart or start it, stop it. Each asks first |
| tab, 1–5, or click a vital | Details for CPU, memory, GPU, disk or network |
| / | Filter by name, command, user or pid |
| a, then enter on a row | Group processes by app, then list one app's processes |
| s, or click a column heading | Change the sort |
| x, z, n | End, pause or resume, lower priority. Each asks first |
| c, g, l, t | CPU basis, waveform style, layout, theme |
| q | Quit |

The details pane appears at 112 columns or wider. In smaller windows, press
enter on a process or tab to a vital and it takes over the lower half.

CPU, GPU, disk and network waveforms zoom in on quiet spells. The ceiling is
printed at the left edge of each chart. Memory is always out of the total. In the process
list, CPU is smoothed over roughly a second so rows hold still. `systole top`
shows the raw value, and `systole status --json` has both, as `cpu10` and `load10`.

Process controls need the live view. Identity is checked again before acting,
and Linux signals use pidfds. Numeric PID operations such as renice still have
a small race between checking and acting. Setting nice to 10 can raise priority
if the old value was higher. Windows uses termination and below-normal
priority, without pause and resume.

History holds 480 samples, two minutes at the default 250 ms. The newest sample
has every process. Older ones keep each active process plus the 40 largest idle
ones, so memory stays bounded. GPU, clock and temperature readings refresh once
a second. Mounts and slower sensors refresh every five seconds.

```sh
systole --interval 500 --history 960
systole --config example.conf
```

A UTF-8 terminal of at least 48 × 12 is required. 140 × 40 or larger shows everything.

## Themes and settings

Themes: Systole, Plasma, Venous, Bedside, Marrow, Ink, Tokyo Night, Catppuccin,
Gruvbox, Rosé Pine, and two light ones, Serum and Smear. To add your own, put a
`palette=` line in `~/.systole.conf`. [example.conf](../example.conf) shows the format.

Settings live in `~/.systole.conf`, which systole writes when you change something.

## The web page

`systole serve` samples on its own and keeps going while no page is open. Its settings are saved
in `~/.systole-web.conf`, apart from themes, text size and columns, which stay in the browser.
Options on the command line win over saved ones.

Right-click a process to act on it. Drag across a stretch of the timeline to add it up by app and
compare it with the same length just before.

The page is set in Berkeley Mono where that is installed and in the system's monospace font
elsewhere. The font is licensed, so systole neither includes nor sends it.

Single processes and connections go back 480 samples, which is two minutes at the
default rate. Before that, history holds the vitals at full resolution and the main
apps once a second. All of it is in memory and ends with the command.

Only this computer can connect, using the key in the printed link. To let others in:

```sh
systole serve --share lan                  # devices on your network
systole serve --share tailscale --control  # over Tailscale, allowed to end things
```

Each device enters a pairing code from the terminal. A code works once, and five
wrong tries replace it. Paired devices can only look unless you add `--control`.
They do see process names, command lines and service logs. A LAN connection is
plain HTTP, so use Tailscale on a network you do not trust.

## Commands

`systole help` lists every command, and `systole help COMMAND` its options. Add `--json` for the same
facts as data, and see `systole schema` for the units.

`run` keeps its last 200 results in `~/.local/state/systole/runs.ndjson`, readable
only by you. Recordings contain process names and connection addresses, so keep
them private.

Traffic by app counts TCP and needs no extra permission. UDP, which carries most
video calls and QUIC, appears only in the interface totals. Sockets of other users
show no app, and connections inside a container's own network are not visible.

## What the numbers mean

Diff compares snapshots from the same running host by PID and birth identifier.
It reports starts, exits and positive RSS changes. A process that starts and
exits between samples can be missed. CPU uses tenths of a percent, with 1000
representing one fully busy logical processor for a task. CPU counters use
busy and idle ticks. Disk and interface counters use cumulative bytes and
bytes per second. Disk totals exclude device mapper, md and zram layers, and
network totals exclude loopback and common virtual interface prefixes, because
both repeat traffic already counted. The details pane lists every device.
New or reset counters start at zero until a delta can be measured.

## Platforms

Systole runs as a normal user and never asks for more. What it may not read, it leaves out, and
`systole doctor` says what is missing.

**Linux** has everything. CPU, memory, processes, disks and network come from procfs and sysfs,
services and containers from cgroup v2, and hardware readings from hwmon, batteries, AMD DRM and
NVIDIA NVML. GPU use by process is NVIDIA only. The released binaries need glibc 2.36 or newer.

**macOS** has everything too, on Apple silicon. CPU, memory, processes and sockets come from the
kernel, disks and graphics from IOKit, power and clock speeds from IOReport, temperatures and fans from
the system controller, and services from launchd. Some of it means something slightly different there:

- Memory in use is counted the way Activity Monitor does it, and `systole why` warns when macOS itself
  reports memory pressure instead of at a fixed amount.
- Processes of other users are read through `ps` every two seconds. Their threads, files and disk use
  stay hidden.
- Services are launchd jobs and apps, with the helpers of each app counted towards it. Stopping one ends
  it, and launchd may start it again. Stopped jobs are listed too, except the hundreds that belong to
  macOS. The log is the job's own file, or else the last ten minutes of the system log.
- Containers are measured by asking their engine: Docker Desktop, OrbStack, Colima, Rancher Desktop
  or Podman. Set `DOCKER_HOST` to a `unix://` address to choose one yourself.
- There is no busy percentage for disks, no memory by process for the GPU, and no "time spent waiting",
  because macOS does not offer them.

**Windows** has a collector for the overall CPU, memory and the process list, which compiles but has never been run.

Missing counters appear as empty lists or zeros in the JSON output, so check `systole doctor`
before you automate on Windows.
