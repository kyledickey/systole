# Launch film

The film is 27 seconds at 1080p60. The finished videos are attached to the
[v0.1.0 release](https://github.com/kyledickey/systole/releases/tag/v0.1.0): `systole.mp4`, and
`systole-small.mp4`, which is under 10 MB.

It is made with [Bloodshot](https://github.com/anomalyco/bloodshot). To render it again, set up a Bloodshot
checkout and then:

1. Copy `systole.blood.txt` to `src/examples/flagship/systole.blood`. It has the extra ending so that Blood does not
   load it as part of systole.
2. Put these in `target/launch/`: `tui.mp4` from this folder, `docs/images/web.png`, Noto Serif Display
   ExtraCondensed SemiBold as `serif.ttf`, and Bloodshot's `assets/fonts/ibm-plex-mono-400.ttf` as `mono.ttf`.
3. Run `./scripts/bloodshot render systole`.
