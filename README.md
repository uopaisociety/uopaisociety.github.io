# University of Portsmouth AI Society website

[Homepage](https://uopaisociety.github.io/) · [Membership](https://upsu.net/groups/8f8dp/ai-society) · [Projector QR](https://uopaisociety.github.io/qr/)

The [Society repository](https://github.com/uopaisociety/society) holds governance, planning, sponsorship guidance and canonical [brand assets](https://github.com/uopaisociety/society/tree/main/brand). Read the brand instructions and tokens there before editing. This site uses the original university lockup, marine background field from the navy 5:3 template, and self-hosted Latin fonts with their licences in public/fonts.

## Local work

Use Node 24 and npm. Run `npm ci`, then `npm run dev`. For browser tests, run `npx playwright install chromium`, `npm run build` and `npm test`. The tests serve dist on a temporary loopback port. Set CHROME_CHANNEL=chrome to use installed Chrome. WhatsApp verification is simulated in browser tests.

## Publishing

On main, GitHub Pages publishes the tested build. Only the [WhatsApp backend](https://github.com/uopaisociety/whatsapp) controls admission. The site contains a public Turnstile key and no invitation or secret.

The projector QR and its link go to https://uopaisociety.github.io/join/whatsapp/?ref=qr. Keep the image and link in sync. Never embed a raw WhatsApp invite.

The homepage and old /join/ links take students to UPSU membership. Replace older /join/ prints with the new projector QR for WhatsApp. The retired /partnerships/ URL returns to the homepage.

## WhatsApp links

Use [Instagram](https://uopaisociety.github.io/join/whatsapp/?ref=instagram), [Inbox](https://uopaisociety.github.io/join/whatsapp/?ref=inbox), [Welcome email](https://uopaisociety.github.io/join/whatsapp/?ref=welcome_email) and [Linktree](https://uopaisociety.github.io/join/whatsapp/?ref=linktree) for the direct sign-up flow. The dedicated route runs Turnstile automatically, then asks the Worker for the current invite. It keeps a manual button visible for browsers that block navigation. If verification is unavailable, visitors can retry or request an invite by email.

The direct WhatsApp page checks availability at request time.
