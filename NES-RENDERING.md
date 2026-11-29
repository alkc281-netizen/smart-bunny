# Light NES display

All five manual NES games share the approved rounded-contour presentation filter: one Scale2x pass from the original 256×240 frame to a 512×480 output canvas, followed by normal browser image scaling. The same filter is applied to Mario learning replays and discovered-secret clips. Sprites, backgrounds and the in-game HUD are processed together. Cartridges and emulator internals are unchanged.

The filter uses only colors already present in the frame. Its output buffers are allocated once per renderer. The manual controller copies each completed NES frame into a persistent presentation buffer and flushes only the latest image once per animation callback, after native simulation/input processing. Catch-up frames are simulated normally without filtering superseded display images. No worker, asynchronous frame queue, controller delay or added emulation frame is introduced.

Save formats, original checkpoint keys, shared earned-time API, native pause detection, audio and device synchronization are unchanged. CSS smoothing is scoped to NES display canvases; album sticker rendering and touch-control geometry remain unchanged.

`verify-nes-rendering.cjs` checks original colors, opaque output, unchanged native source frames, the 512×480 presentation dimensions, last-frame coalescing and persistent allocations. The lighter filter supersedes the previous stronger two-pass rendering after user feedback. There is no additional blur.
