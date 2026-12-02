# re:Invent 2026 Beam raffle

One static page that does two jobs:

- **Booth slide** (above the fold): raffle headline, prizes, QR code, dates. Open `https://andrewmiller-mckeever-star.github.io/reinvent-beam-raffle/?booth=1` full-screen on the booth monitor.
- **Entry form** (below the fold): the QR code opens `?src=qr#enter`, which jumps straight to the form on phones.

Entries go to the Google Sheet "re:Invent 2026 Beam Raffle | Entries" through a Google Apps Script web app (`apps-script/Code.gs`).

## URL options

| URL | Use |
| --- | --- |
| `?booth=1` | Booth monitor or kiosk tablet. Hides the scroll button, tags entries as `kiosk`, and resets the form 10 seconds after a submit or after 2 minutes of no activity. |
| `?src=qr#enter` | What the booth QR code opens. |
| `?src=print#enter` | What the printable QR code (`assets/qr-print.png`) opens. |
| `?src=<anything>` | Make your own tracking link, for example `?src=email` or `?src=rep-jane`. |

## Connect the Sheet (one time)

1. Open the Sheet, then **Extensions > Apps Script**.
2. Replace the contents of `Code.gs` with `apps-script/Code.gs` from this repo and save.
3. In the function dropdown pick `setup`, click **Run**, and approve the permissions prompt.
4. **Deploy > New deployment**, type **Web app**, Execute as **Me**, Who has access **Anyone**. Click **Deploy** and copy the URL that ends in `/exec`.
5. Paste that URL into `config.js` and push.

If you edit `Code.gs` later, use **Deploy > Manage deployments > Edit > New version** so the URL stays the same.

## Live setup

- Web app (in `config.js`): deployed from the Apps Script project [here](https://script.google.com/home/projects/1LGj1BUZLCNBclhBGPd-OapABRfyw0mEXbJw3nbQDlQpP-MBlQZcN_Mf4/edit), Execute as Me, access Anyone.
- The script opens the Sheet by ID (`SHEET_ID` in `Code.gs`), so it works even though it isn't bound to the Sheet. Because it isn't bound, the Sheet has no **Raffle** menu.

## Drawing winners

Open the Apps Script project, pick the function in the dropdown, and click **Run**:

- `drawWinners` picks 1 grand prize and 5 runner-up winners from eligible entries (first entry per email, agreed to rules, "Exclude from drawing" blank).
- `deleteTestEntries` removes rows sent with `?src=test` (marked TEST ENTRY).
- `drawAlternate` picks a replacement who hasn't already won.

Put any text in the "Exclude from drawing" column to remove someone (for example, a government employee or a You.com employee). Test entries are excluded automatically.

## Regenerate QR codes

```sh
npx --yes qrcode -t svg -e M -q 2 -o assets/qr.svg "https://andrewmiller-mckeever-star.github.io/reinvent-beam-raffle/?src=qr#enter"
npx --yes qrcode -t png -e M -q 4 -w 2000 -o assets/qr-print.png "https://andrewmiller-mckeever-star.github.io/reinvent-beam-raffle/?src=print#enter"
```
