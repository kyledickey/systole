# systole

A fast, feature-rich system monitor, written in Blood.

Systole reads like a bedside monitor. CPU, memory, GPU, disk and network each
get one colour, one full-width waveform and one large number, all on the same
time axis. Below them is the process list, with a details pane that follows
whatever you select. It runs in a terminal, including inside tmux or over SSH, and
`systole serve` opens the same readings as a live web page.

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

## Web page

`systole serve` opens a page in your browser, drawn by the same Blood code
compiled to WebAssembly.

- **Timeline.** Six hours by default, zooming from all of it to single samples.
  Point at a moment to see which apps were behind it, click to go back to it, or
  drag across a stretch to add it up and compare it with the same length just before.
- **The whole machine at once.** Every core over the last minute, what fills memory,
  GPUs, disks and volumes, network interfaces, waiting time and sensors. Click a
  heading for more.
- **Processes, apps, services and network.** Each row has its last minute. Search,
  sort, open for details, logs and controls, or right-click a process to act on it.
- **Memory map.** Every process as a block as large as its memory. Red means busy.
- **Settings.** Themes, text size, row height, columns, what 100% CPU means, how often
  to sample and how much history to keep. The last two belong to the server, apply to
  every open page, and are saved in `~/.systole-web.conf`. The rest stay in the browser.

The page is set in Berkeley Mono where it is installed and the system's monospace font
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

After changing `web/` or code the page uses, run `web/build.sh` and then build as
usual. It repacks `web_assets.blood`. `web/build.sh --check` reports a stale one.

## Command line

Every command prints text for people and, with `--json`, the same facts for scripts.
`systole help COMMAND` has the details.

| Command | Result |
| --- | --- |
| status | The whole machine at a glance |
| why | What is slowing it down, worst first. Exits 1 for something serious |
| top, inspect | Busiest processes, everything about one |
| services, logs | Containers and services with their own usage, recent log lines |
| net, disks, gpu | Bandwidth by app and connections, space and activity, GPU load |
| serve | The web page |
| end, pause, resume, renice | Change a process |
| start, stop, restart | Change a service or container |
| run, runs | Measure a command, compare it with earlier runs |
| record, replay, diff | Save samples, open them in the dashboard, compare two status files |
| doctor, schema | What works on this machine, and the units used |

```sh
systole why
systole top postgres --json
systole run cargo build
systole status --json > before.json
systole diff before.json <(systole status --json)
systole record session.ndjson --count 240
systole replay session.ndjson
```

`run` keeps its last 200 results in `~/.local/state/systole/runs.ndjson`, readable
only by you. Recordings contain process names and connection addresses, so keep
them private.

Traffic by app counts TCP and needs no extra permission. UDP, which carries most
video calls and QUIC, appears only in the interface totals. Sockets of other users
show no app, and connections inside a container's own network are not visible.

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
namespace. AMD per-process GPU metrics are pending.

macOS and Windows have experimental native CPU, memory and process collectors.
Both passed LLVM IR generation only. Services, traffic by app, waiting times and `run` need Linux or have not been tried there. Native linking and runtime validation,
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
