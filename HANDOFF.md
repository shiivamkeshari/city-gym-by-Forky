# HANDOFF: City Gym 2.0 Mohania

If you are another AI: continue from "Exact next step". Do not rebuild finished parts. Only change the files that need it.

## 1. Full original prompt (verbatim)

Build "City Gym 2.0 Mohania", a gym management web app for a gym owner. Show "Made by Forky" on top of the interface as its in the present vrsion

WORKING RULES (to save credits)
- Don't repeat my requirements or explain code unless I ask.
- Make sensible assumptions, note them in one line, and continue.
- Write complete, working files in small separate modules. Later, change only the files that need it.
- Build one part at a time. After each part, stop and wait for "next".

TECH
- Static app hosted on GitHub Pages: plain HTML, CSS, JavaScript, no build step.
- Online database: Firebase Firestore (free Spark plan), synced across devices.
- Owner login with Firebase Authentication, and security rules so only the owner can read or write data.
- Photos: compress in the browser to a small thumbnail (about 200x200, under 15 KB), upload to Cloudinary (free plan, unsigned upload) and store only the link in the database.
- Permanent use: no trials, expiry dates or paid-only services. Tell me about any free-plan limit or condition that could stop the app.

DESIGN
- Minimal, mobile-first, WhatsApp-like chat interface with a text box and send button.
- Only two direct buttons on the home screen: "New" and "Renewal".
- Everything else is in a slide menu that opens by swiping (also provide a menu icon).
- Typing a menu item's name and sending it opens the same screen.

FEATURES
1. Session: on opening, ask "Morning or Evening?". Remember the answer for 4 hours and don't ask again in that time, even after closing and reopening. After 4 hours, ask again.
2. Session switch: typing "morning" or "evening" and sending it switches the session immediately and restarts the 4 hours. Always show the current session on screen.
3. New member: name, phone, photo (camera or gallery, optional), joining date, plan, amount paid, dues, expiry date.
4. Renewal: find the member, choose plan and payment, update expiry, keep history.
5. Attendance: I send member names one by one. Each is marked for today's date and current session. Reply with a small photo (just enough to recognise the face) and subscription data: plan, start date, expiry date, days left, dues. Highlight expired or expiring members. Handle partial or misspelled names, ask me to pick when names match more than one person, and prevent duplicate marking.
6. Menu: attendance sheet (by date, month, session), subscription sheet, member list and profiles, expired members, expiring soon, pending dues, collection report (daily and monthly), inactive members (absent for 7+ days), plans and prices (editable), data backup and export (CSV).

BUILD IN PARTS
1. Project structure, Firebase and Cloudinary setup steps (beginner friendly), login, database design, security rules.
2. Chat home screen, session logic, slide menu, typed commands.
3. New member, photo upload, renewal, plans.
4. Attendance with photo and subscription card.
5. All reports, export and backup.
6. Testing, GitHub Pages deployment guide, final fixes.

HANDOFF (so another AI can continue)
- In Part 1, create HANDOFF.md containing this full prompt, the file structure, database design, decisions made, completed parts, pending work and the exact next step.
- Update it at the end of every part, and give it before stopping.
- If HANDOFF.md is provided to you, continue from the next step without rebuilding finished work.

Start with Part 1.

