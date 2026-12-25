# Map references

What the map has to do, and where to look for each part. Read this before changing the map.

The first map came from a kit whose code was not ours, so it was removed. log's data side stayed. This folder is what we build our own drawing from. Nothing here is copied from that kit: only what it did is written down, in our words.

## What the map does

| Job | What you see | Where the idea is worked out |
| --- | --- | --- |
| Regions | Memories sit together by topic, each area with a name | [WizMap](wizMap.md), [Embedding Atlas](embeddingAtlas.md) |
| Zoom changes what is drawn | Far: areas and names. Middle: faces. Near: real cards | [WizMap](wizMap.md), [PixPlot](pixPlot.md) |
| Names never flicker or overlap | A name appears at one zoom and stays from there in | [Embedding Atlas](embeddingAtlas.md) |
| Moving around | Drag to pan with a little glide, scroll to zoom at the cursor | [Infinite Canvas](infiniteCanvas.md) |
| Four arrangements | Topics, Time, Apps, People. The same items fly to new places | [PixPlot](pixPlot.md) |
| Find | Matches gather in the middle, the rest fades back | [Fabric Explorer](fabricExplorer.md) for the behaviour |
| Open one | A card opens with the conversation around it | [Fabric Explorer](fabricExplorer.md) for the behaviour |
| Only draw what is near | Cards load around the camera and are dropped behind it | [Infinite Canvas](infiniteCanvas.md), [PixPlot](pixPlot.md) |

What we built from this, and what is still missing: [build.md](build.md).

## The references

Checked on 2026-12-23. "Use" says what we may take.

| Reference | Live | Licence | Use |
| --- | --- | --- | --- |
| [WizMap](https://github.com/poloclub/wizmap) | [demo](https://poloclub.github.io/wizmap/), opened and tried | MIT | Code and ideas |
| [Embedding Atlas](https://github.com/apple/embedding-atlas) | [examples](https://apple.github.io/embedding-atlas/examples/), the example did not finish loading here | MIT | Code and ideas |
| [Infinite Canvas](https://github.com/edoardolunardi/infinite-canvas) | [demo](https://tympanus.net/Tutorials/InfiniteCanvas/), stayed on its loading screen here | MIT | Code and ideas |
| [PixPlot](https://github.com/pleonard212/pix-plot) | none checked | MIT | Code and ideas |
| [Fabric Explorer](https://fabric.so/features/explorer) | product page read, the product itself not opened | Closed product | Look only, take no code |

Also checked, not needed now:

| Reference | Why not now |
| --- | --- |
| [cosmos.gl](https://github.com/cosmosgl/graph) (MIT), [regl-scatterplot](https://github.com/flekschas/regl-scatterplot) (MIT) | Built for up to a million points. The map holds about a thousand |
| [deepscatter](https://github.com/nomic-ai/deepscatter) | Same scale, and its licence is not a standard open one: read it before using anything |
| [tldraw](https://github.com/tldraw/tldraw) | A whole editor, with its own licence |
| [Kinopio](https://github.com/kinopio-club/kinopio-client) | Cards you place by hand, not a map that lays itself out. Not a standard open licence |
| [MSAGL-JS](https://github.com/microsoft/msagljs) (MIT) | Zoom levels for graphs with lines between nodes. Worth a look if the map draws who knows who |
| [Supercluster](https://github.com/mapbox/supercluster) (ISC) | Merges nearby points into counts. Useful if the map grows past several thousand |

## Get their code

```powershell
bun src/memory/map/app/reference/fetchCode.ts
```

This puts the files each note names into `reference/code/`, at the exact commits the notes describe. That folder is not in git.

If code is taken from one of them, not just the idea, keep its copyright line with it.
