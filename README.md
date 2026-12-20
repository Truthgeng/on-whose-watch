# On Whose Watch

We rented a shortlet in Lagos and paid a ₦150,000 caution fee. Hours after we checked out, the caretaker called about a broken lamp. Our video had missed that corner, so we had to replace the lamp before we got our money back.

**Watch** is a handover layer for anything that is rented out. One person is always responsible for the thing. That responsibility passes from host to guest and back, signed by both sides, on Stellar. A host can only claim for what happened on the guest's watch.

## Status

Work in progress for Stellar Hacks: Full Orbit. Testnet only, not audited.

| Part | State |
| --- | --- |
| Watch contract (`contracts/watch`) | Written, 21 tests passing |
| Test Naira, a play-money token (`contracts/test-naira`) | Written, used by the tests |
| Testnet deployment | Live, see below |
| Shortlet app | Not done yet |
| Car hire, equipment, event hall templates | Rules supported and tested in the contract, no app yet |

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

## Run the tests

```
cargo test
```
