# Video Studio

Front end for an AI avatar and voice-clone video tool (HTML, CSS, JavaScript).

Files: `index.html`, `style.css`, `Script.js` (the name is case-sensitive on Vercel and Cloudflare).

## Deploy
- Vercel: import the GitHub repo, framework "Other", no build command, output directory left empty.
- Cloudflare Pages: connect the repo, no build command, output directory `/`.

## Before it makes real videos
Set `API_BASE` at the top of `Script.js` to your backend URL. Keep provider API keys on the backend only, never in these files.
