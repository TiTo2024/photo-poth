# Project Structure Guide

## Top-Level Layout

```text
photo poth/
├── client/                 React + TypeScript frontend
│   ├── api/                 Vercel Node.js Functions
│   └── src/server/          S3-compatible storage and Neon database helpers
├── package.json            Root package entry
├── SRS.md                  Software requirements
├── PROJECT_STRUCTURE.md    This development guide
└── Sony.pdf                Supplied assessment and brand reference
```

## Frontend Structure

```text
client/
├── api/                    Vercel Function routes
├── public/assets/          Welcome, campaign, product, and wordmark images
├── src/
│   ├── components/         Screen and UI components
│   ├── hooks/              Browser/camera lifecycle logic
│   ├── lib/                Canvas framing logic
│   ├── server/             Server-only storage and database helpers
│   ├── services/           HTTP API calls
│   ├── App.tsx             Screen routing/state
│   ├── App.css             Shared responsive and visual styles
│   └── index.css           Global variables and base styles
├── package.json
└── vite.config.ts          Vite dev-server setup
```

## Which File Controls Each Page

| Page | Component | Main visual styles | State/API logic |
| --- | --- | --- | --- |
| Welcome | `client/src/components/WelcomeScreen.tsx` | `client/src/App.css` | `client/src/App.tsx` |
| Camera | `client/src/components/CameraScreen.tsx` | `client/src/App.css` | `client/src/hooks/useCamera.ts` |
| Review | `client/src/components/ReviewScreen.tsx` | `client/src/App.css` | `client/src/lib/photoFrame.ts` |
| Result/QR | `client/src/components/ResultScreen.tsx` | `client/src/App.css` | `client/src/services/photoApi.ts` |
| App flow | `client/src/App.tsx` | `client/src/App.css` | `client/src/App.tsx` |

## Assets to Replace

Place replacement files in `client/public/assets/`.

| Asset | Current file | Used on |
| --- | --- | --- |
| Welcome product image | `headphones.jpg` | Welcome and camera fallback context |
| Midnight Blue product | `headphones-midnight.jpg` | Welcome detail panel |
| Foldable-design product | `headphones-foldable.jpg` | Available product asset |
| Creator/campaign image | `campaign-creator.jpg` | Welcome gallery |
| Listener/campaign image | `campaign-listener.jpg` | Welcome gallery/camera fallback |
| Sony black wordmark | `sony-black.png` | Portrait frame header |
| Sony white wordmark | `sony-white.png` | Portrait frame footer |

When replacing an image, keep the same filename and extension unless you also update the matching `src` path in the component or `photoFrame.ts`.

## Where Visual Text Is Defined

- Welcome campaign copy: `WelcomeScreen.tsx`
- Camera instructions and countdown label: `CameraScreen.tsx`
- Review copy: `ReviewScreen.tsx`
- Result/QR copy: `ResultScreen.tsx`
- Brand colors and global CSS variables: `client/src/index.css`
- Layout dimensions, animations, neon effects, and breakpoints: `client/src/App.css`
- Printed footer text and 1200 × 1600 frame geometry: `client/src/lib/photoFrame.ts`

## Frontend Logic Files

### `App.tsx`

Owns the four-screen flow:

```text
welcome -> camera -> review -> result
```

It holds the captured blob and the backend upload response.

### `hooks/useCamera.ts`

- Requests browser camera access
- Stops tracks when leaving the camera screen
- Provides video ref, stream status, and retry callback

### `lib/photoFrame.ts`

- Loads source photo and wordmarks
- Creates a 1200 × 1600 portrait canvas
- Crops and centers the photo
- Draws neutral borders and branded footer/header
- Exports a JPEG Blob

### `services/photoApi.ts`

- Requests a short-lived Neon Object Storage upload form
- Uploads the framed photo directly to storage
- Finalizes and retrieves saved photos through Vercel Functions

## Vercel API Structure

```text
client/api/
├── health.ts                Health check function
├── photos.ts                Create a signed upload form
└── photos/
    ├── complete.ts          Validate and save the uploaded photo
    └── [id].ts              Issue fresh photo download URLs

client/src/server/
├── database.ts              Neon PostgreSQL photo lookup
├── errors.ts                API error responses
└── photoStorage.ts          Neon S3 upload and signed URL helpers
```

## API Responsibilities

| Route/helper | Responsibility |
| --- | --- |
| `POST /api/photos` | Create a short-lived presigned object-storage upload form |
| `POST /api/photos/complete` | Verify image signature and persist its ID in Neon PostgreSQL |
| `GET /api/photos/{id}` | Issue fresh presigned preview and download URLs |
| `GET /api/health` | Health check |
| `src/server/photoStorage.ts` | Neon S3 client, image validation, and presigned URLs |
| `src/server/database.ts` | Create/query the `photo_sessions` table |

## Storage and Download Flow

```text
Canvas JPEG
  -> POST /api/photos (request signed upload form)
  -> browser uploads directly to Neon Object Storage
  -> POST /api/photos/complete (verify and save photo ID/key)
  -> GET /api/photos/{id} (fresh signed URLs)
  -> frontend generates QR code
```

## Configuration

Set these variables in the Vercel project:

- `AWS_ENDPOINT_URL_S3`
- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`
- `AWS_REGION`
- `PhotoStorage__BucketName`
- `DATABASE_URL` (Neon PostgreSQL URI)

The API also accepts the equivalent `PhotoStorage__ServiceUrl`, `PhotoStorage__AccessKey`, `PhotoStorage__SecretKey`, and `PhotoStorage__Region` names. The Vercel project Root Directory must be `client`. The frontend calls same-origin Functions directly, so remove any old `VITE_API_BASE_URL` or `VITE_API_URL` variable pointing to the separate `client` project. Keep secrets in Vercel settings or the ignored local `.env.local` file, never in source control.

## Common Development Commands

```powershell
Set-Location client
npm install
npx --yes vercel@latest link
npx --yes vercel@latest env pull .env.local
npm run dev
npm run build
npm run lint
```

## Local URLs

- Local Vercel app and API: URL printed by `vercel dev`
- Health: `<local-vercel-url>/api/health`
