# Video Studio

Make a talking video from a script, 1 to 5 minutes, in any social media shape.

## What you can do
- **Avatars:** browse HeyGen's public avatar library (hundreds, loaded live as you scroll), or upload your own photo.
- **Voices:** browse 100+ HeyGen voices with previews and filters, clone your own voice from a sample (ElevenLabs), or lip-sync to a finished recording you upload.
- **Shapes:** 9:16, 1:1, 4:5, 16:9, 4:3, 21:9 or any custom ratio. Export re-frames the video in your browser.
- **Extras:** script templates, length meter, auto-saved script, saved cloned voice, "My videos" list, light and dark theme, phone and desktop layouts.

## Files
- `index.html`, `style.css`, `Script.js` (the name is case-sensitive)
- `functions/api/`: backend (`avatars`, `voices`, `voice`, `video`, `video/[id]`, `file`) served at `/api/...`
- `logo.png`, `favicon.ico`, `favicon.png`, `apple-touch-icon.png`

## Deploy on Cloudflare Pages
1. Workers & Pages, Create application, **Continue to Pages**, import this repo.
2. Framework preset None, build command empty, output directory `/`.
3. Settings, Variables and Secrets, add as **Secrets**: `HEYGEN_API_KEY`, `ELEVENLABS_API_KEY` (only needed for voice cloning), `ACCESS_CODE` (a password you choose).
4. Retry the deployment so the secrets take effect.

Never put API keys in these files or in GitHub.

## Notes
- Type the access code at the top of the page first. It unlocks the avatar and voice libraries.
- Library avatars and your photo are rendered by HeyGen. Shapes HeyGen does not offer (4:3, 21:9, custom) are made from the closest one and cropped on export.
- Rendering a 5 minute video can take several minutes. Export runs in real time, so keep the tab open.
- Use your own face and voice, or have written permission.
