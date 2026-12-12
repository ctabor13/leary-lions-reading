# 🦁 Leary Lions Reading

A K-3 phonics and reading game for the Leary Lions, with a teacher dashboard.

**Play:** https://ctabor13.github.io/leary-lions-reading/ · **Set up:** [SETUP.md](SETUP.md)

## Three levels

| Level | What kids do |
|---|---|
| **1. Sound Builder** | Letter names, letter sounds, first / middle / last sounds, rhyming, and word chains (cat → can → man) |
| **2. Word Builder** | Drag letter tiles to spell a word from a picture or from hearing it. CVC, digraphs, blends, silent e, r-controlled, vowel teams, oi/ou, consonant-le, two-syllable |
| **3. Story Builder** | Pick a name and an animal, and a decodable story is built for them. Optional computer reader with word highlighting, then comprehension questions with instant feedback |

Every tap has a sound and an animation; right answers get chimes, sparkles and confetti; rounds end with stars. Leo the lion cub gives every direction out loud, so kids who can't read yet can play on their own.

## Teacher side

Passcode-protected classes (several teachers can share one install), students (first names only + an animal avatar), groups, assignments for the class / a group / one child, your own decodable stories with a word-type checker, and reports: class progress grid, each child's accuracy over time, skill breakdown, tricky items, CSV download and print.

## How it's built

- `src/kid`: the game. `src/teacher`: the dashboard. `src/data`: word bank, phonics items, story library.
- `src/server/core.ts`: every data rule, written once. It runs in the browser (try-it-out mode) and is bundled into `apps-script/Code.gs`, the Google Apps Script that stores data in a Google Sheet.
- Sounds are synthesized (Web Audio), speech is the device's own voice (Chromebooks use Google's), and pictures are emoji. There are no media files to license.

```bash
npm install
```

```bash
npm run dev
```

```bash
npm test
```

```bash
npm run build
```

`npm run build` also regenerates `apps-script/Code.gs`.
