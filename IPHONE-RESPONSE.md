# Immediate task feedback on iPhone

Short tap/correct/wrong/retry/jump effects now use the existing Web Audio context and decoded in-memory buffers. Starting a round preloads the effects. Repeated taps play immediately without new streamed-media HTTP requests. A cold effect arriving after 250ms, after a task change, profile switch or backgrounding is discarded to avoid delayed feedback on another question. Volume, stop/mute behavior, music continuity and NES exclusion remain supported.

Validation: 100 warmed tap/correct sounds start synchronously with zero HTTP requests; delayed feedback/profile isolation; existing audio lifecycle, school curriculum and report tests; math and Russian answer handlers progress while every HTTP request stays unresolved.

Diagnosis: external unauthenticated API probes from the Mac took 735–1118ms; these are not iPhone measurements. The answer handlers execute locally and do not await HTTP. The intentional 1000–1200ms positive-feedback interval remains unchanged. Lenovo administrative SSH was unavailable during diagnosis; external HTTPS remained responsive. No claim that all iPhone lag has been resolved without on-device confirmation.
