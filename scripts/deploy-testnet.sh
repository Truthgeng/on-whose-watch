#!/usr/bin/env bash
# Builds the three contracts and deploys them to Stellar testnet with fresh,
# throwaway accounts. Testnet only. Prints contract IDs at the end.
#   mediators   the vetted mediator list (admin: the platform key)
#   test-dollar play dollars, 2 decimals, anyone can mint up to $10,000 a call
#   watch       the handover contract, told which mediator list to trust
set -euo pipefail
N=testnet
stellar contract build >/dev/null
for who in platform caretaker guest mediator; do
  stellar keys generate "$who" --network $N --fund --overwrite >/dev/null 2>&1 || stellar keys fund "$who" --network $N
done
W=target/wasm32v1-none/release
REG=$(stellar contract deploy --wasm $W/mediators.wasm --source platform --network $N --alias mediators -- --admin platform)
USD=$(stellar contract deploy --wasm $W/test_dollar.wasm --source platform --network $N --alias test-dollar)
WATCH=$(stellar contract deploy --wasm $W/watch.wasm --source platform --network $N --alias watch -- --registry "$REG")
# Put the demo mediator on the vetted list.
stellar contract invoke --id mediators --source platform --network $N -- add --who mediator --name '"Demo mediator"' --note '"Added by deploy-testnet.sh"' >/dev/null
echo "MEDIATORS=$REG"
echo "TEST_DOLLAR=$USD"
echo "WATCH=$WATCH"
for who in platform caretaker guest mediator; do echo "$who=$(stellar keys address $who)"; done
