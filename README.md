# Video Studio

Make a talking video of yourself from a script: your photo, your cloned voice, 1 to 5 minutes, exported in any social media shape.

## How it works
1. **Voice:** ElevenLabs clones the voice sample and reads your script in it.
2. **Video:** HeyGen (Avatar 6) animates your photo with that audio.
3. **Export:** the browser re-frames the finished video to 9:16, 1:1, 4:5, 16:9, 4:3, 21:9 or a custom shape.

## Files
- `index.html`, `style.css`, `Script.js`: the site (`Script.js` is case-sensitive).
- `functions/api/`: the backend (Cloudflare Pages Functions), served at `/api/...` on the same address.
- `logo.png`, `favicon.ico`, `favicon.png`, `apple-touch-icon.png`: branding.

## Deploy on Cloudflare Pages
1. Workers & Pages, Create application, **Continue to Pages**, import this GitHub repo.
2. Framework preset: None. Build command: empty. Build output directory: `/`.
3. After the first deploy, open **Settings, Variables and Secrets** and add these as **Secrets** (Production):
   - `HEYGEN_API_KEY`
   - `ELEVENLABS_API_KEY`
   - `ACCESS_CODE` (any password you choose; anyone without it cannot spend your credits)
4. Redeploy (Deployments, Retry deployment) so the secrets take effect.

Never put API keys in these files or in GitHub.

## Notes
- The photo should be front-facing with your face centered. The video keeps the photo's shape, and export crops from the center.
- Voice cloning needs an ElevenLabs plan that includes instant voice cloning. The cloned voice is saved in your browser, so you only clone once.
- Rendering a 5 minute video can take several minutes. Export runs in real time, so keep the tab open.
- Use your own face and voice, or have written permission.
- To try the page without the backend, set `API_BASE = ""` in `Script.js` (demo mode).
