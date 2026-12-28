# Fixoni Admin

React and Vite dashboard for the Fixoni API. The backend runs separately.

## Local development

Use Node.js 22.12+ or 24 LTS. Run `npm ci`, copy `.env.example` to `.env.local`, configure the local API, then run `npm run dev`.

## Render Static Site

| Setting | Value |
| --- | --- |
| Branch | `main` |
| Root directory | Leave blank |
| Build command | `npm ci && npm run build` |
| Publish directory | `dist` |
| Environment | `VITE_API_BASE_URL=https://api.fixoni.online/api` |
| Rewrite | `/*` → `/index.html` with action **Rewrite** |

Serve the site at the domain root. After connecting `admin.fixoni.online`, set `ADMIN_PANEL_BASE_URL=https://admin.fixoni.online` on the backend for links in emails.

Production asks for the API key at runtime before admin sign-in. Vite variables are public in browser builds. Keep credentials out of the repository and production build settings.
