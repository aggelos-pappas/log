# PixPlot

[Code](https://github.com/pleonard212/pix-plot) · MIT · read at commit `b61b25aa`

Yale's viewer for tens of thousands of pictures. The reference for switching arrangements and for sharper pictures up close.

## Take

- **One set of items, many arrangements.** `Layout.set` gives every item a target place and moves them all from old to new together. The items never disappear, so you can follow one across.
- **Pull back first.** It zooms out before the switch, so you see the whole move.
- **Pause loading during a move.** `LOD.update` does nothing while the camera flies or the layout changes.
- **Sharp only when near.** Small versions far away. Close up, it loads the real pictures near the camera from the middle outward, in a fixed number of slots, and frees the ones left behind.

## Files

| File | For |
| --- | --- |
| `pixplot/web/assets/js/tsne.js`, `Layout.prototype.set` | The switch |
| `pixplot/web/assets/js/tsne.js`, `LOD.prototype.update` to `clear` | Loading near the camera |
| `pixplot/web/assets/js/tsne.js`, `World.prototype.flyTo` | Flying to one item |
