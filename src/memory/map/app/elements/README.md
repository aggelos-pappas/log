# Elements

The small pieces a message can hold, each in its own folder. Every card draws a message through them: the map's, the ones in a chat and the desktop app's.

```
what was sent ──▶ plan.ts ──▶ ELEMENTS[kind].draw ──▶ inside the message
(CardSent)                 └▶ ELEMENTS[kind].mark ──▶ an icon and a few words, where a card has one line
```

| Folder | Draws |
| --- | --- |
| [call](call/index.ts) | A voice call, a video call or a huddle: how it went and how long |
| [voiceNote](voiceNote/index.ts) | A voice note or a sound file, with its words |
| [picture](picture/index.ts) | Pictures, gifs and videos, in one grid |
| [sticker](sticker/index.ts), [file](file/index.ts), [place](place/index.ts), [contact](contact/index.ts), [payment](payment/index.ts) | What they are called |
| [link](link/index.ts) | A link: the post on X ([xPost](xPost/index.ts)), the page ([page](page/index.ts)), or a pressable row |
| [post](post/index.ts) | A shared post, reel or story |
| [forward](forward/index.ts) | A forwarded message, with its own elements inside |
| [poll](poll/index.ts), [checklist](checklist/index.ts) | The question or title, and each line |
| [reaction](reaction/index.ts), [event](event/index.ts) | An emoji, or what happened in the chat |
| [unreadable](unreadable/index.ts), [unknown](unknown/index.ts) | What log can't open or doesn't know |

[index.ts](index.ts) holds the list (`ELEMENTS`), `drawSent`, `lineOf` and `elementsCss`, the one stylesheet each page loads. [kit.ts](kit.ts) and [glyphs.ts](glyphs.ts) hold what they share. [line.ts](line.ts) is the one-line form without the browser, so log's server can load it.

To add a kind: name it in [`CONTENT_SCHEMA`](../../../../media/content/types.ts), give it a folder here and add it to `ELEMENTS`. Leaving it out doesn't compile.
