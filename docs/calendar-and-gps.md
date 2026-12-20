# Calendar, equipment availability and field walks

## Calendar and tasks

Open **Calendar & Tasks** from the dashboard sidebar. Month, week, day, list and board views use the signed-in user's records. Select a date to see its activities or add a task. The editor supports farm and crop links, categories, priorities, a suggested or custom colour, local times, repeat intervals and reminders. A recurring series shares its task details. Status changes apply to the selected occurrence. Editing the schedule can remove occurrence status records that no longer match the new dates.

Recurring dates are calculated from the saved rule. Monthly repeats use the original day of the month, clamped to the last day of shorter months. The task stores its time zone. Nonexistent daylight-saving times are rejected on creation. Ambiguous times use the first matching instant.

In-app alerts are stored in the database and deduplicated. Signed-in sessions check for alerts every minute. Users can disable task reminders in Notification Settings and mark alerts as read in Notifications. Alerts are generated for the next seven days and the preceding seven days of overdue activity. No email, SMS or browser push delivery is configured by this feature.

For alerts to be generated while nobody is signed in, configure an HTTPS scheduler to send `GET /api/calendar/cron` with `Authorization: Bearer <CRON_SECRET>` periodically. Set a strong, random `CRON_SECRET` in the server environment and configure the scheduler with the same value. The endpoint rejects requests without the secret. A five- or fifteen-minute interval is a reasonable starting point if supported by the scheduler. Keep the secret out of source control and logs. The scheduler processes users in batches, but very large installations may need a job queue or bounded worker runs.

## Equipment availability

The listing form saves its availability with the listing. Owners can also change the switch in the equipment details view. The change is shown immediately and reverted if the server rejects it. The server checks ownership before updating the listing.

## Field walks

The browser watches fresh, high-accuracy positions. The default acceptance threshold is 1 metre of **reported** accuracy. Users can explicitly choose a less strict threshold when a device cannot obtain a 1-metre fix. Stale, duplicate and implausible jumps are rejected from the boundary. Original valid observations are retained for review and saved with the field. Pause, resume, undo, reset and review the boundary before saving. Manual adjustment is available after recording.

The browser cannot force a device to achieve 1-metre accuracy. Reported accuracy is an estimate and may be unreliable under trees, near buildings or with poor satellite visibility. Use a suitable survey receiver and independent verification when a legally or operationally precise boundary is required.

## Database and deployment

The additive migration `prisma/migrations/20261226000000_farm_tasks` creates task, occurrence-status and alert tables with ownership relationships and indexes. Apply migrations to the intended environment using `npx prisma migrate deploy` before serving the new code. Back up the database and verify the target connection first. No existing farm or equipment records are removed by this migration.

Build with `npm run build` and start locally with `npm run start`. Configure the existing authentication and database environment variables as for the rest of the application. Production deployment and scheduler setup require access to the hosting environment.

## Verification

Run `npm run type-check`, `npm run lint`, and `node --test tests/*.test.mjs`. The calendar integration test creates and removes its own uniquely named database on a local PostgreSQL server. Run it only with a local database account that can create databases.

```powershell
$env:CALENDAR_CREATE_TEST_DATABASE = '1'
node tests/run-calendar-isolated.mjs
Remove-Item Env:CALENDAR_CREATE_TEST_DATABASE
```

The test exercises real authentication, task persistence and access control, recurrence and equipment availability using a disposable local database. Physical field accuracy still needs testing on the farmer's device outdoors.
