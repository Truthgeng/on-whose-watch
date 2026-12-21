# On Whose Watch

We rented a shortlet in Lagos and paid a caution fee. Hours after we checked out, the caretaker called about a broken lamp. Our video had missed that corner, so we had to replace the lamp before we got our money back.

**On Whose Watch** is a booking and handover layer for anything that is rented out. One person is always responsible for the thing, and that responsibility passes from caretaker to guest and back, signed by both sides, on Stellar. Rent and deposit are held by the contract. The rent reaches the caretaker only when the guest checks in, and the caretaker can only claim for what happened on the guest's watch.

**Demo video (2 minutes):** https://youtu.be/oXJalIejDTs

## Judge it in three minutes

1. Open https://onwhosewatch.vercel.app/try. Accounts are made in the background while the page loads, so setup is instant.
2. Press **Use sample photos** at each step and play caretaker, guest and mediator in turn.
3. After the return, press **Claim the bedside lamp**. The contract refuses: it was already on the caretaker's watch.
4. Press **See the signed agreement**: the stay's terms in plain words, rebuilt from the contract in your browser and signed by all three wallets.

To book like a newcomer to Lagos, open https://onwhosewatch.vercel.app/stays, pick a place marked Example, and request it with any Stellar testnet wallet (see "Find a place and book" below).

## How it differs from other rental escrows

Holding a deposit in a contract is not new. RentSafe and StellarRent (on Trustless Work) do it on Stellar, and Rentible, DeWork and RxEAL do it elsewhere. They answer one question: who gets the money. On Whose Watch answers the question that comes first: **whose watch was it when this broke?**

| | A plain deposit escrow | On Whose Watch |
|---|---|---|
| Deposit held by a contract | Yes | Yes |
| Who was responsible at any moment | Not recorded | Recorded on-chain; `who_at(thing, time)` returns who had it |
| A claim made after checkout | Someone has to judge it | Refused by the contract (`Error #9`), the lamp story |
| Rent | Paid to the host up front | Held until the guest checks in |
| Condition of each item | Photos in a chat | SHA-256 of every photo on-chain, before and after |
| Place not as described | Argue it out | `refuse_arrival`: deposit back at once, mediator decides the rent |
| Host goes silent | Money stuck | `settle` returns the deposit to the guest |
| Who decides a dispute | The platform | A mediator both sides agreed to, from a vetted registry contract, award capped at the amount in dispute |
| The terms | Code only | A plain-language agreement rebuilt from the chain and signed by all three wallets |
| Proof a host is fair | None | Public record and badge: stays, rejected claims, refusals, cancellations |
| Booking | Escrow only | Listings, dates, double-booking checks, offers from the app |

**Why not build on Trustless Work?** Trustless Work is a good general escrow: money is released when milestones are approved. Here the release depends on time and on who held each item when. That means a responsibility log, item-level fault marks that block claims, and windows that close on their own. These are the core of the contract, not something that can be added on top of a milestone escrow. A platform that already uses Trustless Work for payments could still call `who_at` on this contract as its source of proof.

## Status

Built for Stellar Hacks: Full Orbit. Testnet only, not audited. All money is play dollars or test USDC.

| Part | State |
| --- | --- |
| Watch contract (`contracts/watch`) | 30 tests passing: rent held until check-in, booking ahead, refusing a place on arrival, no-shows, cancellations, claims, late bills |
| Mediator list (`contracts/mediators`) | 2 tests passing. Anyone applies, the platform approves or adds people directly |
| Play Dollar (`contracts/test-dollar`) | Play-money token, 2 decimals, anyone can mint |
| Testnet deployment | Live, see below |
| App (`app/`) | Live at https://onwhosewatch.vercel.app |
| Find a place and book (`/stays`, `/trips`, `/list`) | Live with seven example shortlets modelled on real Lagos listings, three of them checked in person by a sample vetted mediator. Booking, check-in, return and a refused arrival tested on testnet (stays 1 and 2) |
| Car hire, equipment, event hall | Version 2. The same contract already runs them, with their own checklist and rules, and the contract tests cover them. The app lists only shortlets for now; switching the others on is the `LIVE` list in `app/src/lib/templates.ts`. They can still be tried in the demo |
| Receipts, caretaker records and badge | Live, built from contract events and `get_record` |
| Stay agreement (`/stay/<id>/agreement`) | Live. Plain-language terms rebuilt from the contract, signed by guest, caretaker and mediator wallets, checked in the browser. The guest signs before paying |
| CI | Contract format, clippy and tests, then app lint, types and build, on every push |

