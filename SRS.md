# Software Requirements Specification

## 1. Product Overview

The application is an interactive touchscreen photo booth for the fictional Sony WH-1000XM6 “For The Music” launch experience.

The experience is a React frontend operated on a large display, with TypeScript Vercel Functions responsible for storing the finished portrait and returning downloadable URLs.

This is an independent assessment and is not affiliated with Sony.

## 2. Scope

### 2.1 Included

- Welcome screen
- Live camera preview
- Three-second capture countdown
- File/photo fallback selection
- Portrait review screen
- Single-photo branded frame compositing
- Backend photo upload and storage
- Downloadable static photo URL
- QR code sharing
- Take another photo and return to start actions
- Neon visual treatment and responsive layouts

### 2.2 Excluded

- Real Sony campaign integration
- Printing hardware
- Cloud storage
- User accounts
- Analytics or telemetry
- Payment or commerce workflows

## 3. Functional Requirements

### FR-01 Welcome Screen

The system shall display the Sony wordmark, “FOR THE MUSIC” campaign label, WH-1000XM6 product details, and a clear portrait-start action.

The system shall animate the welcome screen and the primary start control continuously without covering or blocking the touch target.

### FR-02 Camera Access

The system shall request browser camera access after entering the camera screen.

The system shall display a live `user`-facing camera preview inside a centered portrait frame.

If camera access is unavailable or denied, the system shall display a clear fallback message and allow choosing an image file.

### FR-03 Countdown and Capture

The system shall display `3`, `2`, and `1` sequentially before capture.

Each number shall remain visible for approximately one second and shall restart its visual animation independently.

The system shall capture a JPEG photo from the live video element and move to the review screen.

### FR-04 Portrait Review

The system shall generate a 1200 × 1600 portrait-framed image from the captured photo.

The single captured photo shall be centered and cropped to fill the designated portrait area.

The frame shall use the supplied Sony wordmarks and the approved neutral/product-inspired palette.

### FR-05 Upload and Storage

The frontend shall upload the framed JPEG to `POST /api/photos` using multipart form data.

The backend shall reject empty, unsupported, or oversized uploads.

The maximum accepted photo size is 20 MB.

Supported saved formats are JPEG and PNG source inputs, while the generated portrait is saved as JPEG.

### FR-06 Result and Sharing

The system shall display the final framed portrait and an operational QR code.

The QR code shall point to the backend-returned downloadable photo URL.

The system shall provide “Take another portrait” and “Return to start” actions.

## 4. Brand Requirements

- Base palette: Black `#000000`, White `#FFFFFF`, Light Neutral `#E8E8E8`.
- Supporting palette: Graphite `#545454`, Platinum `#C8C8C2`, Midnight `#202B40`.
- Interface typography: Inter or another clean sans-serif.
- Use a restrained editorial hierarchy and premium product photography.
- The Sony wordmark must keep its supplied proportions and clear space.
- Neon cyan is an interface accent for the camera frame and controls and is not an official Sony brand color.
- Every screen shall clearly indicate that the implementation is an independent concept.

## 5. Non-Functional Requirements

### NFR-01 Responsive Display

The application shall work at desktop, laptop, tablet, and portrait/mobile widths.

The layout shall avoid horizontal overflow and keep primary touch targets accessible.

Primary targets shall be at least approximately 56 px high for touch use.

### NFR-02 Large-Touchscreen Usability

Controls shall be readable and reachable for guests standing at the booth.

The shutter button shall remain centrally positioned near the bottom of the camera screen.

### NFR-03 Accessibility

Actions shall expose descriptive labels.

Live countdown updates shall use an assertive live region.

Interactive elements shall support keyboard focus and visible focus indicators.

### NFR-04 Browser Compatibility

Camera capture requires a browser supporting `navigator.mediaDevices.getUserMedia`.

The deployed experience should use HTTPS or `localhost`, as required by browser camera security rules.

### NFR-05 Maintainability

Frontend UI components shall be separate from camera hooks and API/frame logic.

API responsibilities shall be divided into Vercel Function routes and server-only storage/database helpers.

## 6. System Architecture

```text
Browser / React
  -> Camera and file input
  -> Canvas portrait compositor
  -> presigned upload form from Vercel Function
  -> Neon S3-compatible object storage
  -> Neon PostgreSQL photo lookup
  -> fresh signed download URL from Vercel Function
  -> QR code
```

## 7. API Contract

### POST /api/photos

Request:

- JSON fields: `contentType` (`image/jpeg` or `image/png`) and `size`
- Success response includes a storage upload URL, signed form fields, and photo ID

The browser uploads the image directly to the returned storage URL, with a maximum size of 20 MB.

### POST /api/photos/complete

Request:

- JSON fields: photo `id` and `contentType`

Success response:

- `201 Created`: verified photo links (`id`, `previewUrl`, and `downloadUrl`)

### GET /api/photos/{id}

- `200 OK`: fresh signed preview and download URLs for the photo
- `404 Not Found`: photo ID does not exist

### GET /api/health

- `200 OK`: API function is available

Upload errors:

- `400 Bad Request`: invalid, incomplete, or unsupported photo
- `500 Internal Server Error`: storage or database operation failed

## 8. Acceptance Criteria

- The app opens on the welcome screen with an animated primary action.
- Selecting start opens the camera screen.
- The camera preview is restricted to the centered portrait frame.
- The countdown visibly moves through 3, 2, and 1.
- A framed portrait is created without a second photo slot.
- The portrait can be uploaded and downloaded from a phone by scanning the QR code.
- Take another portrait and return to start both work.
- Desktop and mobile layouts do not introduce horizontal overflow.
