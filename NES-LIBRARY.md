# Shared NES game library

The game entry opens eight illustrated cards: Super Mario Bros., The Little Mermaid, Kirby's Adventure (USA Rev A), Chip 'n Dale Rescue Rangers, DuckTales, DuckTales 2, Bubble Bobble, and Adventures of Lolo. Children use their existing shared earned-minute bank; parents retain unrestricted access. Opening the picker does not spend minutes. Switching games saves and pauses the old session before resuming the same remaining bank.

Original Mario learning routes, secrets and sequential manual progression are unchanged. All games use their own original title screen, sound. Lolo uses a dedicated emulator pause; other games use native START pause. Non-Mario games use controller 1 only (Chip and Dale has simultaneous multiplayer). Touch, keyboard release recovery and foreground/background handling share the existing manual controller.

Checkpoint storage remains local IndexedDB `bunny-mario-saves/states`. Mario retains `<player>:original`; added games use `<player>:nes:<game-id>`. Saved envelopes carry gameId; legacy untagged saves are accepted only for Mario. No save, child profile, reward, album position or balance migration is required. Game checkpoints remain local to the browser; academic progress and earned minutes retain the existing server synchronization.

The private deployment provides the seven non-Mario cartridges in `assets/emulation/nes/` and eight title previews in `assets/emulation/covers/`. Cartridge headers, sizes, mapper numbers and CRC32 are verified before launch. Public GitHub contains code and checks only. Private files require an authenticated profile on the external site.

Native pause detection is specific to the verified revisions: Chip/Dale `$98 == 1`, DuckTales `$E6 == 1`, DuckTales 2 live main-stack return `$C327` from its native item/pause loop (`JSR $C000` at `$C325`), Bubble Bobble `($16 & 2) == 0 && $0F == $11`, Mermaid live coroutine return address `$EB7B` using saved stack pointer `$82`, Kirby active script bank `$38`, PC `$AFC9–B044`, excluding free script slots. Mario continues using `$0776`.

Validation: `verify-nes-library.cjs` boots real cartridges, checks deterministic CPU save restoration, native pause/resume including paused save restoration, and controller isolation. `verify-nes-picker.cjs` verifies all cards, independent game/profile keys, retained Mario saves and unknown-ID fallback. Existing input, pause, sequential progression, access, audio, reports and mixed-mission checks remain applicable.
