# Fonte for Hevy

Your training, sculpted. A 3D body that grows with the sets you log in Hevy, week by week, and that you can print as a statue.

![The body screen, front and back, with sets per muscle](docs/body.jpg)

Built for Hevy Labs, category Data visualization. Independent project, not published or endorsed by Hevy.

Live: https://fonte-hevy.vercel.app

## Try it in one minute

1. Open the link. The demo needs no account and no Hevy subscription. Its sessions are invented and labelled as such.
2. **Compare** shows the last twelve months as twelve bodies. Pick two of them.
3. **Body**, then "Hidden in your log": up to three things your history says that a list of sessions does not show, each with its proof.
4. **Connect Hevy** reads your own sessions, read only. "Disconnect and erase" undoes it.

Something wrong or missing? Open an issue in this repository.

![Twelve months, twelve bodies, with the same numbers in a table](docs/months.jpg)

![A finding: more chest sets, same strength](docs/finding.jpg)

## What it does

- **Body**: every muscle swells along its own belly according to its sets. Play the year back week by week, compare with a neutral body, pick the period: each one is drawn on the scale of your own history, so twelve weeks and two years do not look alike. Even at full size the body stays within what a drug-free lifter can look like.
- **Your head**: every body starts without hair. In Statue you pick one of eight hairstyles, four hair colours, beard, glasses, or your own face: a guided camera takes one picture from the front and one from the side. The same head then shows on the body, in the story and on the printed statue.
- **Twelve months, twelve bodies**: one small body per calendar month, all on one scale, with the same numbers in a table. Pick two months to put them side by side.
- **Hidden in your log**: up to three findings, each about a different muscle, with the chart that proves it. More sets without more strength. More strength without more sets. A muscle that works without ever being named. One always left for the end of the session. Two opposite muscles far apart. One that dropped lately. Nothing is said before eight sessions.
- **Does the work pay?**: change in weekly sets next to change in estimated strength, muscle by muscle, between two periods.
- **Last 7 days**: your week against your weekly goals, before and after your newest session. When you come back, it shows what is new since your last visit.
- **Muscle sheet**: direct and assisting sets, weekly curve against the goal of that muscle, estimated strength over time, exercises, best set, last session.
- **Statue**: watertight STL with base and engraved name, 100, 150, 200 mm or any height from 90 to 400 mm, computed in the browser.
- **Story**: a few camera shots, one of them your top finding, then a 1080 × 1920 card and a 9-second vertical video of the body being built. Both are made on your device, without name, date or weight.
- **Catch-up session**: one weekly goal per muscle, the muscles behind theirs, and one session to catch up that fits the time you have (20, 30, 45, 60 minutes or any other), with exercises and loads from your own history, lighter after a long break from an exercise. The time comes from your own pace: minutes per set, rests included, median of your last 30 sessions. Switch the body between now and with the session.
- **Compare**: two periods side by side on the same scale.
- **Installable** on a phone or a computer, in English and French, usable with the keyboard and with reduced motion.

The shape shows training volume. It is not the user's real body.

## How sets are counted

- Warm-up sets are left out. Normal, drop and failure sets count.
- Main muscle: 1. Assisting muscle: 0.5. Both come from Hevy's exercise templates, never from exercise names.
- Muscle groups are exactly Hevy's (for example, one group for the shoulders).
- Weeks start on Monday. A period that is still running is averaged over the days gone by.
- Estimated strength is the Epley one-rep max of the best set of each session. Two periods are compared on the same exercises only, each done at least three times in both, with the median, so one lucky day or a new machine does not count.
- Cardio and full-body sets have no muscle in Hevy. They count in the total and the app says they are not on the body.
- A jump of more than 25 % in under 21 days is treated as a change of machine, not a record.

## Privacy

Sessions go from the Hevy API to the browser and are never stored. The four functions in `api/oauth` only swap the OAuth code and refresh the token. Tokens live in HttpOnly cookies. Scopes: `read-workout`, `read-exercise`, `read-profile`.

Face photos are read in the browser: the front by two small networks served by the site itself, the side by an outline search (`src/face/outline.ts`) that the visitor checks by dragging six points. They are neither sent nor kept: only 468 points, six profile points and a small grey print of the features (256 x 336 pixels) stay in local storage, until the visitor removes them.

The browser also keeps the settings and the date of the last session read, to show what is new.

Hevy does not share the sex of the user, so the app asks once when it opens.

## Run it

```
npm install
npm run dev
npm test
npm run build
```

The Hevy connection needs `HEVY_CLIENT_ID` and `HEVY_CLIENT_SECRET` (or `CLIENT_KEY_ID` and `CLIENT_KEY_SECRET`; see `.env.example`), set in Vercel, never in the repository.

## How the body is made

`tools/body` builds both bodies with scripts: MakeHuman base mesh and targets, muscle regions and relief transferred from an anatomy atlas, a belly profile and fibre direction for each muscle, then compression (about 1.3 MB per body). `measure.py` checks the result with a virtual tape measure: from never trained to full size, the 1.75 m man goes from a 30 to a 38 cm arm and from a 103 to a 108 cm chest, the 1.61 m woman from a 25 to a 30 cm arm. Hair, beard and glasses are closed volumes sculpted by `hair.py` around each head; glasses have a second, sturdier version for printing. For a photo, 468 landmarks are aligned on the head and a smooth displacement field, limited to 16 mm, moves skin, hair and glasses together. The grey print (brightness divided by its surroundings, so the light of the photo is gone) then darkens and cuts in eyebrows, eyes and lips. One photo gives no true profile. The statue is a signed distance field of the sculpted mesh joined to a base, remeshed with surface nets; the head is carved again on a grid three times finer.

## Licences

Code: MIT. Bodies and statues (`public/models`, exported STL): CC BY-SA 4.0. See [CREDITS.md](CREDITS.md).
