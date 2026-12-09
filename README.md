# University of Portsmouth AI Society website

[Homepage](https://uopaisociety.github.io/) · [Join](https://uopaisociety.github.io/join/) · [Projector QR](https://uopaisociety.github.io/qr/) · [Partnerships](https://uopaisociety.github.io/partnerships/)

The [Society repository](https://github.com/uopaisociety/society) holds governance, planning, sponsorship guidance and canonical [brand assets](https://github.com/uopaisociety/society/tree/main/brand). Read the brand instructions and tokens there before editing. This site uses the original university lockup, marine background field from the navy 5:3 template, and self-hosted Latin fonts with their licences in public/fonts.

## Local work

Use Node 24 and npm. Run `npm ci`, then `npm run dev`. For browser tests, run `npx playwright install chromium`, `npm run build` and `npm test`. The tests serve dist on a temporary loopback port. Set CHROME_CHANNEL=chrome to use installed Chrome. Set PUBLIC_WHATSAPP_READY=true for **both** build and test to test the active form with simulated Turnstile verification.

## Publishing

On main, the Pages workflow tests the active flow, checks Worker readiness and builds the copy to publish. A failed health check selects the email and UPSU fallback. **Rerun Publish Society website after activating or pausing WhatsApp.** Only the [WhatsApp backend](https://github.com/uopaisociety/whatsapp) controls admission. The site contains a public Turnstile key and no invitation or secret.

The static projector QR encodes https://uopaisociety.github.io/join/ and stays valid through invite resets. Do not embed a WhatsApp link in the page or QR. Edit the projector in public/qr and the interactive prospectus in public/partnerships. Preserve the #roi fragment. The old /society/ paths are maintained by the Society repository.

Existing prints made from a direct WhatsApp invite cannot follow this redirect. Replace those with the permanent join address.

## WhatsApp links

Use [Instagram](https://uopaisociety.github.io/join/whatsapp/?ref=instagram), [Inbox](https://uopaisociety.github.io/join/whatsapp/?ref=inbox), [Welcome email](https://uopaisociety.github.io/join/whatsapp/?ref=welcome_email) and [Linktree](https://uopaisociety.github.io/join/whatsapp/?ref=linktree) for the direct sign-up flow. The dedicated route runs Turnstile automatically, then asks the Worker for the current invite. It keeps a manual button visible for browsers that block navigation. If verification is unavailable, visitors can retry or request an invite by email.

The general /join/ route still offers UPSU membership. The projector remains pointed at /join/. The direct WhatsApp page always checks availability at request time.
