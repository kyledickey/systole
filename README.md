<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="docs/images/banner-light.svg">
    <img src="docs/images/banner-dark.svg" alt="systole. A system monitor you can rewind." width="100%">
  </picture>
</p>

<p align="center">
  <a href="https://github.com/kyledickey/systole/actions/workflows/ci.yml"><img src="https://github.com/kyledickey/systole/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
</p>

Something spiked a minute ago and it's already gone. Systole remembers it. Drag back along the
timeline and the whole screen returns to that moment, process list included, with the tallest peak
labelled by whatever caused it.

It runs in the terminal, as a live web page, and as plain commands for scripts and agents. One small
binary, no root, written in [Blood](https://blood-lang.org).

![The systole dashboard in a terminal](docs/images/terminal.png)

## Install

Linux (x86-64 and arm64, glibc 2.36 or newer) and macOS on Apple silicon:

```sh
curl -fsSL https://raw.githubusercontent.com/kyledickey/systole/main/install.sh | sh
```

This puts the latest release in `~/.local/bin` after checking its checksum. You can also take an
archive from [Releases](https://github.com/kyledickey/systole/releases), or
[build it yourself](docs/development.md).

## In the terminal

```sh
systole
```

| | |
| --- | --- |
| Drag a waveform, or ← → | Go back in time |
| `[` `]` | Jump between spikes |
| `space` | Pause, or return to live |
| `w` | Explain what is slowing the machine down |
| `/` | Filter |
| `esc` | Everything else: settings, twelve themes and all the keys |

The mouse works throughout. [All controls](docs/guide.md#the-dashboard)

## In the browser

```sh
systole serve
```

![The systole web page](docs/images/web.png)

Six hours of history, every core, a memory map, and what each app was doing at any point. Drag across
a stretch to see who was responsible for it.

Only your own computer can connect, unless you share it:

```sh
systole serve --share lan          # devices on your network
systole serve --share tailscale    # over Tailscale
```

Other devices pair with a one-time code and can only look, unless you add `--control`.
[More on sharing](docs/guide.md#the-web-page)

## In scripts

Every command prints text for people, or the same facts with `--json`.

```sh
systole status                     # the whole machine at a glance
systole why                        # what is slowing it down, worst first
systole top postgres               # the busiest matching processes
systole run cargo build            # measure a command, compare it with earlier runs
systole record day.ndjson          # save samples, then: systole replay day.ndjson
```

There are also `services`, `logs`, `net`, `disks`, `gpu`, `inspect`, `diff` and more.
See `systole help`.

## Platforms

| | Linux | macOS | Windows |
| --- | :-: | :-: | :-: |
| CPU, memory, processes | ✓ | ✓ | untested |
| Cores, disks, network, sensors | ✓ | | |
| GPUs | NVIDIA, AMD | | |
| Services, containers, traffic by app | ✓ | | |

Linux is complete. macOS is early, and there is no Windows release yet.
[Details](docs/guide.md#platforms)

## More

[Guide](docs/guide.md) · [Development](docs/development.md) · [Example config](example.conf) · [MIT license](LICENSE)
