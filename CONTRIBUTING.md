# Contributing

Everything is in `index.html`. The `core` script reads exports and has no page access, so `test.js` can run it in Node. The second script draws the page.

- **Keep it private.** No network requests, browser storage or outside files. The tests check for this.
- **Keep it one file**, with no dependencies or build step.
- **Test with made-up data.** Add a small invented sample to `test.js` for any new format. Never commit a real export.

Run `node test.js` before opening a pull request.

## Adding an app

1. Add its folder or file pattern to `SIGNS`, and its typical keys to `sniff`.
2. Map its section names to the shared categories in `APP_NAMES`.
3. If its chats have their own layout, handle them in `readApp`.
