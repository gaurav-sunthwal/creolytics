# Creolytics website and client portal

The public site, the free tools and the client portal (`/app`). Every screen reads from the API in `../backend`, so start that first. There is no sample data: an empty database shows empty screens.

Needs Node 22 or newer and pnpm.

```bash
pnpm install
pnpm dev      # http://localhost:3000
pnpm test
pnpm lint
pnpm build
```

| Setting (`.env.local`, or Vercel) | What it is for |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | The API's address. Required |
| `NEXT_PUBLIC_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_APP_ID` | Sign-in. Required |
| `NEXT_PUBLIC_SITE_URL` | The public address of this app |
| `CONTEXT_DEV_API_KEY` | Live profile look-ups, one credit per new profile, then kept for a day |
| `LOOKUP_KEY` | The same value as on the API. Adds audience checks and growth to a look-up |

`src/lib/services` holds the calls the screens make. The business rules are in the API.
