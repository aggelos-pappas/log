# Infinite Canvas

[Code](https://github.com/edoardolunardi/infinite-canvas) · [article](https://tympanus.net/codrops/2026/01/07/infinite-canvas-building-a-seamless-pan-anywhere-image-space/) · [demo](https://tympanus.net/Tutorials/InfiniteCanvas/) · MIT · read at commit `528d811a`

Pictures floating in space you fly through, in Three.js. The reference for how moving should feel.

## Take

- **Glide.** Input changes a target speed. The real speed eases toward it (0.16 a frame) and the target dies down (0.9 a frame), so letting go coasts to a stop.
- **Load around the camera.** Space is cut into blocks. Only blocks near the camera exist.
- **Load less while moving fast.** Block updates wait 100 ms normally, 400 ms while zooming and 500 ms in a fast zoom.
- **Fade with distance.** Things far off in depth fade out instead of vanishing.
- **Keys.** WASD and the arrows move.

## Not this

- Its positions are random. Ours mean something.
- Zoom moves toward the middle of the screen. Ours should go to the cursor, as on a map.

## Files

| File | For |
| --- | --- |
| `src/infinite-canvas/scene.tsx` | Camera, input, fading |
| `src/infinite-canvas/constants.ts` | Every speed and distance |
| `src/infinite-canvas/utils.ts` | Blocks and how often they update |
