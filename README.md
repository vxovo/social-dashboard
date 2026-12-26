# Social Dashboard

See what is in your Instagram, Snapchat, TikTok and Facebook data exports. It is one HTML file that works offline, with no account, API or install.

![Overview with charts for several apps, using made-up data](docs/screenshot.png)

## Use it

1. Download `index.html` and open it in a recent version of Chrome, Edge, Firefox or Safari.
2. Drop in the zip files you got from the apps. Each app is recognised automatically, and you can open several at once.

You can then look through messages, likes, comments, followers, snaps, watched videos, searches and media, for one app or all of them together.

## Get your data

Choose **JSON** wherever the app offers it.

- **Instagram and Facebook:** Settings > Accounts Center > Your information and permissions > Export your information. Choose "All time".
- **Snapchat:** Settings > My Data. Turn on "Export JSON files", and include chat media if you want photos.
- **TikTok:** Settings and privacy > Account > Download your data.

## Privacy

- Your files are read inside the browser tab and are never uploaded. The page's Content Security Policy blocks its own network requests.
- The page saves nothing. Closing or reloading the tab clears everything you opened.
- Your original export files stay on your computer until you delete them.

## Limits

- Only data that is in the export can be shown. Messages the app already deleted are not in there.
- Snapchat and TikTok do not fully document their formats. The readers are tested with made-up samples, so some sections of a real export may be missing or mislabelled.
- Snapchat's HTML export is not read. TikTok's TXT export has basic support.

If something is missing, open an issue that names the app and section. Please do not attach your export: it contains private data.

## Tests

```
node test.js
```

Needs a recent version of Node.js. The HTML checks also need Edge or Chrome, and are skipped if neither is found.

## Contributing

Bug reports and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)

Not affiliated with Instagram, Facebook, Snapchat or TikTok.
