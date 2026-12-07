# For The Music Photo Studio

A touch-first photo booth inspired by the supplied Sony WH-1000XM6 assessment brief. The PDF describes a fictional launch activation and a visual identity—not a separate feature specification. This implementation follows its black-and-white base, restrained product-inspired palette, supplied Sony wordmark and campaign/product photography, editorial typography, and independent-concept disclaimer.

## What is included

- **Display target:** portrait kiosk layout tuned for a 1080×1920 viewport, with responsive behavior on smaller displays.
- **Welcome:** minimal black Sony welcome screen, supplied white wordmark, rotating WH-1000XM6 product image, and a touch-friendly camera action.
- **Camera:** front-facing live preview, a three-second countdown, touch-friendly shutter, a choose-photo fallback, and a screen wake lock while the camera screen is open.
- **Framed portrait:** one centered portrait with the supplied wordmark and WH-1000XM6 campaign styling.
- **Share:** the API stores the finished JPEG, serves its download URL, and the result screen presents a QR code plus retake and restart actions.

## Architecture

```text
client/  React + TypeScript + Vite; camera, canvas compositing, accessible kiosk screens
server/  ASP.NET Core Web API; photo upload, S3-compatible object storage, PostgreSQL photo lookup
```

The browser creates the finished, single-photo frame with Canvas and uploads that JPEG to `POST /api/photos`. The API validates the JPEG/PNG signature, stores it in S3-compatible object storage, and saves the photo ID and storage key in PostgreSQL so QR download links can request fresh signed URLs. `GET /api/health` is available for a health check. In development, Vite proxies `/api` and `/photos` to the API.

## Run locally

Requirements: .NET 10 SDK and Node.js/npm.

Start the API in one terminal:

```powershell
dotnet run --project server\server.csproj --launch-profile http
```

Start the frontend in a second terminal:

```powershell
Set-Location client
npm install
npm run dev
```

Open the Vite URL (normally `http://localhost:5173`). Allow camera access, or use **Choose a photo**. On localhost, modern browsers permit camera access without HTTPS.

The camera screen requests the browser Screen Wake Lock API and reacquires it when the kiosk tab becomes visible again. If the browser does not support wake locks, it displays a reminder to disable the device's auto-lock setting.

Build and lint the frontend:

```powershell
Set-Location client
npm run build
npm run lint
```

Build the API:

```powershell
dotnet build server\server.csproj
```

## Production deployment

The frontend is deployed to Vercel at `https://client-rho-neon-16.vercel.app`. Vercel does not host this ASP.NET Core API as a Vercel Function, so the API runs as a Docker web service on Render; the `render.yaml` Blueprint defines that service. The Blueprint uses Render's smallest always-on paid web-service plan; the free plan suspends services after inactivity.

1. In Render, create a **Blueprint** from this GitHub repository and apply `render.yaml`.
2. In the new service's environment settings, provide `PhotoStorage__ServiceUrl`, `PhotoStorage__AccessKey`, and `PhotoStorage__SecretKey` for the S3-compatible bucket, plus `PhotoStorage__PostgresConnectionString` for PostgreSQL. These are required for photo uploads and QR photo lookups. Keep the values in the hosting dashboard, never in committed files.
3. After Render deploys, check `https://<your-api-service>.onrender.com/api/health`.
4. In Vercel project settings, add `VITE_API_BASE_URL` with the API origin only (for example `https://<your-api-service>.onrender.com`) for Production, then redeploy the frontend. This is a build-time variable.

The Render Blueprint allows the existing Vercel production origin through CORS. If the Vercel project uses a different production domain, update `Cors__Origins__0` in Render to that exact origin. The QR code points to the permanent Vercel photo page; the API looks up the photo ID and issues fresh signed storage URLs when that page is opened. Photos remain available as long as they are retained in object storage and their PostgreSQL records remain present.

The ignored local `server/appsettings.Development.json` contains deployment credentials; rotate its storage keys and database password before using them in hosting settings. The file is not tracked by Git.

## Kiosk and QR usage

Camera access and screen wake locks require HTTPS outside localhost. Set `VITE_API_BASE_URL` to the API origin and `Cors__Origins__0` (and further indexed `Cors__Origins__1`, etc. as needed) to the exact frontend origins. `PhotoStorage__PublicBaseUrl` is only for an externally accessible object-storage URL used for photo previews; leave it empty to use signed storage URLs. The QR code opens the frontend's `?photo=<id>` page, which retrieves fresh signed URLs from the API. Keep the kiosk device connected to power and disable its system-level sleep timer as a fallback.

Photos are stored in the configured object-storage bucket. Configure an appropriate retention policy for event photos.

## Supplied brand assets

The logo variants and the WH-1000XM6, campaign-listener, and product-detail images in `client/public/assets/` are crops of assets shown in the supplied PDF. The wordmark keeps its original artwork and proportions. Interface artwork uses the PDF palette: black `#000000`, white `#FFFFFF`, light neutral `#E8E8E8`, graphite `#545454`, platinum `#C8C8C2`, and midnight `#202B40`. The PDF identifies the activation as hypothetical and not affiliated with Sony; the UI preserves that clarification.
