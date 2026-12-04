# ga-core

Shared pieces for the Gold Athletics Ask Marketing apps (`ga-hub`, `ga-design-requests`, `ga-outreach-requests`, `ga-kickoff`).

| Import | What it is |
|---|---|
| `@ga-ask-marketing/core/brand.css` | GA colors, fonts, buttons, cards and status chips |
| `@ga-ask-marketing/core/auth` | Cloudflare Access sign-in check (`verifyAccess`, `requireRep` middleware) |
| `@ga-ask-marketing/core/status` | The one request-status list every tool uses |
| `@ga-ask-marketing/core/api` | App-to-app calls for the hub's "My requests" list |

This repo is **public** on purpose: it holds no secrets, and Cloudflare's builds can install it without a token.
Never commit keys, rep data or client data here.

## Using it in an app

```json
"dependencies": { "@ga-ask-marketing/core": "github:ga-ask-marketing/ga-core#<commit or tag>" }
```

Pin a commit (or a tag) so one app's update never changes another app by surprise.
