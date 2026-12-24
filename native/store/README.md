# The page of Valesta in a store

What to write in App Store Connect, and why. Nothing here is published: the account of the company comes first.
[`listing.json`](listing.json) has the texts, in English and in Italian; `tests/store-listing.test.js` checks their lengths and
their facts. The same texts fit Google Play, whose short description is `short`.

## Before

| What | Who | Note |
|---|---|---|
| D-U-N-S number of the company | the company | Free. Apple asks for it for an account of an organisation. |
| Apple Developer Program | the company | 99 USD a year. |
| A trial on a real iPhone (TestFlight) | the company | Camera and QR code, permission of the local network, photos, low space: a simulator does not have them. |
| Name | — | `Valesta`. If somebody has it: `Valesta – Property valuation`. |

## The fields

| Field | What to write |
|---|---|
| Name, subtitle, promotional text, description, keywords | `listing.json`. Keywords count in bytes: 100 at most. |
| Privacy policy | `https://domestone-ai.github.io/Valesta/privacy/` (`#it` for the Italian page) |
| Support | `https://github.com/domestone-ai/Valesta/blob/main/docs/support-and-feedback.md`; for the Italian page of the store, `support-and-feedback.it.md` |
| Category | Business; second: Productivity |
| Price | Free, with no purchase in the app |
| Version | the one of the release; `native/ios/App/App.xcodeproj` has it as `MARKETING_VERSION` |
| Encryption | `ITSAppUsesNonExemptEncryption` is `NO` in `Info.plist`: the app uses the encryption of iOS only |
| Mac with an Apple chip | Off, until somebody has tried it |
| Data of the company in the EU | Address, phone and e-mail that Apple shows on the page. The company gives them. |

## Privacy

Apple calls data "collected" when they go to the developer or to its partners, and stay there longer than the answer
takes ([App privacy details](https://developer.apple.com/app-store/app-privacy-details/)). Partners are companies whose
code is in the app. Domestone has no server for Valesta, and the app has no code of other companies that sends data.
A map, the search of an address and an AI service get a request only when the person turns them on, directly from the
device. So our answer is **Data Not Collected**. The account holder confirms it: Apple's page does not speak of a
service that the person chooses with a key of their own.

`native/ios/App/App/PrivacyInfo.xcprivacy` says the same. When a new library comes into the app, read both again.

## Notes for the review

> Valesta is a valuation tool for property professionals. No account is needed and the app works without a network.
>
> 1. Tap **See the example** on the first screen. It is an invented property.
> 2. The third screen, **Value and PDF**, shows the value and how each comparable moves it. **Create the PDF** makes the
>    A4 report on the device.
> 3. The menu **···** › **Privacy and outside services** lists every service that can receive data. All are off.
>
> **Local network.** The app asks for it only when the person links the phone with Valesta for Windows on their own
> network. The video shows the link: *add the address of the video*.
>
> **AI.** The person can copy an instruction, give it to a chat of their own and paste the answer: the app sends nothing. The
> assistant works only with a key that the person writes. The app says which service gets which data and asks before the
> first message.
>
> **Position, camera, photos.** Only when the person presses the button that needs them. A valuation is complete without.

## The pictures

The App Store asks for at least one picture for each size: iPhone 1206 × 2622 or 1320 × 2868, iPad 2064 × 2752, PNG or JPEG with
no transparency ([sizes](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/)).
`listing.json` has the six screens and the words above each one, in the order of the page, in English and in Italian.

1. On a Mac, or with the workflow `ios.yml`, take the screens in the simulators of an iPhone 17 Pro Max and of an iPad Pro 13":
   `native/ios/try.sh "iPhone 17 Pro Max @ 26.2" store.e2e.test.js`. They go to `native/ios/App/output`.
2. `node tools/screens/store.js <folder>` puts them on the ground of the documents, with their words. The pictures for the store
   are in `dist/store/<device>/<language>/`.
3. Look at all of them before you send them.

Without a folder the program makes drafts, with the app in Chrome (`dist/store/draft/`). They show the place of things. Do not send
them: a picture must come from the app on that device.

No picture shows another mobile system, and no text names one: Apple refuses them.

## When the app is in the store

1. Write its address in `APP_STORE` (`build.py`), build again and publish the web app. Then the installation page sends an iPhone and an
   iPad to the store first, and the page of the computer in Safari offers to open the valuation in the app. Until then the two pages
   do not name the app: nobody can install it.
2. Put the app in the table **Install** of `README.md` and `README.it.md`, and take away the known limitation in the changelog.