## 2. File structure
```
index.html          credit bar, setup-error card, login card, app shell:
                    header (menu icon, title, #sessionLabel), #chat (#feed, New/Renewal buttons, #composer),
                    #screen (back button, #screenBody), #scrim, #drawer (menu list, Sign out)
css/style.css       tokens (light/dark), credit bar, login, header, bubbles, quick-reply buttons, composer, drawer, screen
js/config.js        firebaseConfig, cloudinary {cloudName, uploadPreset}, APP {name, credit}, configOk()
js/firebase.js      ONLY place with Firebase CDN URLs (v10.12.4); exports auth, db, Firestore functions
js/auth.js          login, logout, resetPassword, onUser, friendly()
js/util.js          $, todayISO, bubble(text, cls, actions=[[label, fn(bubbleEl)]]), bubbleNode(node, cls), date helpers (parseISO, toISO, addDays, diffDays, fmtDate), rs, norm, title, nowHM
js/session.js       4-hour session in localStorage "cg_session" {value, until}; current(), set(), label(), render(), watch(onExpire)
js/menu.js          SCREENS list, matchItem(text), drawer (open/close, swipe), openScreen/closeScreen (history back support),
                    registerScreen(id, fn(container)), initMenu(), resetUI()
js/chat.js          handle(text) router, ask/choose session, help, init(), start()
js/ui.js            h(tag, props, ...kids), field(label, input), avatar(m, cls), chip(text, kind)  (text nodes only)
js/search.js        rank(query, membersArray) → [{m, score}] (partial names + small spelling mistakes); decide(results) → {none}|{pick}|{many}
js/store.js         DATA LAYER: state {members Map, plans}, loadAll(force), members(), plans(activeOnly), statusOf(m), renewalStart(m, addDays),
                    safe(promise), createMember, renewMember, payDue, updateInfo, resetStore, EXPIRING_DAYS=7
js/photo.js         compress(file) (200x200 JPEG under 15 KB), upload(blob) to Cloudinary, photoPicker(currentUrl) widget
js/planblock.js     planBlock(getStart) shared plan/price/paid/dues/expiry fields; values() → {plan,price,paid,due,start,expiry,days}|{error}
js/plans.js         Plans and prices screen (list, add, edit, hide/show; seeds 1 Month 30d ₹600 and 3 Months 90d ₹1500 if empty)
js/newmember.js     "new" screen
js/renewal.js       "renewal" screen (search, form), startRenewal(id), kindClass(status)
js/members.js       "members" screen (search list, profile, receive due payment, edit details, history)
js/attendance.js    markAttendance(text) (called from chat.js), mark(), undo(); names handled in order, several per message (comma/newline)
js/card.js          attendanceCard(m, {sessionLabel,time,note,actions}) → {node, kind: ok|warn|bad}
js/reports.js       screens: attendance-sheet (day/month, session filter), subscriptions (search, soonest expiry first), expired, expiring (3/7/14/30 days),
                    dues, inactive (7+ days absent, optional "active plans only"), collection (daily/monthly); initReports()
js/export.js        screen "backup": CSV for members, subscriptions, payments, attendance (date range or all), "Download everything"; localStorage cg_lastBackup; initExport()
js/features.js      initFeatures(): registers the Part 3 screens; imported by app.js after config check
js/app.js           boot: config check, login form, auth gate, calls initMenu(), initChat(), startChat() after login, DB check
firestore.rules     owner-only rules (UID placeholder)
SETUP.md            beginner setup and free-plan limits
HANDOFF.md          this file
```
Register any new screen module in js/features.js.

### How later parts plug in
- Fill a screen: in the new module, `import { registerScreen } from "./menu.js"` and call `registerScreen("plans", container => {...})`; import the module once from app.js. Screen ids: new, renewal, attendance-sheet, subscriptions, members, expired, expiring, dues, collection, inactive, plans, backup. Until registered, a screen shows "Coming in Part N."
- Attendance (Part 4): in js/chat.js `handle()`, the last lines are the member-name branch (currently a placeholder bubble). Replace that placeholder with a call to attendance.js. The session check before it already exists.
- Menu items are defined only in `SCREENS` in menu.js (title, part, menu flag, typed names).

## 3. Database design (Firestore, all owner-only)
Dates are strings `YYYY-MM-DD` in the device's local time. `expiryDate` is the last valid day.
- `plans/{planId}`: `name`, `days` (number), `price`, `active` (bool), `sort` (number). Price can be overridden per member at sale time.
- `members/{memberId}`: `name`, `nameLower`, `phone`, `photoUrl` ("" if none), `joinDate`, `planId`, `planName`, `startDate`, `expiryDate`, `dueTotal`, `lastVisit` (date or ""), `createdAt`. Holds the CURRENT subscription so attendance needs one read.
- `subscriptions/{subId}`: history. `memberId`, `memberName`, `type` ("new" or "renewal"), `planId`, `planName`, `days`, `price`, `paid`, `due`, `startDate`, `expiryDate`, `createdAt`.
- `payments/{payId}`: money log for collection reports. `memberId`, `memberName`, `date`, `amount`, `kind` ("plan" or "due"), `subscriptionId`, `createdAt`.
- `attendance/{date}_{session}_{memberId}`: deterministic ID prevents duplicate marking per date+session. `date`, `session` ("morning"/"evening"), `memberId`, `memberName`, `time` (HH:MM), `createdAt`.
- Not in the database: session lives in `localStorage` key `cg_session`.

Free-quota rules for all code: load all members once per app open and match names in memory; use deterministic IDs with `getDoc` instead of queries; reports query by date range; keep the offline cache on (enabled in firebase.js).

