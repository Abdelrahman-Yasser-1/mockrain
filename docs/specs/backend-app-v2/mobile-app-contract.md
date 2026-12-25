# What a mobile app needs

These are the calls in the app client, its backend definition, the public server contract and the planned features.
The server decides the response when they differ. Each code below is one HTTP case. A prefix names the task
that must make it pass. The fixture selects `"invalidStatus": 422`. Cases marked 400 also run with the setting omitted. N3 cases run over HTTP. N4 cases are still pending. The fixture requires sign-in
for writes to products, as the server does. The old local route allowed guests.

| Request | Caller and input | Cases | Response and current gaps |
| --- | --- | --- | --- |
| POST /auth/login | public, username, password, optional expiresInMins | 200 N3-401 400 422 429 | User with tokens. Wrong credentials give 401 with loginFailureStatus set to 401, otherwise 400. |
| POST /auth/refresh | public, refreshToken | 200 401 400 422 | New tokens. An ended session gives 401. |
| GET /auth/me | user | 200 401 | User |
| POST /auth/logout | refreshToken holder | N3-200 N3-200-unknown N3-400 | Success even for unknown tokens. Use auth none for either token. |
| POST /auth/forgot-password | public, email | 200 200-unknown 400 422 429 | Success for every address |
| POST /auth/otp/verify | public, target, purpose, code | 200 200-wrong 400 422 429 | Success or false. Fixed code today. N3 shares five tries with reset. |
| POST /auth/otp/resend | public, target, purpose | 200 400 422 429 | Success with retryAfterSec |
| POST /auth/reset-password | public, email, code, password | N3-200 N3-200-wrong N3-200-used N3-200-expired N3-400 N3-429 | Success ends all sessions. Bad codes give false. Ends all sessions. |
| POST /auth/change-password | user, currentPassword, password | 200 401 400 422 429 | New tokens. Use updateMe. Wrong current password gives a field error. |
| POST /auth/delete-account | user, password | N3-200 N3-401 N3-400 N3-422 N3-429 | Success removes the account. Wrong password gives 422. Deletes owned rows and the photo. |
| PUT /auth/me/photo | user, base64 data or null | N3-200 N3-200-remove N3-401 N3-400 N3-413 | User with a downloadable image URL or an empty image. |
| POST /users/add | public, names, username, email, password | 201 400 422 422-name 422-email 429 | User. Taken username or email gives 409, sometimes 500 in Jest. |
| PUT /users/:id | user, profile fields | 200 401 403 400 422 422-email | User. Another profile gives 403. Taken email gives 409. |
| GET /app-config | public | 200 | minSupportedVersion, latestVersion, maintenance, flags and storeUrls |
| GET /content/:type | public, locale, limit, cursor | 200 404 400 422 | items and nextCursor. Unknown type gives 404. |
| GET /content/:type/:idOrSlug | public, locale | 200 404 400 422 | Published entry with translated fields |
| GET /products | public, limit, skip, sortBy, order, category | 200 400 422 | Page. Sorting and filtering already work. |
| GET /products/search | public, q, limit, skip | 200 400 422 | Page of title matches |
| GET /products/:id | public | 200 404 N4-400 | Item. Invalid id gives 404 today. |
| POST /products/add | user, title, description, category, price, optional quantity | 201 401 400 422 | Item. The local alias POST /products drops quantity. |
| PUT /products/:id | user, changed fields | N4-200 N4-401 N4-404 N4-400 | Item. PUT replaces omitted fields today. |
| DELETE /products/:id | user | 200 401 404 | Deleted item with deleteMarkers off |
| GET /products/category-list | public | N4-200 | Sorted distinct strings. Currently matches the id route. |
| GET /notifications | user, limit, before | N4-200 N4-200-last N4-401 N4-400 | notifications and next, null on last page. No cursor yet. |
| GET /notifications/unread-count | user | N4-200 N4-401 | unread count. Missing. |
| POST /notifications/:id/read | user | N4-200 N4-401 N4-404 | Success. POST update fails to load. |
| POST /notifications/read-all | user | N4-200 N4-401 | Success. No bulk update. |
| DELETE /notifications/:id | user | N4-200 N4-401 N4-404 | Success. Returns a row today. |
| GET /notifications/settings | user | N4-200 N4-401 | news boolean with defaults. No single row mode. |
| PUT /notifications/settings | user, news boolean | N4-200 N4-401 N4-400 | Saved news. No single row mode. |
| POST /support/messages | user, topic, message | N4-201 N4-401 N4-400 | Success. Returns a row today. |

User includes id, username, email, firstName, lastName, gender and image. Tokens are accessToken and refreshToken.
Success means `{"success":true}`. False means `{"success":false}`. A page includes products, total, skip and limit.
An item has id, title, description, price, category, thumbnail, rating and stock.

Errors include status and detail. A user needs a valid access token or gets 401. Missing rows give 404.
The server returns 400 for input schema errors and 422 for a taken value or a wrong current password. Oversized photos give 413. Rate limits give 429.
The fixture turns limits on separately to avoid blocking other cases. For planned calls without server statuses
we assume normal create (201), other success (200), validation, size and missing row rules.

## Differences beyond the planned actions

- For schema errors, 400 is the server case and 422 tests the optional backend setting. On change-password,
  400 covers a short new password and 422 covers a wrong current password. On signup and profile edits,
  the named 422 cases cover conflicts. One setting cannot give 400 for bad input and 422 only for business
  rules. The server names fields like `username` where Mockrain uses `body.username`.

- The server maps quantity to stock, checks stricter password and profile rules, sends registration codes and
  reports the requested page limit even on short pages. A status setting alone cannot do these things.
- N4 needs a choice for invalid numeric ids. Keep existing backends compatible.
- A shared notification needs separate receipts and a sign-up cutoff. Seed one copy per recipient for now.
- The local examples for media upload, download and stats and the server health probe have no mobile client
  call. They are outside this list. N3 tests photo downloads and file removal.
