# City Gym 2.0 Mohania: setup (one time, about 30 minutes)

Do this from a computer if you can. Keep this file open and tick off each step.

## A. GitHub (hosts the app, free). Use a computer.
1. Sign up at github.com and verify your email.
2. Top right **+ → New repository**. Name: `citygym`. Choose **Public**. Click **Create repository**.
3. Unzip `city-gym.zip` on your computer and open the `city-gym` folder.
4. On the new repository page click **uploading an existing file**.
5. Select everything **inside** the folder (including the `css` and `js` folders) and drag it onto the page. Do not drag the ZIP or the outer folder.
6. Click **Commit changes**. You should see `index.html`, `css` and `js` on the first page of the repository.
7. **Settings → Pages**. Source: **Deploy from a branch**. Branch: `main`, folder `/ (root)`. **Save**.
8. Wait 1 to 5 minutes and refresh. Your address is `https://YOUR-USERNAME.github.io/citygym/`.
9. Opening it now shows "Setup not finished". That is correct until sections B to D are done.

## B. Firebase (database and login, free Spark plan)
1. Go to console.firebase.google.com and sign in with a Google account.
2. **Create a project**. Name it `citygym`. Turn **Google Analytics off**. Create.
3. In the left menu open **Build → Authentication → Get started**. Choose **Email/Password**, switch it **on**, Save.
4. Still in Authentication, open the **Users** tab → **Add user**. Enter your email and a strong password. This is your owner login.
5. In the Users list, copy the **User UID** of that user (a long code).
6. Open **Build → Firestore Database → Create database**. Pick a location near you (for example `asia-south1`, Mumbai). Choose **Production mode**. Create.
   Then open the **Rules** tab, delete everything, paste the contents of `firestore.rules`, replace `PASTE_OWNER_UID_HERE` with the UID from step 5, and click **Publish**.
   Do not choose "test mode". Test mode rules lock the database after 30 days.
7. If the app later says "Database refused access", the UID in the rules is wrong. Fix it here and publish again.
8. Click the gear icon → **Project settings**. Under **Your apps** click the web icon `</>`. Name it `citygym`. Do **not** tick Hosting. Register.
   Copy `apiKey`, `authDomain`, `projectId`, `appId` into `js/config.js`.
9. Open **Authentication → Settings → Authorized domains**. Click **Add domain** and add `YOUR-USERNAME.github.io`.
10. Optional but recommended: in **Authentication → Settings → User actions**, untick **Enable create (sign-up)** if it is shown.

## C. Cloudinary (photos, free plan)
1. Sign up at cloudinary.com with the free plan.
2. On the Dashboard, copy your **Cloud name**.
3. Gear icon → **Upload → Upload presets → Add upload preset**.
   - **Signing mode: Unsigned**
   - **Folder:** `citygym`
   - **Allowed formats:** `jpg,png,webp`
   - Save, then copy the **preset name**.
4. Paste the cloud name and preset name into `js/config.js`.

## D. Put your values in the app
1. On GitHub open `js/config.js` → pencil icon → paste your values → **Commit changes**.
2. Wait a minute, open your GitHub Pages address, sign in with the owner email and password from B4.
3. You should see the "Morning or Evening?" question, then **Signed in, database connected ✓**.

## Free-plan limits that could stop the app
- **Firestore (Spark):** daily free quota (about 50,000 reads and 20,000 writes per day, 1 GiB storage; check Firebase pricing for today's numbers). If you cross it, the app pauses until the next day. You are never charged on Spark. This app keeps reads low by caching members on the device.
- **Cloudinary free:** a monthly credit allowance shared by storage, transformations and bandwidth. Small 200x200 photos use very little. If it runs out, new photos or old photo links may stop until next month. Nothing is billed on the free plan.
- **Unsigned preset:** anyone who reads your source can upload to that preset. The restrictions in step C3 limit it. The worst case is wasted credits.
- **GitHub Pages:** free for public repositories, with generous traffic limits. Private repositories need a paid plan for Pages.
- **Firebase apiKey is public by design.** Your data is protected by the rules in B6, not by hiding the key. Keep your Google account secure and use 2-step verification.
- **Back up regularly.** Use menu → Backup and export every week. Firebase has no automatic backup on the free plan.

## E. Daily use and changes
- **Phone icon:** iPhone Safari: Share → Add to Home Screen. Android Chrome: menu → Add to Home screen.
- **Second device:** open the same address and sign in.
- **Update a file:** open it on GitHub → pencil → paste → Commit changes. Wait a few minutes, then reopen the app.
- **Change password:** on the sign-in screen type your email and tap Forgot password.

## F. Problems
| What you see | Fix |
|---|---|
| 404 page | Check Settings → Pages; `index.html` must be on the first page of the repository |
| Blank or unstyled page | `css` and `js` folders are missing; upload them again |
| Setup not finished | Fill in `js/config.js` |
| Database refused access | The UID in Firestore Rules is wrong (step B6) |
| Unauthorized domain | Add `YOUR-USERNAME.github.io` (step B9) |
| Photo upload fails | Check cloud name and preset; preset must be Unsigned |
