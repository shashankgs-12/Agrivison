# AgriVision.AI audit and release notes

## Architecture and scope

The application uses Next.js 16 App Router, React 19, NextAuth/Auth.js, Prisma 7 with PostgreSQL, Leaflet, Zustand and TanStack Query. The existing stack and routes are retained. The public deployment was inspected read-only. Changes were made locally and were not deployed to Vercel.

## Findings and fixes

| Area | Finding and implementation |
| --- | --- |
| Farm GPS | Periodic fixes missed turns and noisy fixes could distort boundaries. Continuous high-accuracy watches now retain raw observations, filter duplicates and jumps, show quality and elapsed time, and support pause, undo, reset, review and editing. The API validates polygons and computes area and perimeter. |
| Farm management | Added owner-scoped editing, multiple water sources and irrigation notes. Updated farmer-facing labels and removed duplicate plus symbols. |
| Maps | Removed the redundant Hybrid choice, retained Satellite and Street, and improved resize, cleanup, search and control placement. |
| Authentication | Removed automatic linking based solely on matching email. Google configuration is validated before enabling the provider. Password reset tokens are no longer logged. Production password recovery requires email delivery configuration. |
| Rentals | Fixed availability persistence and rollback, pricing selection, owner and transport options, location filters, upload progress and image validation. Server-side image decoding strips metadata. Requests require owner approval and row locks prevent overlapping confirmations. Archived listings retain history. |
| Weather | Removed fabricated weather fallback data. Added location search, model labels, hourly and daily forecasts, provider errors, request cancellation and duplicate-request suppression. Advice is qualified using available weather data. |
| Crops and settings | Added owner-scoped crop editing and persistent advisory preferences. The app identifies unavailable push, SMS and WhatsApp delivery. |
| Security | Added protected routes, checked current administrator status on feedback access, blocked writes from the read-only demo, and restricted private equipment contact details. |
| Loading | Lazy-loaded heavy map and dashboard widgets, account-scoped caches, debounced marketplace queries, pagination and cancellation of obsolete weather requests. Farm and crop access-denied responses clear cached records. |

## Main files

- GPS and farms: `src/lib/maps/field-survey.ts`, `src/lib/gis/geo-utils.ts`, `src/components/maps/gis-map-engine.tsx`, `src/app/(dashboard)/farms/`, `src/components/farms/`, `src/app/api/farms/`, `src/stores/farm-store.ts`.
- Rentals: `src/components/rentals/workspace.tsx`, `src/app/api/rentals/`, `src/lib/rentals/images.ts`, `src/hooks/use-rental-notifications.ts`, `src/app/api/notifications/`.
- Authentication and access: `src/auth.ts`, `src/auth.config.ts`, `src/proxy.ts`, `src/lib/auth/authorization.ts`, `src/app/(auth)/login/page.tsx`, `src/app/api/auth/`, `src/app/api/feedback/`, `src/app/(admin)/layout.tsx`.
- Weather and UI: `src/lib/weather/api.ts`, `src/stores/weather-store.ts`, `src/components/weather/`, `src/app/(dashboard)/weather/page.tsx`, `src/components/dashboard/`, `src/components/layout/header.tsx`, `src/components/dashboard/stat-card.tsx`.
- Crops and preferences: `src/components/crops/crop-edit.tsx`, `src/app/api/crops/[cropId]/route.ts`, `src/app/(dashboard)/crops/`, `src/app/(dashboard)/settings/notifications/page.tsx`, `src/app/api/users/me/notification-preferences/`, `src/lib/notifications/preferences.ts`.
- Data access and tests: `src/hooks/use-farms.ts`, `src/hooks/use-crops.ts`, `src/hooks/use-weather.ts`, `src/lib/api-response-error.ts`, `prisma/schema.prisma`, `tests/field-survey.test.mjs`, `tests/local-workflows.mjs`, `package.json`, `package-lock.json`.

## Database

Three additive migrations introduce nullable `Farm.surveyObservations`, `Farm.irrigationDetails` and `User.notificationPreferences`. All migrations were applied to a disposable PostgreSQL 18 test cluster and to the newly created local `Agrivision` database. The configured local database did not exist before this work. Existing databases were not changed. Production migrations need a backup and a controlled deployment. The existing Vercel build script runs `prisma migrate deploy` when `VERCEL_ENV=production`.

## Verification

- `npm run type-check`, `npm run lint -- --quiet`, `node --test tests/*.test.mjs` and `npm run build` passed. Full ESLint reported zero errors and 44 warnings, consisting of 35 unused-variable warnings and 9 image optimization warnings.
- Eleven unit tests cover GPS quality, polygon validation, model fallback and scan history storage.
- `tests/local-workflows.mjs` exercised real registration, duplicate registration, credential sessions, farm creation and ownership, crop creation and editing, feedback, preferences, equipment publishing and availability, invalid images, price calculation, booking idempotency, concurrent confirmation, cancellation, notifications and password reset token reuse. It requires a disposable local server at port 3101 and explicit `AGRIVISION_DISPOSABLE_TEST=1`. Its development server must have email delivery disabled.
- Google sign-in initiation returned a 302 to Google with the expected local callback. A successful Google consent and callback were not tested.
- Browser checks covered dashboard, farm mapping, crops, rental controls, scanner and identification pages, weather, advisers, reports, feedback and settings. Farm mapping was checked at 320, 768, 1366 and 1920 px. The rental form was checked at 375 px. No document-level horizontal overflow was observed in those checks.
- Local server logs showed successful authenticated rental operations and the expected 403/409 responses for unauthorized or overlapping requests. Browser inspection used the read-only demo.
- Single local production-server samples for the authentication providers endpoint took 145 ms cold and 4 ms warm. Weather took 1209 ms cold and 91 ms warm. These samples do not establish a before-and-after improvement.

## Configuration and limitations

- Configure `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, a stable `AUTH_SECRET` and the correct `AUTH_URL` for each environment. For production, the Google Web client must allow `https://agrivision-ai-steel.vercel.app` and `https://agrivision-ai-steel.vercel.app/api/auth/callback/google`. Redeploy after changing variables. Existing password users with the same email should use their original sign-in method until a verified account-linking flow is available.
- Production password reset requires `RESEND_API_KEY` and `RESEND_FROM_EMAIL` with a verified sender. Delivery was not tested. Push, SMS, WhatsApp and scheduled advisory delivery are not connected.
- Real field walks and external GNSS integration remain untested. Browser GPS depends on hardware, permissions, sky visibility and background execution. It cannot guarantee survey-grade accuracy.
- External AI diagnoses, live Google consent, full production weather reliability, device camera uploads, every translation and all report downloads still require provider or device testing. No Lighthouse, LCP, INP, CLS or comparable before/after performance measurements were obtained. No performance score or production deployment is claimed.
- The local application is available at `http://localhost:3000` while the Next.js server runs. The new local database starts empty. Use the signup page or the read-only demo.
