# Embedding Atlas

[Code](https://github.com/apple/embedding-atlas) · [examples](https://apple.github.io/embedding-atlas/examples/) · MIT · read at commit `54e20115`

Apple's viewer for large sets of text. The best label code of the four.

## Take

- **Work out names once, not every frame.** For every pair of names it finds the zoom at which they stop touching. Each name then gets one range of zoom where it shows. No name blinks while you zoom. The method is from Been, Daiches and Yap, "Dynamic Map Labeling", 2006.
- **Priority.** When two names clash, the bigger topic wins and the smaller one waits until you are closer.
- **Labels keep their old answer while the new one loads.** `LabelLayers` drops results that are out of date.

Our version is smaller: a name shows from the first zoom where it touches no more important name, and stays from there in.

## Files

| File | For |
| --- | --- |
| `packages/component/src/lib/dynamic_label_placement/dynamic_label_placement.ts` | The method, 135 lines |
| `packages/component/src/lib/embedding_view/labels.ts` | Sizes and zoom ranges per level |
| `packages/component/src/lib/embedding_view/label_layers.ts` | When to work names out again |
| `packages/component/src/lib/text_summarizer/text_summarizer.ts` | Naming an area from its words |
