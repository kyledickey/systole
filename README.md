# systole

A fast, feature-rich system monitor, written in Blood.

Systole reads like a bedside monitor. CPU, memory, GPU, disk and network each
get one colour, one full-width waveform and one large number, all on the same
time axis. Below them is the process list, with a details pane that follows
whatever you select. It runs locally, including inside tmux or over SSH.

The timeline is the point. Drag anywhere on the waveforms and the whole screen,
process list included, goes back to that moment. The tallest CPU peak in view is
labelled with the process behind it.

## Build

Tested with Blood 0.0.25 on x86-64 Linux. Install [Blood](https://github.com/anomalyco/blood)
and Clang, then run these commands from the checkout.

```sh
blood test
blood check
blood lint
blood build -o systole
./systole
```

Run as a normal user. Systole uses native calls and the permissions of the
launching account. It never requests elevation. On Linux the current build
uses glibc's pidfd functions for process signals and optionally loads NVML.
A UTF-8 terminal of at least 48 × 12 is required. 140 × 40 or larger shows everything.

## Use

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
and the JSON output keep the raw value in `cpu10` and the smoothed one in `load10`.

Themes: Systole, Plasma, Venous, Bedside, Marrow, Ink, Tokyo Night, Catppuccin,
Gruvbox, Rosé Pine, and two light ones, Serum and Smear. To add your own, put a
`palette=` line in `~/.systole.conf`. [example.conf](example.conf) shows the format.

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
./systole --interval 500 --history 960
./systole --config example.conf
```

## CLI and recordings

```sh
./systole snapshot > before.json
./systole top --limit 8
./systole inspect 1234
./systole doctor
./systole schema
./systole groups
./systole sockets
./systole stream --interval 250 --count 120 > session.ndjson
./systole replay session.ndjson
./systole snapshot > after.json
./systole diff before.json after.json
```

Stream emits one JSON object per line until interrupted or the count is
reached. Replay loads the last history window, starting at its oldest sample.
Raise --history up to 2400 to inspect longer recordings. Each line is limited
to 64 MiB during replay. Use recordings from the same build. Recordings contain
process names, PIDs and device data. Keep them private.

Diff compares snapshots from the same running host by PID and birth identifier.
It reports starts, exits and positive RSS changes. A process that starts and
exits between samples can be missed. CPU uses tenths of a percent, with 1000
representing one fully busy logical processor for a task. CPU counters use
busy and idle ticks. Disk and interface counters use cumulative bytes and
bytes per second. Disk totals exclude device mapper, md and zram layers, and
network totals exclude loopback and common virtual interface prefixes, because
both repeat traffic already counted. The details pane lists every device.
New or reset counters start at zero until a delta can be measured.

## Platform status

Linux is the tested platform. CPU, memory, swap, process, block and network
data come from procfs and sysfs. Hardware readings come from hwmon, battery,
AMD DRM and NVIDIA NVML counters where available. Cgroup v2 discovery covers common system-level
service and container locations. Socket data covers the current network
namespace. Per-process traffic and AMD per-process GPU metrics are pending.

macOS and Windows have experimental native CPU, memory and process collectors.
Both passed LLVM IR generation only. Native linking and runtime validation,
per-core charts, disk, network, and sensor support remain open on those systems.
macOS available memory is estimated from free and inactive pages. Missing
counters can appear as empty arrays or zero values. Run `systole doctor` before
using these results for automation.

## Repeat the Linux overhead check

Run Systole, top with -d 0.25 and btop with update_ms set to 250 in separate
140 × 44 tmux sessions. Verify each pane PID. Let history fill for two minutes.
Over the next 20 seconds, measure the change in each process's user plus
system ticks from /proc/PID/stat. Divide by CLK_TCK and elapsed seconds,
then multiply by 100 for percent of one logical CPU. Multiply final RSS pages
by the system page size. Repeat under comparable workloads. These tools show
different metrics and retain different amounts of history.

# License

MIT
