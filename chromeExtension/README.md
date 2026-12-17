# log: connect your accounts (Chrome extension)

One click connects the accounts you're already signed in to in Chrome, so nobody copies cookies or types passwords.

Click the extension icon. It looks at which of X, LinkedIn, Slack, YouTube, Instagram, Reddit and TikTok this browser is signed in to, and opens your log console with what it found. Each one gets a Connect button. Connecting hands that site's session to your own log workspace, which asks the platform who it belongs to and saves it only if the platform accepts it. The extension stores nothing and sends sessions only to your log console tab.

Facebook isn't offered: its accounts run through a proxy in the account's own country, which a browser session doesn't have. Discord, Gmail and Telegram don't sign in with browser cookies.

## Try it

1. Open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and pick this folder.
2. Sign in to the sites you use, then click the extension.

## Publish

Zip this folder and upload it to the Chrome Web Store from the ListeningKit developer account.
