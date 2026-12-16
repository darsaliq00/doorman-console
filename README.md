# Doorman Console

The web app for routers running [Doorman](https://github.com/darsaliq00/doorman).
The router serves it itself: open **http://doorman.lan** on any computer or
phone on the home network, and sign in with the router password or a Doorman
key. The router's own address still opens LuCI.

It covers what the Doorman phone app does: devices and the live network map,
WiFi and guest WiFi, the internet connection, backup internet, speed and lag
tests, SQM, the router itself (firmware, backup, schedules), people and the
activity log, the package store, AdGuard Home and VPNs. Both talk to the same
Doorman API on the router, so a change made in one shows up in the other.

## Layout

```
src/        the app: Preact + TypeScript, plain CSS
mock/       a pretend router for development (same API shapes as the real one)
public/     copied as is into the build
scripts/    size check run after each build
sw/         the service worker; the build fills in its file list
www/        the built app, committed: the router package takes it from here
```

## Working on it

Needs Node.js 20 or newer.

```sh
npm install
npm run dev        # http://localhost:5173/doorman/ against the pretend router
npm run build      # type-checks, builds into www/ and checks the size budget
npm run preview    # the built app, with its security policy, at :4173
```

The pretend router signs you in with the password `doorman` (owner) or the
keys `demo-admin` and `demo-viewer`.

The build fails when the app grows past its budget (gzipped): 60 KB of
JavaScript for the first page, 160 KB in all, 15 KB of CSS, 55 KB of fonts,
15 KB of app icons.
It lives on the router's flash. Pages other than Home are loaded the first
time they are opened.

## Putting it on a router

The `doorman-web` package in the Doorman repository installs `www/` into
`/www/doorman/` and sets up the `doorman.lan` name. To try a build on a router
that already has Doorman by hand:

```sh
scp -O -r www/* root@192.168.1.1:/www/doorman/
```

## From anywhere, and as an app

On the Router page the owner can turn on a tailnet address,
`https://<router>.<tailnet>.ts.net/`, made with `tailscale serve` (Doorman's
`router/doorman/remote.uc`). It needs the router signed in to Tailscale and
HTTPS certificates turned on for the tailnet (Tailscale admin console, DNS).
It serves the web app and its API, not LuCI.

Over that address browsers offer to install the web app (Install in Chrome and
Edge, Add to Home Screen on iPhone). The service worker keeps the app's own
files so it opens at once; the router's API is never cached. On
`http://doorman.lan` browsers allow neither, so there it stays a web page.

## Licence

GPL-3.0-or-later, with an attribution term: see LICENSE and NOTICE.

Based on Doorman by Mohammad Saliq (https://github.com/darsaliq00).
