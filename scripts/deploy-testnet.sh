#!/usr/bin/env bash
# Builds both contracts and deploys them to Stellar testnet with fresh,
# throwaway accounts. Testnet only. Prints contract IDs at the end.
set -euo pipefail
N=testnet
stellar contract build >/dev/null
for who in caretaker guest mediator; do
  stellar keys generate "$who" --network $N --fund --overwrite >/dev/null 2>&1 || stellar keys fund "$who" --network $N
done
W=target/wasm32v1-none/release
NAIRA=$(stellar contract deploy --wasm $W/test_naira.wasm --source caretaker --network $N --alias test-naira)
WATCH=$(stellar contract deploy --wasm $W/watch.wasm --source caretaker --network $N --alias watch)
echo "TEST_NAIRA=$NAIRA"
echo "WATCH=$WATCH"
for who in caretaker guest mediator; do echo "$who=$(stellar keys address $who)"; done
