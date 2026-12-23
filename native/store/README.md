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
| The question before the first message to an AI service | the app | Apple's rule 5.1.2(i). **Not in the app yet** (23 December 2026): the notes for the review below count on it. |
| Name | — | `Valesta`. If somebody has it: `Valesta – Property valuation`. |

## The fields

| Field | What to write |
|---|---|
| Name, subtitle, promotional text, description, keywords | `listing.json`. Keywords count in bytes: 100 at most. |
| Privacy policy | `https://domestone-ai.github.io/Valesta/privacy/` (`#it` for the Italian page) |
| Support | `https://github.com/domestone-ai/Valesta/blob/main/docs/support-and-feedback.md` |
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
> **AI.** The assistant works only with a key that the person writes. The app says which service gets which data and asks
> before the first message.
>
> **Position, camera, photos.** Only when the person presses the button that needs them. A valuation is complete without.

## The pictures

At least one for each size that App Store Connect asks for: iPhone 1206 × 2622 or 1320 × 2868, iPad 2064 × 2752, PNG or
JPEG with no transparency ([sizes](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/)).
`native/ios/try.sh` leaves them in `native/ios/App/output`, in Italian. In this order:

1. `04-quick-3`: the value and what it comes from
2. `23-report`: the report
3. `05-visit`: the site visit
4. `03-quick-2`: the comparables
5. `18-style`: the brand of the agency
6. `26-privacy`: what leaves the device

No picture shows another mobile system, and no text names one: Apple refuses them.
