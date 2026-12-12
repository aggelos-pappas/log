# The log map card came up empty

A postmortem for the log map app card that drew nothing (or an old map) while the code being edited looked correct, and guidance for development mode with worktrees.

## What went wrong

1. **The app host ran from a different checkout.** Hermes' log plugin starts log's app host from a checkout path. A development worktree on an older branch was that path, so edits made in the main checkout never reached the card. The card drew the code that checkout had, not what was being edited.
2. **The process was kept alive across restarts.** By design it stayed up when Hermes closed, so it never loaded new code. Every later call reused the old build.
3. **The card kept its page.** An app card loads its page once. After a rebuild, the open card still shows the old page.
4. **The map's box was not wired to the data.** The widget's input listener watched `<input>` only, but the kit's box is a `<textarea>`; it also skipped any box whose placeholder contained "ask", and the map's box is "Search or ask". The ask message was forwarded to the model instead of re-running the map.

The symptom that made it confusing: the tool itself answered correctly (the `find` matches were in its result), so the data looked right while the view stayed wrong. The view is a separate program from the tool.

## What fixed it

- Start the app host from the installed `log` executable (`log appHost`), not a checkout path. The global install is a junction to the working checkout, so the app host always runs the current code.
- Update the installed Hermes plugin to the current code, then restart once.
- In the widget: match the real element and placeholder, re-run the map on input and on ask, and stamp a build tag in the page so the loaded build is visible.
- Open a new card after a rebuild.

## Development-mode guidance

- A git worktree is a separate checkout. A process started from one sees only that one. Check the process command line, not the directory you edit in.
- Long-lived processes keep the code they started with: app host, MCP server, watchers. Restart them after source changes.
- An open app card keeps the page it loaded. Open a new card.
- Keep a visible build tag in development views so you can tell which build is on screen.
- Prefer the installed executable for runtime processes; the junction makes it the current checkout.
- A leftover worktree directory holding only a `node_modules` junction is removed by deleting the junction (not the shared target), then the directory.

## Related

- Up: [Research and decisions](../README.md) · [MCP reload research](../mcpReload/research.md)
