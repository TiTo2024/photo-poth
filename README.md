# For The Music Photo Studio

A touch-first photo booth inspired by the supplied Sony WH-1000XM6 assessment brief. The PDF describes a fictional launch activation and a visual identity—not a separate feature specification. This implementation follows its black-and-white base, restrained product-inspired palette, supplied Sony wordmark and campaign/product photography, editorial typography, and independent-concept disclaimer.

## What is included

- **Display target:** portrait kiosk layout tuned for a 1080×1920 viewport, with responsive behavior on smaller displays.
- **Welcome:** minimal black Sony welcome screen, supplied white wordmark, rotating WH-1000XM6 product image, and a touch-friendly camera action.
- **Camera:** front-facing live preview, a three-second countdown, touch-friendly shutter, a choose-photo fallback, and a screen wake lock while the camera screen is open.
- **AI caricature preview:** a swappable `VITE_AI_PROVIDER=mock|real` service. Mock mode simulates processing and uses a bundled sample illustration; the captured photo is not sent to an AI service.
- **Framed portrait:** one centered portrait with the supplied wordmark and WH-1000XM6 campaign styling.
- **Share:** the API stores the finished JPEG, serves its download URL, and the result screen presents a QR code plus retake and restart actions.

## Architecture

```text
client/  React + TypeScript + Vite; camera, canvas compositing, accessible kiosk screens
client/api/  Vercel Node.js Functions; photo upload, health check, and QR lookup
```

After capture, the browser runs the selected AI image provider before the review screen. The default mock provider displays the bundled sample caricature with simulated progress; the final framed JPEG then follows the existing storage flow. The browser requests a short-lived S3-compatible upload form from `POST /api/photos`, uploads directly to Neon Object Storage, and calls `POST /api/photos/complete` to verify the image and store its ID and storage key in PostgreSQL. `GET /api/photos/{id}` issues fresh signed preview and download URLs for the QR page. The mobile QR landing page presents the photo prominently above a compact download button. `GET /api/health` is available for a health check. The frontend and API are deployed from the same Vercel project and origin.

### AI provider configuration

- `VITE_AI_PROVIDER=mock` selects the local sample-image provider and is the default when unset.
- `VITE_AI_PROVIDER=real` is reserved for a future server-side AI integration; it currently fails with a clear configuration error rather than silently returning a mock result.
- When connecting a real provider, keep credentials server-side in `AI_API_URL` and `AI_API_KEY` (or the provider's equivalent). Do not use a `VITE_` prefix for secrets. Implement the provider behind the existing `aiImageService` interface and keep image processing/storage compatible with the current direct-to-object-storage flow.
- The transformed, framed image continues to use the existing Neon Object Storage and `photo_sessions` record. No database migration is needed for mock mode.

## Run locally

Requirements: Node.js/npm and access to the Vercel project environment.

Run the frontend and API functions together:

```powershell
Set-Location client
npm install
npx --yes vercel@latest link
npx --yes vercel@latest env pull .env.local
npm run dev
```

Open the local Vercel URL printed by the CLI. Allow camera access, or use **Choose a photo**. `.env.local` contains secrets and must not be committed.

The camera screen requests the browser Screen Wake Lock API and reacquires it when the kiosk tab becomes visible again. If the browser does not support wake locks, it displays a reminder to disable the device's auto-lock setting.

Build and lint the frontend:

```powershell
Set-Location client
npm run build
npm run lint
```

## Production deployment

The Vercel project is at `https://photo-poth.vercel.app`. Set its Root Directory to `client` if it is not already set, then add these Production environment variables in that project's settings:

- `AWS_ENDPOINT_URL_S3`
- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`
- `AWS_REGION`
- `PhotoStorage__BucketName`
- `DATABASE_URL` (a PostgreSQL connection URI from Neon)

The API also accepts the equivalent `PhotoStorage__ServiceUrl`, `PhotoStorage__AccessKey`, `PhotoStorage__SecretKey`, and `PhotoStorage__Region` names. The S3 values connect to the existing Neon Object Storage bucket. Ensure its CORS configuration allows browser `POST` requests from the Vercel origin; Neon-created buckets allow browser uploads by default. `DATABASE_URL` connects to the existing Neon PostgreSQL database. The API creates the `photo_sessions` table if needed. The frontend calls same-origin Vercel Functions directly; remove any old `VITE_API_URL` or `VITE_API_BASE_URL` setting that points at the separate `client` project.

After saving the variables, redeploy the Vercel project and verify `https://photo-poth.vercel.app/api/health`. The QR code opens the permanent Vercel photo page; each visit requests fresh signed URLs. Photos stay available while the corresponding object and database record remain.

The ignored local `server/appsettings.Development.json` contains credentials from the previous backend setup. Rotate the storage keys and database password before adding new values to Vercel. Do not commit credentials or paste them into chat.

## Kiosk and QR usage

Camera access and screen wake locks require HTTPS outside localhost. The production frontend and API share one HTTPS origin. The QR code opens the frontend's `?photo=<id>` page, which retrieves fresh signed URLs from the API. Keep the kiosk device connected to power and disable its system-level sleep timer as a fallback.

Photos are stored in the configured object-storage bucket. Configure an appropriate retention policy for event photos.

## Supplied brand assets

The logo variants and the WH-1000XM6, campaign-listener, and product-detail images in `client/public/assets/` are crops of assets shown in the supplied PDF. The wordmark keeps its original artwork and proportions. Interface artwork uses the PDF palette: black `#000000`, white `#FFFFFF`, light neutral `#E8E8E8`, graphite `#545454`, platinum `#C8C8C2`, and midnight `#202B40`. The PDF identifies the activation as hypothetical and not affiliated with Sony; the UI preserves that clarification.