## On testnet

| Contract | ID |
| --- | --- |
| Watch | [`CAUMNQSGVYPZLTX4WULBWWF33PFUJCB7TYHL5EEUJQ4SEDJTVSPSWABY`](https://stellar.expert/explorer/testnet/contract/CAUMNQSGVYPZLTX4WULBWWF33PFUJCB7TYHL5EEUJQ4SEDJTVSPSWABY) |
| Mediator list | [`CCJHK6LNDMQ6BAWP2BGHQ6WLKT3IXVWKTXDLPT7RXYNX3JS5H3KFRDGS`](https://stellar.expert/explorer/testnet/contract/CCJHK6LNDMQ6BAWP2BGHQ6WLKT3IXVWKTXDLPT7RXYNX3JS5H3KFRDGS) |
| Play Dollar (tUSD) | [`CAM5TJPZDRKEM3BDTDQWOSRM6XIPBX7YXXHZUDNNN4QFYSMHL5P26AXX`](https://stellar.expert/explorer/testnet/contract/CAM5TJPZDRKEM3BDTDQWOSRM6XIPBX7YXXHZUDNNN4QFYSMHL5P26AXX) |
| Test USDC (Stellar's test anchor) | [`CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`](https://stellar.expert/explorer/testnet/contract/CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA) |

The first version of the contract (`CBUBQN5…RDNK`, with a test naira token) is still on testnet with its own stays. The app now uses only the contracts above.

### The lamp story, as real transactions

`scripts/lamp-story.sh` replays it with a 60-second inspection window. Run of 21 Dec 2026 (thing 3, stay 3):

| Step | Transaction |
| --- | --- |
| Caretaker lists the shortlet (lamp, TV, keys) | [`80a0a3dd…`](https://stellar.expert/explorer/testnet/tx/80a0a3dd8ac73c58cc3929d4703270d83c41e4e12bf99bf6b9bf08729b5d5692) |
| Caretaker photographs every item and offers it | [`19d67be7…`](https://stellar.expert/explorer/testnet/tx/19d67be7168c7e5b9272f02ddbe674746482deb1a85e84678aa8a364276990b3) |
| Guest checks every item, pays $60 rent and a $100 caution fee | [`74ef54c2…`](https://stellar.expert/explorer/testnet/tx/74ef54c2b838ef6243284f5e0d77053320c1c507eab65e9e7af0bd7c298f51d3) |
| Guest hands back with a photo of every item | [`8fadc898…`](https://stellar.expert/explorer/testnet/tx/8fadc89818c0028a263d4aaa1cc15f42c2090e586f4e06e3f8e0de3d5ec2b306) |
| Caretaker accepts; the caution fee goes back to the guest | [`f4524c0d…`](https://stellar.expert/explorer/testnet/tx/f4524c0d42f491b87eb9575b9fc9a39e27664dbc976b32a1d29d425d95c8904d) |
| 70 seconds later the caretaker claims the lamp | Refused in simulation: `Error(Contract, #9)`, `WatchEnded` |

A refused claim never reaches the ledger, so it has no hash. Run the script to see it yourself.

## Scope: shortlets first

Version 1 is shortlets in Lagos, because that is where the problem started and where the caution fee hurts most. Car hire (with traffic fines dated during the hire claimable for 7 days from a 20% hold), equipment hire and event halls (where the watch passes from planner to vendor) run on the same contract and are tested, and come in version 2. The example car, camera and hall listings stay reachable by link as previews.

## Find a place and book

This is the path for someone arriving in Lagos for the first time.

1. **Find a place** (`/stays`). Search by area or name and filter by kind. Every card shows the caretaker's record from the contract: finished stays, rejected claims, cancelled bookings and guests who refused the place on arrival.
2. **Read the listing** (`/stays/<id>`). Photos of every item, the checklist, the price, and how the money is held. The caretaker's full record is one tap away.
3. **Request it.** Pick dates (nights for a shortlet, days for a car or camera, one date for a hall) and send a message. Dates already offered to another guest are shown and cannot be requested again, and a caretaker cannot offer the same dates twice. The guest signs in by signing a message with their wallet (nothing is paid). The caretaker sees the request in **My trips** and answers with an on-chain offer, choosing a mediator from the vetted list. The example places are run by test caretakers that answer at once, with check-in opening about a minute later so the whole stay can be tried in one sitting.
4. **Book.** The guest pays rent and deposit into the contract. The caretaker still has nothing.
5. **Check in.** The guest photographs every item and accepts, and only then does the rent reach the caretaker. If the place is not as described, the guest refuses it instead: the deposit comes back at once and the mediator decides how much of the rent the caretaker keeps.
6. **Hand back.** The caretaker inspects within the window. After that nothing can be claimed and the deposit goes back.

Caretakers list their own places at `/list` and answer requests in `/trips`. Anyone can still set up a stay with someone they already know at `/start`.

This was run on testnet on 21 Dec 2026 with separate keys for guests, caretakers and mediator:

| Stay | What happened | Money |
| --- | --- | --- |
| 1, Lekki 2-bed | Booked, checked in, handed back, accepted | Guest paid $220. Caretaker had $0 until check-in, then $120 rent. Guest got the $100 deposit back |
| 2, Yaba studio | Booked, refused on arrival, mediator decided | Deposit of $60 back at once. Mediator gave the caretaker $20 of the $70 rent and $50 went back to the guest. The caretaker's record shows one refused arrival |

## Example listings

The ten examples (seven shortlets, plus a car, a camera kit and a hall kept as version 2 previews) live in `app/src/lib/examples.ts`. Each one has its own test caretaker, so each record is separate. Three of those caretakers have finished stays run by test guests on testnet, so you can see both a new caretaker and one with a history. To change an example, edit the file, deploy, and run `curl -X POST https://onwhosewatch.vercel.app/api/examples/sync`. The links stay the same. Real caretakers edit or remove their own listings from **My trips**.

The example photos were made with Recraft V4.1 Flash through Vercel AI Gateway, using `app/api/examples/photos` and the prompts in `app/src/lib/examplePhotos.ts`. They are generated pictures, not photos of real places. The drawn stand-ins they replaced are still in `app/public/examples/`.

| Example | Price | Deposit | Based on |
| --- | --- | --- | --- |
| 2-bed apartment, Lekki Phase 1 | $105 a night | $100 | Typical Lekki Phase 1 2-bed shortlets ask about ₦120,000 to ₦205,000 a night, with caution deposits around ₦100,000 |
| Studio, Yaba | $35 a night | $40 | A self-contained studio for one or two people |
| Toyota Corolla 2019, Ikeja GRA | $75 a day | $200 | Mid-size self-drive hire in Lagos |
| Sony FX3 kit, Surulere | $60 a day | $500 | Camera hire for music videos and weddings |
| Event hall for 200, Opebi | $640 an event | $300 | Opebi halls list from about ₦450,000 (80 seats) to ₦2,000,000 (250 seats) a day |
| Room paid in USDC, Surulere | 3 USDC a night | 5 USDC | Priced under the test payment provider's 9 USDC cap |
| 1-bed with lagoon view, Victoria Island | $110 a night | $150 | Our estimate for a serviced 1-bed on Victoria Island (about ₦155,000) |
| 3-bed family apartment, Ikoyi | $230 a night | $300 | Our estimate for a large Ikoyi 3-bed (about ₦320,000) |
| 1-bed near the airport, Ikeja GRA | $70 a night | $70 | Our estimate for a 1-bed in Ikeja GRA (about ₦100,000) |
| New 2-bed, Sangotedo | $55 a night | $60 | Our estimate for a 2-bed off the Lekki-Epe Expressway (about ₦77,000) |

## Stay agreement

Every stay has a written agreement at `/stay/<id>/agreement`. It sets out the stay's terms in plain words: parties, items and their photo fingerprints, dates, rent, deposit, inspection time, how disputes go to the mediator, refusing on arrival, and cancelling.

- **Built only from the contract.** The text comes from `get_stay`, `get_thing` and `get_photos`, so the server cannot change a term. The page rebuilds the text in your browser and checks that its SHA-256 fingerprint matches.
- **Signed by all three wallets.** The guest, caretaker and mediator each sign a transaction holding the fingerprint and the stay number. It has sequence 0, so it can never be submitted and costs nothing. Anyone can check the signature against the account, and the page does this in the browser.
- **Required before paying.** The guest signs it in place of the old "I accept this mediator" tick box, before booking.
- **Example stays and the demo** come signed by the caretaker and mediator. The guest adds the third signature.
- **Why it matters.** The Arbitration and Mediation Act 2023 lets a mediated settlement be enforced as a contract. The Act asks for an agreement signed by the parties plus evidence it came from mediation. This agreement names the mediator and the parties sign it. The mediator's decision is recorded on-chain.
- **What it does not do yet.** The fingerprint is not stored on-chain; that needs a contract upgrade (v2). The parties are wallets, not verified identities. ID checks for caretakers and accredited mediators are on the v2 list. It is not legal advice.

## Vetted mediators

A mediator decides only when the two sides disagree: a damage claim or a refused arrival. They can award between nothing and the amount in question, and if they do nothing the guest gets it back.

The list lives in its own contract (`contracts/mediators`). Anyone can `apply`; the platform can `approve`, `add` or `remove` people, and can hand the list to someone else with `set_admin`. The Watch contract checks the list when an offer is made and stores whether the mediator was on it (`vetted`), so a guest can see that on the stay page and receipt. See `/mediators`. The two approved names and one applicant there are samples.

## Money

Everything is priced in dollars. On testnet there are two choices:

- **Play dollars** (tUSD). Free to mint from the app, for trying things out.
- **USDC by bank transfer.** The guest presses **Add USDC**: the app adds a USDC trustline to their wallet, signs in to a licensed payment provider with the wallet (SEP-10), and opens the provider's own page (SEP-24). On testnet this is Stellar's test anchor (`testanchor.stellar.org`), which takes pretend money and caps a transfer at 10 USDC, so the USDC sample listing is priced to fit. On mainnet the same calls would go to a provider that takes local bank transfers.

## Deploy it yourself

Needs the Stellar CLI 30 and Rust with the `wasm32v1-none` target.

```
./scripts/deploy-testnet.sh   # builds, funds throwaway accounts, deploys the three contracts, vets the demo mediator
./scripts/lamp-story.sh       # replays the lamp story
```

## Questions a judge will ask

**Who controls the mediator list?** Today one platform key approves mediators, so the list is only as good as that key. The registry contract was built for this to change without a redeploy: `set_admin` can hand the list to a Stellar multisig account, for example one that needs 2 of 3 signers (the founder, a caretakers' association, a guests' representative). Stellar accounts support multisig natively, so no new contract code is needed. Whoever approves, the contract still caps every award at the amount in dispute, the guest accepts the mediator before paying, and a silent mediator means the money goes back to the guest.

**Why are listings and booking requests off-chain?** Everything that moves money or settles a dispute is on-chain: offers, payments, check-in, returns, claims, decisions, refusals and caretaker records. Listings and requests are marketing text and messages that change often and hold no money, so they live in Vercel Blob, where they are cheap to edit. Photos are stored by the app but checked on-chain: each offer, check-in and return records the SHA-256 of every photo, so a swapped photo would not match. If the app disappeared, every stay, payment and record would still be readable on Stellar, and anyone could build another front end on the same contract. Listings could move to IPFS or Arweave later without changing the contract.

**How do you know the caretaker owns the place?** See the table below: money is held until the guest is inside, vetted mediators can check a place in person, and records make a bad caretaker visible.

## What it cannot do

- It cannot prove who broke something. It settles who was responsible at the time.
- Only photo fingerprints go on-chain. A fingerprint shows a photo was not changed later, not that the photo is honest.
- Being on the mediator list means the platform approved someone. It does not make every decision right.

## Try the demo

Open https://onwhosewatch.vercel.app/try. No wallet needed: the page makes and funds throwaway testnet accounts in the background as soon as it opens, then plays every person in turn. The guest gets exactly the rent and deposit in play dollars, the side panel shows only this stay's money held by the contract, and all three test accounts sign the stay agreement when the offer is made. The caretaker gets 90 seconds to inspect instead of 30 minutes so the demo ends quickly. "Use sample photos" fills in labelled stand-in photos if you are on a laptop.

Or press **Be the guest with my wallet** to sign the guest's steps with your own Stellar wallet (Varial/Freighter, xBull, Lobstr, Albedo, Hana and others, through Stellar Wallets Kit). If the wallet is on Mainnet, the app shows how to switch and carries on by itself once it is on Testnet (Stellar wallets do not let a website switch networks for you). The app funds it with test XLM for fees and mints play dollars, so you need nothing beforehand.

What is mocked or simplified, so judges know:
- In the demo, photos stay in your browser. In real stays they are uploaded to Vercel Blob under their SHA-256, and that fingerprint is what goes on-chain.
- Example listings, their caretakers and the sample mediators are labelled on every page. The listings are modelled on real Lagos listings (areas, house rules, and prices converted at about ₦1,400 to the dollar), but no real business is behind them, and their photos are generated pictures.
- Listings and booking requests are stored by the app (Vercel Blob). Offers, payments, check-in, returns, claims, decisions and records are on-chain.

### Run the app locally

```
cd app && npm install && npm run dev
```

The demo needs no environment variables. Listings, requests and photo uploads need `BLOB_READ_WRITE_TOKEN` from a Vercel Blob store, and wallet sign-in needs `AUTH_SECRET`. `SAMPLE_HOST_SECRETS` holds the testnet keys of the sample caretakers, and `SAMPLE_MEDIATOR_SECRET` the sample mediator's, so example stays come with the agreement already signed by caretaker and mediator. `PLATFORM_SECRET` is the mediator list's admin key. Contract IDs are in `app/src/lib/watch.ts`.

## How it fits together

```mermaid
flowchart LR
  G[Guest wallet] -->|book, accept, refuse_arrival, hand_back| W
  C[Caretaker wallet] -->|create, offer, accept_back, claim, cancel| W
  M[Mediator wallet] -->|decide| W
  M -->|apply| L[(Mediator list)]
  P[Platform] -->|approve, add, remove| L
  W -->|is_approved| L
  W[(Watch contract<br/>Soroban, testnet)] -->|holds and pays| T[(Play dollars or USDC)]
  W -->|watch_passed, paid events| R[Receipt page]
  W -->|get_record| H[Caretaker record and badge]
  W -->|get_stay, get_thing, get_photos| AG[Stay agreement<br/>signed by all three wallets]
  A[Next.js app on Vercel] -->|reads and builds transactions| W
  A -->|listings, requests, photos| B[(Vercel Blob)]
  B -. photo fingerprint stored on-chain .-> W
```

- **Contracts**: `watch` holds all the rules (who holds the thing, timers, what can be claimed, where the money goes, each caretaker's record); `mediators` holds the vetted list; `test-dollar` is play money.
- **App** (`app/`): find and book at `/stays`, requests at `/trips`, listing at `/list`, direct stays at `/start`, every stay at `/stay/<id>` with its receipt and signed agreement, caretaker records at `/host/<address>`, the mediator list at `/mediators`, the demo at `/try`, and `/developers` for anyone plugging in.

## Safety: what protects each person, and the limits

**Guest.** Rent and deposit sit in the contract. The rent reaches the caretaker only at check-in, and a guest who finds the place not as described refuses it: the deposit comes back at once and a mediator decides the rent. A caretaker who cancels a paid booking refunds everything and it shows on their record. Late claims, second claim lists and claims on items marked faulty on arrival are refused. Before paying, the stay page shows the caretaker's record, whether the mediator is vetted, the contract the wallet should name and the real site address, and the pay button stays off until the guest signs the stay agreement, which names the mediator.

**Caretaker.** Nothing happens until the guest pays in full. A guest who books and never comes loses the rent (not the deposit) after the arrival window. If the guest never hands back, `open_overdue` starts the inspection clock. The caretaker sees the guest's past stays and claims before answering a request.

**Mediator.** Must be a third wallet. Can award between zero and what is in question. Silence returns the money to the guest.

**Known limits and what reduces them:**

| Risk | What the app does about it | What is still open |
| --- | --- | --- |
| Fake caretaker listing a place they do not own | Rent waits in the contract until the guest is inside, and a refused arrival returns the deposit at once, so a fake listing cannot take the money and run. A vetted mediator can visit and mark the place **Checked in person**, saying what they saw (the owner's letter, a management agreement, the estate office). Records show cancellations and refused arrivals, and new caretakers are flagged. | Legal ownership is not proven. A check is one vetted person's word, tied to their wallet on the public list. Version 2 adds an ID check for caretakers through a KYC provider. |
| Biased mediator | Mediators come from a list the platform approves, the stay records whether they were on it, the guest must accept the mediator before paying, awards are capped and silence refunds the guest. | A vetted mediator can still decide badly. Approval sits with one key for now; see below. |
| Damage worth more than the deposit | The caretaker is prompted to set the deposit to at least the cost of the most expensive item. | The contract cannot recover more than the deposit. |
| Copycat sites and links | The page tells the guest the real address and the contract their wallet should name. Receipts can be checked against the chain. | Users still have to look. |

## Receipts and caretaker records

Every stay has a printable receipt at `/stay/<id>/receipt`: who was responsible and from when, rent and deposit, whether the mediator was vetted, every payment with its transaction, claims, faults and all photos with their fingerprints. It is built from the contract's own `watch_passed` and `paid` events, so anyone can check it. Testnet RPC keeps events for about a week, so older receipts show the stay without the payment lines.

Each caretaker has a public record at `/host/<address>`: returns accepted, inspections left to run out, claims made and upheld, paid bookings cancelled and guests who refused the place on arrival. The contract updates it and nobody can edit it. `/api/badge/<address>` gives an image badge to put on a listing elsewhere.

## Run the tests

```
cargo test
```
