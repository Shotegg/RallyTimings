# Rally Timings

Static GitHub Pages calculator for synchronized Kingshot marches.

The calculator uses:

```text
time = ceil(5 + distance × 1300 / (1300 + distance) × 60 / (11 × speedBuff))
speedBuff = 1 + speed% / 100
```

Player coordinates describe a 2×2 object; target coordinates are the lower-left coordinates. The calculator uses the centres of the objects: `+1` for 2×2 targets and players, and `+3` for the 6×6 castle.

## Publish with GitHub Pages

In the repository's **Settings → Pages**, choose **Deploy from a branch**, then select `main` and the `/ (root)` folder. GitHub will publish the site at `https://shotegg.github.io/RallyTimings/`.

## Target tabs and MightPulse

Every player appears in every target tab, with an independent inclusion toggle per target. Existing disabled players are migrated as disabled for all targets; other existing players are enabled for all targets. Allies and enemies are labels and both participate in a target's calculation when enabled.

To import the top 20 Mystic Trial players, run `node server.js` in this folder and open http://127.0.0.1:8765. Enter your own MightPulse API key, kingdom ID and side, then select players to add. The local server forwards the key to MightPulse without storing it. The API does not permit the browser's cross-origin preflight, so importing is unavailable on static GitHub Pages; other calculator features still work there. Browser storage is separate for each origin, so export and import JSON if moving between the local server and GitHub Pages. Cached or missing coordinates are identified in the preview.

The existing calculation behavior is preserved: specified arrival mode includes an additional five-minute rally preparation time in departure calculations; buffer mode does not.

## Cloudflare Worker setup

1. Sign in to Cloudflare and open Workers & Pages. Create an application using Create Worker and deploy it.
2. Open the Worker, choose Edit code, replace the example code with the complete contents of `mightpulse-worker.js`, then deploy the new version.
3. Copy the Worker's `https://...workers.dev` URL into the Cloudflare Worker URL field in RallyTimings. The default Worker URL is configured in the site. Any change to it is saved in this browser; the MightPulse key is not saved.
4. Open the Worker URL itself to confirm it says it is ready, then enter your MightPulse key, kingdom and side in RallyTimings and select Find players.

The Worker accepts requests from `https://shotegg.github.io`, the local server on port 8765, and Live Server on port 5500. If hosting on another domain, add its origin to `allowedOrigins` in the Worker and deploy again. Only use a Worker you trust: it receives the user's API key and forwards it to MightPulse. Access controls on browser origins are not a substitute for authenticating the Worker against non-browser clients.

The target view displays each player's pets and remaining time. Toggling pets there changes the player's shared pet state for every target. The buffer field controls the first departure in buffer mode and is included in JSON exports.
