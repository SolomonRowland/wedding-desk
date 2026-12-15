# The Wedding Desk

A wedding planning app for phone and computer: tasks, decisions, guests, seating, budget, payments and vendors in one place, shared with your partner and wedding party.

**Open it:** https://solomonrowland.github.io/wedding-desk/ (moving to https://weddingdesk.roveloper.com/ once its DNS is set up; the old address then forwards there)

- **iPhone:** open the link in Safari, tap Share, then Add to Home Screen.
- **Android:** open the link in Chrome, tap the menu, then Install app.
- **Computer:** open the link in any browser. Wide screens get a sidebar layout.

Create an account with your name, email and a password. The Bride or Groom starts the wedding, then invites everyone else from Settings with a one-time code. The plan also opens and saves with no connection and syncs when you're back online.

## What's in this repo

| Path | What it is |
|---|---|
| `index.html` | The built app that the site serves. Don't edit by hand; edit `src/` and run the build |
| `src/app.html` | The app's source: all markup, styles and code in one page |
| `src/data.json` | The fictional example wedding |
| `src/legal.py` | Privacy Policy text. Writes `src/legal.json` and `privacy.html` |
| `src/supabase-keys.json` | Supabase project URL and publishable key. Safe to be public; never put a secret key here |
| `build.py` | Builds `index.html` from `src/` |
| `src/help.json` | Help Center guides: groups, then each guide's steps, tips and related guides |
| `help/img/` | Help Center pictures (made-up example wedding only). The build also tucks them into the one-file preview |
| `sw.js` | Offline support. Bump `CACHE` on every release; its number is also the version shown in Settings, App Version |
| `lib/` | jsPDF (PDFs), SheetJS (Excel) and Supabase (sign-in and sharing) |
| `supabase/push.sql` | Phone notifications: the phones table and the 15-minute schedule. Run after setup.sql |
| `supabase/functions/wd-notify/` | The function that sends notifications. Deploy in Supabase, Edge Functions, with Verify JWT off |
| `supabase/setup.sql` | Database tables, access rules and functions. Paste into the Supabase SQL Editor and run. Safe to run again |
| `tests/` | Browser tests. See `tests/README.md` |
| `wedding-desk-template.xlsx` | Blank Excel template the app fills in for Download Excel |

## Making a change

```
# edit src/app.html
python3 build.py --test       # writes index.html and a test copy
node tests/flows.js           # plus any other tests that apply
# bump CACHE in sw.js, add a line to WHATS_NEW in src/app.html,
# run the build again, commit, push to main. GitHub Pages publishes it.
```

### Keeping the Help Center current

After a round of changes, check each guide in `src/help.json` against the screens it describes
(labels, button names, step order), retake pictures for any screen that changed, and add a guide
for anything new. Pictures are phone-width crops of the example wedding, saved as `.webp` about
600 pixels wide in `help/img/`, named in each step's third field.

## Supabase settings this app expects

- **Authentication, Sign In / Providers, Email:** on, with **Confirm email** off. The app never sends email.
- **Authentication, URL Configuration:** Site URL set to the link above.
- **SQL Editor:** `supabase/setup.sql` has been run.

## If someone forgets their password

The app doesn't send reset emails. In the Supabase SQL Editor, the project owner can set a temporary password, then ask the person to change it in Settings:

```sql
update auth.users
set encrypted_password = extensions.crypt('TemporaryPass123', extensions.gen_salt('bf'))
where email = 'their@email.com';
```

## Later phases

The `stationery-phase` branch holds the paused Stationery shop.
