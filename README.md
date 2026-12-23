# Fonte for Hevy

Your training, sculpted. A 3D body that grows with the sets you log in Hevy, week by week, and that you can print as a statue.

![The body screen, front and back, with sets per muscle](docs/body.jpg)

Built for Hevy Labs, category Data visualization. Independent project, not published or endorsed by Hevy.

Live: https://fonte-hevy.vercel.app (the demo needs no account)

## What it does

- **Body**: every muscle swells along its own belly according to its sets. Play the year back week by week, compare with a neutral body, pick the period: each one is drawn on the scale of your own history, so twelve weeks and two years do not look alike. Even at full size the body stays within what a drug-free lifter can look like.
- **Your head**: man or woman, nine hairstyles, four hair colours, beard, glasses, and your own face from one photo. The same head shows on the body, in the story and on the printed statue.
- **Muscle sheet**: direct and assisting sets, weekly curve against the goal of that muscle, exercises, best set, last session.
- **Statue**: watertight STL with base and engraved name, 100, 150, 200 mm or any height from 90 to 400 mm, computed in the browser.
- **Story**: five camera shots and a 1080 × 1920 card without name, date or weight.
- **Catch-up session**: one weekly goal per muscle, the muscles behind theirs, and one session to catch up that fits the time you have (20, 30, 45, 60 minutes or any other), with exercises and loads from your own history. The time comes from your own pace: minutes per set, rests included, median of your last 30 sessions. Switch the body between now and with the session.
- **Compare**: two periods side by side on the same scale.

The shape shows training volume. It is not the user's real body.

## How sets are counted

- Warm-up sets are left out. Normal, drop and failure sets count.
- Main muscle: 1. Assisting muscle: 0.5. Both come from Hevy's exercise templates, never from exercise names.
- Muscle groups are exactly Hevy's (for example, one group for the shoulders).
- A jump of more than 25 % in under 21 days is treated as a change of machine, not a record.

## Privacy

Sessions go from the Hevy API to the browser and are never stored. The four functions in `api/oauth` only swap the OAuth code and refresh the token. Tokens live in HttpOnly cookies. Scopes: `read-workout`, `read-exercise`, `read-profile`.

A face photo is read in the browser by two small networks served by the site itself. It is neither sent nor kept: only 468 points stay in local storage, until the visitor removes them.

Hevy does not share the sex of the user, so the app asks once when it opens.

## Run it

```
npm install
npm run dev
npm test
npm run build
```

The Hevy connection needs `HEVY_CLIENT_ID` and `HEVY_CLIENT_SECRET` (see `.env.example`), set in Vercel, never in the repository.

## How the body is made

`tools/body` builds both bodies with scripts: MakeHuman base mesh and targets, muscle regions and relief transferred from an anatomy atlas, a belly profile and fibre direction for each muscle, then compression (about 1.3 MB per body). `measure.py` checks the result with a virtual tape measure: from never trained to full size, the 1.75 m man goes from a 30 to a 38 cm arm and from a 103 to a 108 cm chest, the 1.61 m woman from a 25 to a 30 cm arm. Hair, beard and glasses are closed volumes sculpted by `hair.py` around each head; glasses have a second, sturdier version for printing. For a photo, 468 landmarks are aligned on the head and a smooth displacement field, limited to 16 mm, moves skin, hair and glasses together: a likeness, not a portrait. The statue is a signed distance field of the sculpted mesh joined to a base, remeshed with surface nets.

## Licences

Code: MIT. Bodies and statues (`public/models`, exported STL): CC BY-SA 4.0. See [CREDITS.md](CREDITS.md).
