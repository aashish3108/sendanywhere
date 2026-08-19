# SendAnywhere

Instant file transfers with a 6-digit key — a [SendAnywhere](https://send-anywhere.com)-style app built with Next.js 16, Drizzle ORM, and PostgreSQL.

Send files by drag & drop, get a 6-digit key (+ link & QR code), share it, and the receiver downloads with one click. Multi-file transfers are zipped on the fly; everything expires and is deleted after 10 minutes.

## How it runs

- **Local / sandbox** — files land on local disk (`storage/`), DB is a local PostgreSQL pool (`DATABASE_URL`).
- **Vercel (option B)** — files land in **Vercel Blob** (`BLOB_READ_WRITE_TOKEN`), DB is **Neon Postgres** (`POSTGRES_URL`, the native Vercel integration) via Neon's HTTP driver.

The backend is auto-detected from the environment: `BLOB_READ_WRITE_TOKEN` switches storage, `POSTGRES_URL` switches the database.

On Vercel, files never pass through a serverless function body: the browser uploads **directly to Vercel Blob** (multipart, with progress) using client tokens issued by `POST /api/upload`, then finalizes the transfer with a small JSON request. This bypasses the 4.5 MB serverless request body limit entirely.

## Local development

```bash
npm install
# ensure a PostgreSQL database is reachable via DATABASE_URL in .env
npx drizzle-kit push   # create the tables
npm run dev
```

## Deploy to Vercel

1. **Push the repo** (or link the project):

   ```bash
   npx vercel login
   npx vercel        # create + link a new Vercel project
   ```

2. **Attach storage** in the Vercel dashboard (Project → Storage):
   - **Postgres** (Neon integration) → injects `POSTGRES_URL`
   - **Blob** → injects `BLOB_READ_WRITE_TOKEN`

3. **Create the database schema** on Neon (run from your machine with the
   project's `POSTGRES_URL` — visible in Project → Settings → Environment
   Variables):

   ```bash
   DATABASE_URL="postgresql://..." npx drizzle-kit push
   ```

4. **Deploy to production:**

   ```bash
   npx vercel --prod
   ```

5. Open the deployed URL — upload a file and share the key. 🎉

### Notes & limits

- Max **20 files**, **500 MB each** (Vercel Blob single-upload cap), 2 GB per transfer.
- Transfers expire after **10 minutes** (`TRANSFER_TTL_MINUTES` in `src/lib/types.ts`); expired transfers (and their blobs) are deleted on access, with a lazy purge after uploads.
- Serverless function duration is capped at **60 s** (`vercel.json` + `maxDuration`). On a Pro plan you can raise `maxDuration` to 300 s for very slow connections.
- Files are stored as **private** blobs — they are only readable through the download endpoint, never via a public URL.
