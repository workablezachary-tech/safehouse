# Safehouse 0.1 (test build)

Your guns, range days and records, encrypted on your phone.

## Put it online with GitHub Pages (about 10 minutes, once)

You need a computer for step 2 (dragging a folder in). After that, everything happens on phones.

1. **Make a repository.** Sign in at github.com, tap **+** (top right) → **New repository**. Name it `safehouse`, choose **Public** (GitHub Pages is free for public repositories; the code is public, your data never is), and tap **Create repository**.
2. **Upload the files.** Unzip `safehouse.zip`. On the new repository's page, click **uploading an existing file**. Open the unzipped `safehouse` folder, select **everything inside it** (index.html, the css, js, fonts, icons and vendor folders, and the rest) and drag it onto the page. Wait for the list to finish, then click **Commit changes**.
3. **Turn on Pages.** In the repository, go to **Settings → Pages**. Under **Build and deployment**, set **Source** to **Deploy from a branch**, **Branch** to **main** and the folder to **/ (root)**, then **Save**.
4. **Get your link.** After a minute or two, the Pages screen shows `https://YOUR-USERNAME.github.io/safehouse/`. Open it on your phone.
5. **Install it.** iPhone: Safari → Share → **Add to Home Screen**. Android: Chrome → ⋮ → **Install app**. Send the same link to your friends.

**Updating later:** upload the changed files the same way (same names overwrite), then commit. Phones pick up the new version the next time the app opens online.

## What testers should know

- **Everything stays on the phone.** There is no account and no server. Guns, photos, serial numbers, ID photos and range logs are encrypted with your vault code and stored in the browser on that phone.
- **Add it to the Home Screen.** On iPhone, Safari can clear website data that hasn't been used for a while. Installing the app to the Home Screen avoids that.
- **Back up.** Settings → Encrypted backup saves a file you can restore on a new phone (it only opens with your vault code). There is no way to recover a forgotten code.
- **Microphone.** Live counting and dry-fire timing ask for the mic the first time. Put the phone on the bench beside you. Always check the count on the debrief screen.
- **Decoy code.** A second code opens a harmless vault with one shotgun.
- **Suggestions** (Intel tab) are sent through your own Messages or email, so set up who they go to.

## Not in this build yet

Face ID (the web version uses your code), Apple Watch recoil counting, receipt text scanning, ammo barcode scanning, and shared votes on suggestions.

## Credits and licenses

See `LICENSES.md`.
