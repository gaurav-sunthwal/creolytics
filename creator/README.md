# Creolytics for creators

Where Instagram creators list themselves, set their price and work with brands. The plan, the rules and the Meta setup are in `../docs/creator-portal.md`.

```bash
pnpm install
pnpm dev     # http://localhost:3003. Needs the API on port 8000: cd ../backend && uv run python -m scripts.dev
pnpm test
pnpm lint
pnpm build
```

| Variable | What |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | The API |
| `NEXT_PUBLIC_FIREBASE_*` | The same four as the other portals. Without them, `NEXT_PUBLIC_DEV_AUTH=1` takes any name locally |
| `NEXT_PUBLIC_SITE_URL` | This portal's address |
| `NEXT_PUBLIC_MAIN_SITE_URL` | The brand site, for its privacy and terms pages |

There is no demo mode: every screen needs the API. `components/deal.tsx` and `lib/deals.ts` are the same files as in `frontend/`.
