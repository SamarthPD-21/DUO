# How DUO fits together

## Folders

```
app/          pages and API routes: authenticate, check the input, call one server function
server/       everything that touches the database or the network
  auth/       passwords, sessions, the lock after a wrong password
  db/         opening the database, schema, migrations, small query helpers
  http/       the wrappers every API route uses: field checks, errors, responses
  today/ week/ practice/ chat/    one file per kind of record
client/       everything that runs in the browser
  core/       API client, live data, dates, drafts, motion
  ui/         sheets, form fields, dialogs and other shared parts
  today/ week/ practice/ chat/ timer/ shell/    one folder per part of the app
shared/       the types both sides and the phone app agree on
mobile/       the phone app
```

`client/` never imports `server/`, nor the other way round. `npm run lint` enforces it.

## How a change travels

1. A page reads its first data directly from `server/` and renders it, so nothing flashes in.
2. `useLive` (`client/core/live.ts`) refreshes that data every minute, when the tab is returned to and after any
   change. Only the newest answer counts. If a refresh fails, the last data stays with a note.
3. A change goes through `client/core/api.ts` to a route in `app/api/`, which names each field it accepts using
   `server/http/fields.ts`. Anything else is refused.
4. The server function writes it in one transaction. Failures become an `AppError`, which carries the status.

## Rules worth knowing

- **Days** are calendar dates in `DUO_TZ`, decided by the server, never by the device.
- **Editors send only what changed**, so two people editing different fields never undo each other. Shared notes
  also carry a version: a clash shows both texts.
- **A record deleted elsewhere** while its editor is open keeps the draft and offers to save it as new.
- **A wrong password** locks new sign-ins for everyone. People already signed in carry on.
- **Requests name who sent them.** If someone else has signed in since, the page resets rather than saving to the
  wrong person.

## Changing the database

Add a step to `MIGRATIONS` in `server/db/migrations.ts`. On the next start the app copies the database to
`data/backups/`, then runs every new step in one transaction. A failed step leaves the database as it was.
