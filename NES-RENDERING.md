# Rounded NES display

All five manual NES games share the approved rounded-contour presentation filter: two Scale2x passes from the original 256×240 frame to a 1024×960 output canvas, followed by normal browser image scaling. The same filter is applied to Mario learning replays and discovered-secret clips. Sprites, backgrounds and the in-game HUD are processed together. Cartridges and emulator internals are unchanged.

The filter uses only colors already present in the frame. Its intermediate and output buffers are allocated once per renderer. The manual controller copies each completed NES frame into a persistent presentation buffer and flushes only the latest image once per animation callback, after native simulation/input processing. Catch-up frames are simulated normally without filtering superseded display images. No worker, asynchronous frame queue, controller delay or added emulation frame is introduced.

Save formats, original checkpoint keys, shared earned-time API, native pause detection, audio and device synchronization are unchanged. CSS smoothing is scoped to NES display canvases; album sticker rendering and touch-control geometry remain unchanged.

`verify-nes-rendering.cjs` checks every output pixel against all five approved title-preview assets, verifies source-frame immutability, last-frame coalescing and persistent allocations, and prints local CPU timing. On the development Mac, a local 150-frame warm measurement was about 1.3 ms median / 1.32 ms p95 per displayed frame; this is not an iPhone performance measurement.
