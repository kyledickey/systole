# Development

Systole is written in [Blood](https://blood-lang.org) 0.0.25, and needs Clang and LLD to link.

```sh
blood pkg fetch            # once
blood build -o systole
./systole
```

## Layout

| Folder | What is in it |
| --- | --- |
| `src/sample` | Reads the machine. One file per source, all filling the same `Frame` |
| `src/report` | The commands that print, and the rules behind `systole why` |
| `src/tui` | The terminal dashboard |
| `src/web` | The web server, its history, and the page, which compiles to WebAssembly |
| `web` | The page's HTML, CSS and the little JavaScript it needs |
| `tests` | Unit tests, and a test that talks to a running server |

`src/web/assets.blood` is generated. After changing `web/` or anything in `src/`, run `web/build.sh`
and then build as usual. CI runs `web/build.sh --check` and fails when it was forgotten.

## Checks

```sh
blood check && blood lint && blood test
web/build.sh --check
tests/serve_test.py        # needs a built ./systole
tests/dashboard_test.py    # the same, opens the dashboard and visits every pane
tests/engine_test.py       # the same, with a made-up container engine
```

## Releasing

1. Set the version in `package.blood` and in `src/cli.blood`.
2. Commit, then `git tag v0.1.0 && git push origin v0.1.0`.

The release workflow tests and builds each target, then publishes the archives with their checksums
and `install.sh`. A tag that does not match the version fails. Run the workflow by hand to build the
archives without publishing.

Linux archives are built on Debian 12 for the oldest glibc systole supports, and for any processor of
their architecture. A local build is tuned to newer x86-64 processors instead. Set
`BLOOD_CPU=generic` to match the release.

## Measuring overhead

Run Systole, top with -d 0.25 and btop with update_ms set to 250 in separate
140 × 44 tmux sessions. Verify each pane PID. Let history fill for two minutes.
Over the next 20 seconds, measure the change in each process's user plus
system ticks from /proc/PID/stat. Divide by CLK_TCK and elapsed seconds,
then multiply by 100 for percent of one logical CPU. Multiply final RSS pages
by the system page size. Repeat under comparable workloads. These tools show
different metrics and retain different amounts of history.
