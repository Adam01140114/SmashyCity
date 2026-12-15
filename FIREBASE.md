# Smashy City in Firebase

The game keeps each player's progress (cash in the bank, cars owned and driven, best scores, totals) on the device,
and in Firestore at `smashycity/<uid>` (city/cloud.js). Players start as guests (anonymous sign-in, remembered by the
browser); "Make an account" in the car shop links the guest to Google or an email and password, so the same progress
loads on any computer.

## Console settings

- Authentication > Sign-in method: Anonymous, Email/Password and Google enabled.
- Authentication > Settings > Authorized domains: add `adam01140114.github.io` and
  `platnms-mac-mini.tail7f705f.ts.net` (needed for the Google sign-in window).
- Firestore rules: add this block inside `match /databases/{database}/documents { ... }` (it uses the project's
  `isOwner(uid)` function):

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
