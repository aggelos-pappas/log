# WizMap

[Code](https://github.com/poloclub/wizmap) · [live demo](https://poloclub.github.io/wizmap/) · MIT · read at commit `f0f4af47`

The closest thing to what we want: 63,000 paper abstracts as one map you can read.

| Far out | Zoomed in |
| --- | --- |
| ![Far: shaded areas with topic names](images/wizMapFar.jpg) | ![Near: single points](images/wizMapNear.jpg) |

## Take

- **Shaded ground.** Soft areas behind the points show where things are dense, before you can see any single one.
- **Names tied to zoom.** Topics are kept in a tree of tiles. `getIdealTopicTreeLevel` picks the level whose tiles are closest to 35 px wide on screen, so names get finer as you go in.
- **Crossfade between levels.** `drawTopicGrid` keeps the last two levels and fades one into the other.
- **Search beside the map.** Results light up where they are.

## Do better

- Zoomed right in it is still only dots. Ours turns into cards.
- Its names are keyword strings such as `translation-machine-neural`. log already names topics in plain words.

## Files

| File | For |
| --- | --- |
| `src/components/embedding/EmbeddingLabel.ts` | Names, levels, placement |
| `src/components/embedding/EmbeddingControl.ts` | Zoom and layer switches |
| `src/components/embedding/EmbeddingPointWebGL.ts` | Drawing many points |
| `src/components/search-panel/SearchPanel.ts` | Search results |
