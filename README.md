# On Whose Watch

We rented a shortlet in Lagos and paid a ₦150,000 caution fee. Hours after we checked out, the caretaker called about a broken lamp. Our video had missed that corner, so we had to replace the lamp before we got our money back.

**Watch** is a handover layer for anything that is rented out. One person is always responsible for the thing. That responsibility passes from host to guest and back, signed by both sides, on Stellar. A host can only claim for what happened on the guest's watch.

## Status

Work in progress for Stellar Hacks: Full Orbit. Testnet only, not audited.

| Part | State |
| --- | --- |
| Watch contract (`contracts/watch`) | Written, 21 tests passing |
| Test Naira, a play-money token (`contracts/test-naira`) | Written, used by the tests |
| Testnet deployment | Not done yet |
| Shortlet app | Not done yet |
| Car hire, equipment, event hall templates | Rules supported and tested in the contract, no app yet |

## What it cannot do

- It cannot prove who broke something. It settles who was responsible at the time.
- Only photo fingerprints go on-chain. A fingerprint shows a photo was not changed later, not that the photo is honest.
- The mediator is a person both sides accept before the stay. A bad choice gives a bad decision.

## Run the tests

```
cargo test
```
