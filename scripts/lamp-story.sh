#!/usr/bin/env bash
# Replays the lamp story on Stellar testnet with real transactions.
# Needs scripts/deploy-testnet.sh to have run first (keys and aliases).
# Uses a 60-second inspection window so it finishes quickly.
set -euo pipefail
N=testnet
G=$(stellar keys address guest); M=$(stellar keys address mediator)
NAIRA=$(stellar contract alias show test-naira --network $N)
run() { # who, step label, args...
  local who=$1 label=$2; shift 2
  local out; out=$(stellar contract invoke --id watch --source "$who" --network $N -- "$@" 2>&1) || { echo "$label FAILED: $(echo "$out" | grep -m1 -i error)"; return 1; }
  echo "$label | $(echo "$out" | grep -o 'tx/[0-9a-f]\{64\}' | head -1 | cut -c4-) | $(echo "$out" | tail -1)"
}
h() { printf '%064x' "$1"; }
photos() { echo "[\"$(h $1)\",\"$(h $(($1+1)))\",\"$(h $(($1+2)))\"]"; }

run guest "Guest gets 150,000 test naira" mint --to "$G" --amount 15000000 2>/dev/null || \
  stellar contract invoke --id test-naira --source guest --network $N -- mint --to "$G" --amount 15000000 >/dev/null
THING=$(run caretaker "1. Caretaker lists the shortlet" create --host caretaker --name '"2-bed, Lekki"' --kind shortlet \
  --items '["Bedside lamp","TV","Keys"]' \
  --rules '{"inspect_secs":60,"decide_secs":172800,"late_secs":0,"late_hold_bps":0,"can_pass":false}')
echo "$THING"; THING=$(echo "$THING" | awk -F'| ' '{print $NF}')
RET=$(( $(date +%s) + 86400 ))
STAY=$(run caretaker "2. Caretaker photographs every item and offers it" offer --thing "$THING" \
  --terms "{\"guest\":\"$G\",\"mediator\":\"$M\",\"token\":\"$NAIRA\",\"deposit\":\"15000000\",\"return_by\":$RET}" \
  --photos "$(photos 1)")
echo "$STAY"; STAY=$(echo "$STAY" | awk -F'| ' '{print $NF}')
run guest "3. Guest checks every item and pays the caution fee" accept --stay "$STAY" --photos "$(photos 10)" --faults '[]'
run guest "4. Guest hands back with a photo of every item" hand_back --stay "$STAY" --photos "$(photos 20)"
run caretaker "5. Caretaker accepts the return" accept_back --stay "$STAY"
echo "   guest balance: $(stellar contract invoke --id test-naira --source guest --network $N -- balance --id "$G" 2>/dev/null)"
sleep 70
run caretaker "6. Later: caretaker claims the lamp" claim --stay "$STAY" \
  --damage "[{\"item\":0,\"amount\":\"500000\",\"evidence\":\"$(h 99)\"}]" || true
echo "   who_at now: $(stellar contract invoke --id watch --source guest --network $N -- who_at --thing "$THING" --at $(( $(date +%s) - 30 )) 2>/dev/null)"
echo "THING=$THING STAY=$STAY"
