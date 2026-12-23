# What we built

What the map app does today from these references, and what is still missing. Written 2026-12-23. The app is in the folder above; run it with `bun --bun vite` on port 5180.

| Job | Built | Where |
| --- | --- | --- |
| A globe of dots | Every memory is a dot on a ball. Dots of one topic group make a land with an uneven coast, and each land has a white name card that opens when you point at it. The ball turns when you drag it, and dots shrink and thin towards its edge. This is the kit's own map (`ContextMapPage` with `path: "depth"`), rebuilt | [globe.ts](../mapView/globe.ts), [dots.ts](../mapView/dots.ts), [lands.ts](../mapView/lands.ts) |
| Three levels | All the lands, then one land with its parts named, then one part as cards. Click or push the wheel to go in; Escape, the path at the top or the wheel goes back. One spin of the wheel moves one level | [mapView/index.ts](../mapView/index.ts) |
| The sphere shader | Two parts. The dots are bent onto the ball in a WebGL2 vertex shader (`onGlobe`). At the last level each dot turns into its card and the cards sit on a rounded lens: the one you point at is biggest, the rest shrink, dim and slide to the rim. The wheel and arrow keys step from card to card, and dragging slides the lens | [dots.ts](../mapView/dots.ts), [sphereLens.ts](../mapView/sphereLens.ts), [cardLens.ts](../mapView/cardLens.ts) |
| Names never overlap | Each name asks for its space before it shows, the largest first. It steps aside from the bars and the screen's edge, and only as many show as fit; the rest show when you point at them | [names.ts](../mapView/names.ts) |
| Four arrangements | Topics, Time, Apps, People. The dots travel from one to the next | [lands.ts](../mapView/lands.ts), [mapView/index.ts](../mapView/index.ts) |
| Find | A search reads log's own store and lays what it finds on the card lens | `/api/map/find` in [apiServer.ts](../apiServer.ts) |
| Open one | A card opens with the conversation around it | `/api/map/item` in [apiServer.ts](../apiServer.ts) |
| Notification screens | One screen for each kind of notification, on every platform | [screens](../screens/) |
| Moving between screens | The launch film's ring: cards leave into a tilted ring, turn, and the next ones come round it and rest in their usual place. Back turns it the other way. The ring keeps turning while a platform loads | [ring](../ring/) |
| Pages, not a list | A platform's cards are split into pages that fit the screen and drift gently. A small scroll leans the page and springs back; a full one sends it round the ring and brings the next page in, one page per push. Arrow keys and the dots on the right do the same. On a notification screen a scroll goes to the next screen. The push rules come from the kit's map | [pages](../pages/) |
| Focus under the mouse | The card nearest the mouse comes forward. The others sink back, dim and soften the further they are from it, and cards near the screen's edges fall away as on a sphere. This is the kit's lens view, tuned for bigger cards | [lens](../lens/) |

## Still missing

- The card level keeps about 50 cards on screen. In the desktop app's browser pane, at 900 by 680, holding the wheel down there runs at about 90 frames a second (it was about 20), and opening a group of 869 memories holds one frame for about 0.1 s.
- The map reads about a thousand items at once. It has not been tried with more.
