# Project Structure Guide

## Top-Level Layout

```text
photo poth/
├── client/                 React + TypeScript frontend
├── server/                 ASP.NET Core backend
├── package.json            Root package entry
├── SRS.md                  Software requirements
├── PROJECT_STRUCTURE.md    This development guide
└── Sony.pdf                Supplied assessment and brand reference
```

## Frontend Structure

```text
client/
├── public/assets/          Welcome, campaign, product, and wordmark images
├── src/
│   ├── components/         Screen and UI components
│   ├── hooks/              Browser/camera lifecycle logic
│   ├── lib/                Canvas framing logic
│   ├── services/           HTTP API calls
│   ├── App.tsx             Screen routing/state
│   ├── App.css             Shared responsive and visual styles
│   └── index.css           Global variables and base styles
├── package.json
└── vite.config.ts          Vite proxy and dev-server setup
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

- Sends framed photo as multipart field `photo`
- Calls `/api/photos`
- Validates the response

## Backend Structure

```text
server/
├── Controllers/
│   ├── HealthController.cs
│   └── PhotosController.cs
├── Models/
│   ├── PhotoUploadRequest.cs
│   └── PhotoUploadResponse.cs
├── Services/
│   ├── IPhotoStorageService.cs
│   ├── PhotoStorageOptions.cs
│   └── PhotoStorageService.cs
├── wwwroot/photos/          Stored downloadable portrait files
├── appsettings.json         CORS and public URL configuration
├── appsettings.Development.json
└── Program.cs               Pipeline, CORS, static files, and DI setup
```

## Backend Responsibilities

| File | Responsibility |
| --- | --- |
| `Program.cs` | App startup, static files, CORS, options, dependency injection |
| `Controllers/PhotosController.cs` | Upload endpoint and public download URL creation |
| `Controllers/HealthController.cs` | Health check endpoint |
| `Models/PhotoUploadRequest.cs` | Multipart request shape |
| `Models/PhotoUploadResponse.cs` | Upload response shape |
| `Services/PhotoStorageService.cs` | Validation, filename generation, and disk storage |
| `Services/PhotoStorageOptions.cs` | Config model for public base URL |
| `appsettings.json` | CORS origin and public URL settings |

## Storage and Download Flow

```text
Canvas JPEG
  -> POST /api/photos
  -> server validates JPEG/PNG
  -> saves to server/wwwroot/photos/<id>.<ext>
  -> returns /photos/<filename>
  -> frontend generates QR code
```

## Configuration

### Frontend API base URL

Set with `VITE_API_BASE_URL` in `client/.env` if the API is hosted on a different origin.

When no value is set, Vite proxies `/api` and `/photos` according to `client/vite.config.ts`.

### Backend public URL

Set `PhotoStorage:PublicBaseUrl` in `server/appsettings.json` when the app is deployed. Leave it empty for local request-host resolution.

Set allowed frontend origins under `Cors:Origins`.

## Common Development Commands

```powershell
# Frontend
cd "f:\vs\photo poth\client"
npm.cmd install
npm.cmd run dev -- --host 0.0.0.0
npm.cmd run build

# Backend
cd "f:\vs\photo poth"
dotnet run --project server/server.csproj
dotnet build server/server.csproj
```

## Local URLs

- Frontend: `http://localhost:5173`
- LAN frontend: `http://<computer-ip>:5173`
- Backend: `http://localhost:5184`
- Health: `http://localhost:5184/api/health`
