# Putting Terra online (accounts, leaderboards, duels)

Terra runs fully offline out of the box. To let people create accounts, post scores, and play each other,
connect it to a free Firebase project and host it there. It takes about 15 minutes, and you need a Google account.

## 1. Create the Firebase project
1. Go to <https://console.firebase.google.com> and click **Create a project** (any name, e.g. `terra-geo`). Google Analytics is optional.
2. In the project, click the **Web** icon (`</>`) to add a web app. Tick **Also set up Firebase Hosting**.
3. Firebase shows a `firebaseConfig` block. Keep that page open; you need four values from it in step 3.

## 2. Turn on sign-in and the database
1. **Build → Authentication → Get started → Sign-in method**, then enable:
   - **Google** (choose a support email)
   - **Email/Password**
   - **Anonymous** (this powers "Play as guest")
2. **Build → Firestore Database → Create database**. Choose a location near your players and start in **production mode**.

## 3. Add your config
Copy `.env.example` to `.env` and fill in the values from the `firebaseConfig` block:

```
VITE_FIREBASE_API_KEY=AIza...
VITE_FIREBASE_AUTH_DOMAIN=terra-geo.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=terra-geo
VITE_FIREBASE_APP_ID=1:1234:web:abcd
```

These values aren't secret: they ship to every browser. The security rules in `firestore.rules` control what players can do.

## 4. Deploy
```bash
npm install
npx firebase login
npx firebase use --add          # pick your project
npm run deploy                  # builds the app, then uploads the site, security rules and database indexes
```

Firebase prints your live address, e.g. `https://terra-geo.web.app`. Share that link with players.

> The first deploy creates the database indexes. Leaderboards and quick match can show errors for a few
> minutes until the indexes finish building (the Firestore → Indexes page shows progress).

**Using your own domain:** Hosting → Add custom domain. Then add the domain under Authentication →
Settings → Authorized domains, or Google sign-in will refuse it.

## Testing locally without a real project
```bash
npm run emulators       # terminal 1: local auth + database (needs Java)
npm run dev:emulator    # terminal 2: the app, wired to the emulators
```
Open two different browsers (or one normal and one private window) to play a duel against yourself.

## Costs
Firebase's free Spark plan covers about 50,000 database reads a day. Each leaderboard view reads up to 50 entries,
and a duel uses roughly 40 reads and writes, so a few hundred daily players fit comfortably. If you outgrow it, the
pay-as-you-go Blaze plan costs cents per extra 100,000 reads.

## Known limits
- **Scores come from the player's browser.** The rules make sure each player can only write their own entry, with
  sane values, but a determined cheater could post a fake score. To prevent that, move scoring to a server
  (Cloud Functions), or moderate by deleting entries in the Firestore console.
- **Leaving a duel** gives the opponent a win after 20 seconds. The player who left isn't recorded as losing.
