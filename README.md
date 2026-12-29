[![BloodPkg](https://bloodpkg.org/badge/kyledickey/systole.svg)](https://bloodpkg.org/pkg/kyledickey/systole/)

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="docs/images/banner-light.svg">
    <img src="docs/images/banner-dark.svg" alt="systole" width="100%">
  </picture>
</p>

<p align="center">
  <a href="https://github.com/kyledickey/systole/actions/workflows/ci.yml"><img src="https://github.com/kyledickey/systole/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
</p>

Systole is a system monitor for Linux and macOS. It shows CPU, memory, GPU, disk, network and
processes in your terminal or in a browser, and prints the same readings as text or JSON for scripts.

It is a single binary, runs without root, and is written in [Blood](https://blood-lang.org).

![The systole dashboard in a terminal](docs/images/terminal.png)

## Install

Linux (x86-64 and arm64, glibc 2.36 or newer) and macOS on Apple silicon:

```sh
curl -fsSL https://raw.githubusercontent.com/kyledickey/systole/main/install.sh | sh
```

This puts the latest release in `~/.local/bin` after checking its checksum. You can also take an
archive from [Releases](https://github.com/kyledickey/systole/releases), or
[build it yourself](docs/development.md).

## Terminal

Run `systole` to open the dashboard. The mouse works, and these keys cover most of it:

| Key | |
| --- | --- |
| `↑` `↓` | Select a process |
| `x` `z` `n` | End it, pause it, or lower its priority |
| `/` | Filter by name, command, user or pid |
| `v` | Switch between processes, services and network |
| `w` | Explain what is slowing the machine down |
| `←` `→` | Look back through the last two minutes |
| `esc` | Settings, themes and every other key |

The [guide](docs/guide.md#the-dashboard) lists all of them.

## Browser

```sh
systole serve
```

![The systole web page](docs/images/web.png)

The page adds per-core charts, a memory map, usage by app and six hours of history. Only your own
computer can open it unless you share it:

```sh
systole serve --share lan
systole serve --share tailscale
```

Other devices pair with a one-time code. They can look but not touch, unless you add `--control`.
[More on sharing](docs/guide.md#the-web-page)

## Scripts

```sh
systole status              # the whole machine at a glance
systole why                 # what is slowing it down, worst first
systole top postgres        # the busiest processes matching a name
systole run cargo build     # run a command and report what it used
```

Add `--json` to get data instead of text. `systole why` exits with 1 when it finds something serious.
`systole help` lists the rest, including services, logs, disks, connections and recordings.

## Platforms

| | Linux | macOS | Windows |
| --- | :-: | :-: | :-: |
| CPU, memory, processes | ✓ | ✓ | untested |
| Cores, disks, network, sensors | ✓ | ✓ | |
| GPUs | NVIDIA, AMD | Apple silicon | |
| Services, containers, traffic by app | ✓ | ✓ | |

Linux and macOS have everything. There is no Windows release yet.
[Details](docs/guide.md#platforms)

## More

[Guide](docs/guide.md) · [Development](docs/development.md) · [Example config](example.conf) · [MIT license](LICENSE)
