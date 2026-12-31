> **V2.1 update:** locally use the local API automatically; the database must be migrated with the matching Backend V2.1. The hierarchy is governorate → area → detailed location (the existing neighborhood key now stores the detail). The new location_precision field is required in the API contract for writes. Approximate areas are grouped with dashed neutral markers; coordinates selected by an admin have a separate visual treatment, neither is verified water availability. Unknown locations may remain unplotted. See the Arabic setup guide in the package.

# Qatra Frontend V2.1 — Geographic hierarchy and map precision

This is an incremental update of the GitHub-ready Qatra frontend. It preserves the HTML/CSS/JavaScript workflow, login, existing API base URL, and CRUD functionality. No backend changes or production writes were made by delivering this archive.

## Run the frontend locally

1. Unzip into a new folder (do not delete V1).
2. Open the folder in VS Code, then open **index.html** using Live Server.
3. With a network connection, the homepage fetches the existing API records. The map displays only coordinates supplied by the backend.
4. Log in using the test account supplied privately by the backend developer. Do not publish passwords.
5. The old Qatra.html path redirects to index.html.

## What's new

- Filters for governorate, area/camp, neighborhood, water type and effective status; geographic options come from returned records instead of invented neighborhoods.
- Interactive Leaflet 1.9.4 map using OpenStreetMap tiles and attribution. Cards open their corresponding marker, and the dashboard has a click-to-select location picker. Requires internet access to the Leaflet CDN and tile server. See https://operations.osmfoundation.org/policies/tiles/.
- Extended form: governorate, neighborhood, address, distribution date, duration, latitude, longitude and manual status override.
- Refresh from the API every 30 seconds while the tab is visible. The frontend renders the server-calculated effective status and stats, without inventing them from incomplete legacy data. Failed refreshes are labeled stale.
- Old records remain visible in a list. Coordinates are not generated arbitrarily; records without coordinates have no marker. All displayed records are labeled as academic demonstration data.

## Compatibility while the backend is being updated

The deployed API URL remains https://qatra-backend-xp2m.onrender.com; on localhost or 127.0.0.1 the API is automatically http://127.0.0.1:8000. The frontend requests /openapi.json to determine whether POST and PUT both document the complete new payload.

- Legacy contract: existing fields and CRUD remain available. New form fields are disabled; clicking the map is preview-only and does not save coordinates. 
- Complete V2 contract: all new fields are enabled; entering the schedule and detailed location is required for new writes, but unknown coordinates can remain blank (including edits migrating an older record).
- Unknown/partial contract or failed schema request: existing points remain readable, but write operations are disabled to prevent silently dropping new fields. The user can retry with the refresh button.

## Proposed API contract to agree with Student 2

Preserve existing endpoints and JSON keys. POST /api/water-points and PUT /api/water-points/{point_id} must document and accept:
- name, area, time (HH:mm), type, status (legacy compatibility: "soon" for automatic scheduling, or a legacy override).
- governorate (string), neighborhood (string), address (string).
- latitude and longitude (numbers; nullable on old records; real or explicitly demonstration coordinates only).
- distribution_date (YYYY-MM-DD, nullable on old records).
- duration (integer minutes; default 20), status_override (nullable; available, empty, nothing).
- is_demo (boolean; true for newly added academic test records).
- location_precision: unknown, area, or selected; never treats selected as field-verified.

GET list returns {items, total, limit, offset}; V2 items should contain those fields, id, updated_at if available, and the computed effective_status (preferred) or computed status. Return the saved record fields for POST and PUT. Keep the original "status" writable if required for backward compatibility; it must NOT override schedule logic when status_override is null and a schedule exists.

The backend should calculate effective status on reads and use it consistently for status filtering and stats:
- before date/time minus 10 minutes: scheduled
- from 10 minutes before up to (not including) start: soon
- from start up to (not including) start + duration: available (scheduled availability, not confirmed supply)
- at or after start + duration: ended
- empty only if reported depleted; nothing if cancelled/no distribution planned.
- Manual overrides should apply to the particular distribution schedule and reset/expire when that schedule changes or ends, so availability does not stay active indefinitely.
- Use timezone Asia/Gaza and date/time with proper timezone handling. Preserve old static status for records missing a date, rather than making up a date.
- /api/water-points/stats returns total, available, soon, scheduled, ended, empty, nothing, calculated using the same effective status. For compatibility, old missing stats are displayed as a dash.

Student 2 must migrate the persistent database safely, update API models and implement this server-side calculation (not just store the status from the form). Verify CORS allows the frontend origin and Authorization header where necessary. Test transitions at exact minute boundaries, expired schedules, date changes, time zones, and write authorization. Do not publish unverified real-world water distribution information.

## Verification and deployment

All local JavaScript files passed syntax checks. A simulated DOM/API integration test verifies both the legacy and proposed V2 contracts, filter combinations, no-marker behavior for old data, choosing coordinates, failure recovery, 30-second refresh, server status updates and CRUD request payloads. No live writes were made, and the real V2 API and actual browser map rendering are not yet verified.

After Student 2 deploys the agreed API, test from Live Server using the real test account and a clearly marked test record. Verify the record's fields are persisted after refresh, map marker colors and status boundaries, then remove the test record if authorized. Only then publish the updated frontend to the existing GitHub repository and ask Student 3 to redeploy Netlify. No build command is necessary; publish the directory containing index.html.
