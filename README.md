# On Whose Watch

We rented a shortlet in Lagos and paid a ₦150,000 caution fee. Hours after we checked out, the caretaker called about a broken lamp. Our video had missed that corner, so we had to replace the lamp before we got our money back.

**Watch** is a handover layer for anything that is rented out. One person is always responsible for the thing. That responsibility passes from host to guest and back, signed by both sides, on Stellar. A host can only claim for what happened on the guest's watch.

## Judge it in three minutes

1. Open https://onwhosewatch.vercel.app/try. Accounts are made in the background while the page loads, so setup is instant.
2. Press **Use sample photos** at each step and play caretaker, guest and mediator in turn.
3. After the return, press **Claim the bedside lamp**. The contract refuses: it was already on the caretaker's watch.

To try it as three real people, start at https://onwhosewatch.vercel.app/start (see "Real stays" below).

## Status

Built for Stellar Hacks: Full Orbit. Testnet only, not audited.

| Part | State |
| --- | --- |
| Watch contract (`contracts/watch`) | Written, 21 tests passing |
| Test Naira, a play-money token (`contracts/test-naira`) | Written, used by the tests |
| Testnet deployment | Live, see below |
| Shortlet app (`app/`) | Live at https://onwhosewatch.vercel.app, full flow tested on testnet |
| Car hire, equipment, event hall | Same contract with their own checklist and rules, all four tested in the app. Shortlet is the most polished |
| Receipts, host records and badge | Live, built from contract events and `get_record` |
| CI | Contract tests and app lint, types and build on every push |
| Real stays (`/start`, `/stay/[id]`) | Caretaker, guest and mediator each use their own wallet on their own device. Tested end to end on testnet (stay #8) |

## On testnet

| Contract | ID |
| --- | --- |
| Watch | [`CBUBQN5FBCUH7ELDTRFH2VAUIKEDZ5YUXDBNDNXDZMSFZ3NL6ZKLRDNK`](https://stellar.expert/explorer/testnet/contract/CBUBQN5FBCUH7ELDTRFH2VAUIKEDZ5YUXDBNDNXDZMSFZ3NL6ZKLRDNK) |
| Test Naira (tNGN) | [`CAKDJ742S3MDZHM7I66GOHRPE7ZFRNMQUNAZEOR6FKONTOVZOHOJDYN4`](https://stellar.expert/explorer/testnet/contract/CAKDJ742S3MDZHM7I66GOHRPE7ZFRNMQUNAZEOR6FKONTOVZOHOJDYN4) |

### The lamp story, as real transactions

`scripts/lamp-story.sh` replays it with a 60-second inspection window. Run of 20 Dec 2026 (thing 2, stay 1):

| Step | Transaction |
| --- | --- |
| Caretaker lists the shortlet (lamp, TV, keys) | [`1266f02c…`](https://stellar.expert/explorer/testnet/tx/1266f02c4291abdbadba81782d360e5ed1d6c353cda6cdb997536dba31fba6a2) |
| Caretaker photographs every item and offers it | [`c20333af…`](https://stellar.expert/explorer/testnet/tx/c20333af5ec20beaa97c453153a09a1ef48995a8e98e5fd9b975f8f6732048b3) |
| Guest checks every item and pays ₦150,000 test naira | [`e343bd98…`](https://stellar.expert/explorer/testnet/tx/e343bd98fef58b594b322aedae819ed6ba7dbdd38e8a9fac81780152db4c535b) |
| Guest hands back with a photo of every item | [`ec207a8d…`](https://stellar.expert/explorer/testnet/tx/ec207a8deeabe418495ffef222d3b6b08bdc8fbed4327566f59aeaeb23bce323) |
| Caretaker accepts; the fee goes back to the guest | [`71aae922…`](https://stellar.expert/explorer/testnet/tx/71aae922f6cc42438715e7a8ddba1af7ad7855911a006cd30f0b4988a1084c7b) |
| 70 seconds later the caretaker claims the lamp | Refused in simulation: `Error(Contract, #9)`, `WatchEnded` |

A refused claim never reaches the ledger, so it has no hash. Run the script to see it yourself.

## Deploy it yourself

Needs the Stellar CLI 30 and Rust with the `wasm32v1-none` target.

```
./scripts/deploy-testnet.sh   # builds, funds three throwaway accounts, deploys
./scripts/lamp-story.sh       # replays the lamp story
```

## What it cannot do

- It cannot prove who broke something. It settles who was responsible at the time.
- Only photo fingerprints go on-chain. A fingerprint shows a photo was not changed later, not that the photo is honest.
- The mediator is a person both sides accept before the stay. A bad choice gives a bad decision.

## Try it

Open https://onwhosewatch.vercel.app/try. No wallet needed: the page makes and funds throwaway testnet accounts in the background as soon as it opens, then plays every person in turn. The caretaker gets 90 seconds to inspect instead of 30 minutes so the demo ends quickly. "Use sample photos" fills in labelled stand-in photos if you are on a laptop.

Or press **Be the guest with my wallet** to sign the guest's steps with your own Stellar wallet (Varial/Freighter, xBull, Lobstr, Albedo, Hana and others, through Stellar Wallets Kit). If the wallet is on Mainnet, the app shows how to switch and carries on by itself once it is on Testnet (Stellar wallets do not let a website switch networks for you). The app funds it with free test XLM for fees and mints test naira for the deposit, so you need nothing beforehand.

What is mocked or simplified, so judges know:
- In the demo, photos stay in your browser. In real stays they are uploaded to Vercel Blob under their SHA-256, and that fingerprint is what goes on-chain.
- Money is Test Naira, a play token anyone can mint.
- In the default mode one browser plays caretaker, guest and mediator. With a wallet connected, only the guest is you; the caretaker and mediator are still demo keys.

### Run the app locally

```
cd app && npm install && npm run dev
```

The demo needs no environment variables. Real stays need `BLOB_READ_WRITE_TOKEN` from a Vercel Blob store for photo uploads. Contract IDs are in `app/src/lib/watch.ts`.

## How it fits together

```mermaid
flowchart LR
  C[Caretaker wallet] -->|create, offer, accept_back, claim| W
  G[Guest wallet] -->|accept, hand_back, agree_claim| W
  M[Mediator wallet] -->|decide| W
  W[(Watch contract<br/>Soroban, testnet)] -->|holds and pays| N[(Test Naira token)]
  W -->|watch_passed, paid events| R[Receipt page]
  W -->|get_record| H[Host record and badge]
  A[Next.js app on Vercel] -->|reads and builds transactions| W
  A -->|JPEG stored under its SHA-256| B[(Vercel Blob)]
  B -. same fingerprint stored on-chain .-> W
```

- **Contract** (`contracts/watch`): all the rules. Who holds the thing, the timers, what can be claimed, where the money goes, and each host's record.
- **App** (`app/`): the demo at `/try`, real stays at `/start` and `/stay/<id>`, receipts at `/stay/<id>/receipt`, host records at `/host/<address>`, a badge at `/api/badge/<address>`, and `/developers` for anyone plugging in.
- **CI** (`.github/workflows/ci.yml`): contract format, clippy and tests, then the app's lint, types and build, on every push.

## Safety: what protects each person, and the limits

**Guest.** The deposit is held by the contract, never by the caretaker. Late claims, second claim lists and claims on items marked faulty on arrival are refused. Before paying, the stay page shows a "check before you pay" box: the caretaker's record (with a warning if the wallet has no finished stays), the mediator's history, the contract the wallet should name, the real site address, and a reminder to pay rent only after checking in. The pay button stays off until the guest ticks that they accept the mediator.

**Caretaker.** The guest gets nothing until the full deposit is paid. If the guest never hands back, `open_overdue` starts the inspection clock after the return time. The caretaker sees the guest's past stays and claims when entering their address.

**Mediator.** Accepted by both sides before the stay and must be a third wallet. Can award between zero and what is held. Silence returns the money to the guest.

**Known limits and what reduces them:**

| Risk | What the app does about it | What is still open |
| --- | --- | --- |
| Fake caretaker listing a place they do not own | The deposit sits in the contract, so a fake host cannot take it. New wallets are flagged. Public records make repeat offenders visible. | Ownership is not checked. A booking platform would add ID or ownership checks on top. Rent paid outside the app is not protected. |
| Biased mediator | Both sides must accept them before paying; the guest ticks to confirm. Awards are capped at the claim. Mediator history is shown. | A biased mediator can still award up to the claim. A list of vetted mediators would help. |
| Damage worth more than the deposit | The caretaker is prompted to set the deposit to at least the cost of the most expensive item. | The contract cannot recover more than the deposit. |
| Copycat sites and links | The box tells the guest the real address and the contract their wallet should name. Receipts can be checked against the chain. | Users still have to look. |

## Paying in naira

For real stays the caretaker can choose a USDC deposit. The guest presses **Pay in naira**: the app adds a USDC trustline to their wallet, signs in to the payment provider with the wallet (SEP-10), and opens the provider's own payment page (SEP-24). When the provider reports the payment complete, USDC is in the guest's wallet and they pay the deposit from it. On testnet the provider is Stellar's test anchor (`testanchor.stellar.org`, test USDC `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`), which takes pretend money and caps a deposit at 10 USDC. On mainnet the same calls would go to a provider that takes naira by bank transfer.

## Receipts and host records

Every stay has a printable receipt at `/stay/<id>/receipt`: who was responsible and from when, every payment with its transaction, claims, faults and all photos with their fingerprints. It is built from the contract's own `watch_passed` and `paid` events, so anyone can check it. Testnet RPC keeps events for about a week, so older receipts show the stay without the payment lines.

Each caretaker has a public record at `/host/<address>`: returns accepted, inspections left to run out, claims made, and claims agreed or upheld. The contract updates it and nobody can edit it. `/api/badge/<address>` gives an image badge to put on a listing.

## Real stays: three people, three wallets

`/start` is for real use. The caretaker connects a wallet, photographs each item, pastes the guest's and the mediator's wallet addresses, and lists the stay. That gives a link like `/stay/8` to send on WhatsApp.

Each person opens the link and connects their own wallet. The page reads the stay from the contract, works out who they are from their address, and shows only their buttons. The guest pays and hands back, the caretaker accepts or claims, and the mediator decides only if there is a claim. The page refreshes by itself, so everyone sees the same status and countdown.

Photos are uploaded to Vercel Blob under their own SHA-256 (`photos/<hash>.jpg`). That same hash is what goes on-chain, so anyone can check a photo was not swapped. Stay #8 on testnet was run this way with three separate accounts, through a claim and a mediator decision.

## Run the tests

```
cargo test
```