## 4. Decisions made
- Part 3 decisions: members and plans are loaded once per app open into store.state (Members screen has Refresh). Writes use batches (member + subscription + payment). `safe()` stops waiting after 8 s so offline saves don't hang; they sync later and the UI shows a note. Plans are in days; expiry = start + days - 1 and can be edited per member; price and paid can differ per member. Dues live in members.dueTotal; "Receive payment" on a profile lowers it and writes a payments doc with kind "due". Renewal due adds to dueTotal. Subscription history docs keep their original due and are not edited. Duplicate member names are allowed after a second tap on Save. Photo upload failure blocks the save (error shown; use Remove to continue without photo). New/Renewal save posts a summary bubble in the chat and returns to it. Renaming a member does not rewrite old attendance/payment docs (they keep memberName at the time).
- Part 4 decisions: typed text that is not a command is a member name. decide(): one clear best match → mark immediately (even if the spelling was slightly off; the card shows who it was and has an Undo button); tied best matches → "Pick one" buttons showing name and phone; no match → error bubble. Attendance doc ID `{date}_{session}_{memberId}` makes duplicates impossible; before writing, a local Map and then getDoc check it, and a repeat shows the card with "Already marked in this session at HH:MM". Same member in morning and evening = two marks. Undo deletes the attendance doc and restores members.lastVisit. Expired members are still marked but shown in red; expiring (≤7 days) or dues > 0 shown in amber with a warning line. Card buttons: Renew (expired, expiring or dues), Profile (opens Members on that profile via openProfile), Undo. Attendance writes use safe() so offline marks sync later. attendance.js is loaded with dynamic import from chat.js.
- Part 5 decisions: reports read members from the store cache and use single-field range queries on `date` for attendance and payments (no composite index needed). Lists show at most 300 rows (note points to CSV export). Tapping a report row opens that member's profile; expired/expiring rows have a Renew button. Inactive = days since lastVisit (or joinDate if never visited) ≥ 7; relies on attendance keeping members.lastVisit updated. Collection month view sums payments by day; "Still owed" = sum of members.dueTotal. CSV: UTF-8 BOM, quotes/commas escaped, text starting with = + - @ gets a leading apostrophe (phone numbers untouched), downloads via Blob + a[download]. Exports read the whole collection once (attendance can be limited by date range). "Download everything" sets the last-backup date shown on the screen.
- Plain ES modules, no build step. Works on GitHub Pages, not from a double-clicked file.
- Firebase web SDK v10.12.4 from gstatic CDN, imported only in js/firebase.js and js/auth.js.
- Security by Firestore rules with the owner's UID. Sign-up disabled in console if possible.
- "Made by Forky" is a slim bar at the very top of every screen, text from config.js.
- All user-typed text is shown with textContent only.
- Session: 4 hours from the last choice; typing morning/evening (or tapping the buttons) restarts it; label in header shows time left; re-asked when it expires (checked every 30 s and when the app returns to the foreground). Menu screens work without a session; member names need one.
- Menu: opens by menu icon or by swiping right from the left 40% of the screen; swipe left or tap outside closes. Sign out lives at the bottom of the menu.
- Typed menu names are exact matches (case and extra spaces ignored), so member names are not hijacked except for words like new, plans, dues, expired, members, backup, export, attendance. A member with such a name needs a surname.
- Screens open over the chat; phone Back button returns to chat (history state).
- Renewal rule: if still active, new period starts the day after current expiry; if expired, starts today; expiry = start + plan days - 1. Part 3 documents any change.
- Assumption: plans are stored in days; custom price per member allowed.

## 5. Completed parts
- Part 1: structure, login, config, rules, setup guide, database design.
- Part 5: all reports, CSV export and backup. Node-tested: CSV escaping. Not browser-tested.
- Part 4: attendance by name, partial/misspelled match, pick list, duplicate prevention, photo + subscription card, undo. Node-tested: name decisions (pick/ask/none). Not browser-tested.
- Part 3: plans, new member with photo, renewal, members list and profile, due payments. Node-tested: search ranking and date maths. Not browser-tested.
- Part 2: chat home, New/Renewal buttons, session logic, slide menu with swipe, typed commands, stub screens. Code syntax-checked and menu matching tested in Node; not yet tested in a browser against a real Firebase project.

## 6. Pending
None. All 6 parts are written. Part 6 fixed: offline plan overwrite, stale dues across devices (increment), stale screen render, silent session prompt, load error message; added icon, manifest, TESTING.md, deployment guide.
Not yet browser-tested against a real Firebase project.

## 7. Exact next step
Owner follows SETUP.md and TESTING.md; fix only what the owner reports.
