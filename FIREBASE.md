# Smashy City in Firebase

The game keeps each player's progress (cash in the bank, cars owned and driven, best scores, totals) on the device,
and in Firestore at `smashycity/<uid>` (city/cloud.js). New guests save locally. Existing anonymous sessions can still link their progress.
Open **My Garage** and expand the account row to create an email account or sign in with Google.
Signing in adds guest cash and unlocks to the account. Signing out starts a fresh local garage.

Cash goes to the bank during a run. Spending it does not reduce lifetime earnings.
The six rewards use `stats.cash` and unlock at $50, $125, $250, $450, $700 and $1,000.
All 31 road models fit the current 40-entry limit. Save data uses the existing fields below.

Use one device at a time and wait for **Synced** before switching. On reload the game
combines unlocked cars and records, then takes the bank from the newer save.
This is client-side progression. The rules below check ownership and document shape,
but players can change their own balance outside the game.

## Console settings

- Enable Email/Password and Google in Firebase Authentication.
- Add `adam01140114.github.io` to the authorized domains for Google sign-in.
- Keep the existing owner rule inside `match /databases/{database}/documents { ... }`.
  It uses the project's `isOwner(uid)` function.

```
    // Smashy City: each player's progress - only they can read or write it
    match /smashycity/{uid} {
      allow read: if isOwner(uid);
      allow create, update: if isOwner(uid)
        && request.resource.data.keys().hasOnly(['bank', 'owned', 'model', 'best', 'stats', 'stamp', 'updated'])
        && request.resource.data.bank is int
        && request.resource.data.bank >= 0
        && request.resource.data.owned is list
        && request.resource.data.owned.size() <= 40;
      allow delete: if false;
    }
```

The web settings in city/cloud.js aren't secret (they name the project); what may be read or written is up to these
rules. The game doesn't use Analytics.
