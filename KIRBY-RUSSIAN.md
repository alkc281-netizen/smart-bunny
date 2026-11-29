# Kirby Russian ability help

Manual Kirby uses Russian titles and concise instructions inside the original native pause/help frame: normal Kirby and all 25 usable abilities. Text appears only after the native help-page fade finishes and disappears on native resume.

This is a display translation, not a complete ROM localization: title, file menu, stage names, story and ending text retain the original language. The existing USA Rev A cartridge is unchanged. Other NES games are unchanged. No save migration is needed; controls, game timing, audio and checkpoint formats are unchanged.

Validation: real-emulator coverage of all 26 help pages, native pause/resume, restoring existing snapshots, identical CPU and NES framebuffer, other-game isolation, five-game save/control checks, renderer checks and Safari visual inspection. Private cartridge and checkpoint fixtures are not included in the repository.

## Kirby sprite repair (2026-11-29)

JSNES 2.1.0's 8x16 renderer computes the top tile for odd OAM tile IDs as `(tile & 0xfe) - 1 + 256`, subtracting the table-select bit twice. This splits Kirby/enemy animation tiles and can draw stray lines on the pause illustration. The Kirby session now uses the hardware address `(tile & 0xfe) + (tile & 1) * 256`. Horizontal/vertical flips, palettes, priority and mapper latch callbacks remain supported. The fix is reapplied after every restore because JSNES recreates its PPU. The shared engine bundle and all other games are unchanged.

Regression coverage includes 24,576 sprite rows against an independent address/flip oracle, an old real-game checkpoint that visibly exercises the bug, identical CPU/timing compared with the unmodified core, deterministic graphics after another checkpoint round trip, native pause/resume, and Safari visual inspection. Existing NES hardware sprite limits remain unchanged.

Source inspected: https://github.com/bfirsh/jsnes/blob/v2.1.0/src/ppu/index.js (`renderSpritesPartially`). Related upstream report: https://github.com/bfirsh/jsnes/issues/771 .
