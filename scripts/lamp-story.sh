#!/usr/bin/env bash
# Replays the lamp story on Stellar testnet with real transactions.
# Needs scripts/deploy-testnet.sh to have run first (keys and aliases), or set
# CARETAKER, GUEST and MEDIATOR to other key names you hold.
# Uses a 60-second inspection window so it finishes quickly.
# Amounts are play dollars in cents: $100 deposit, $60 rent.
set -euo pipefail
N=testnet
C=${CARETAKER:-caretaker}; GK=${GUEST:-guest}; MK=${MEDIATOR:-mediator}
G=$(stellar keys address "$GK"); M=$(stellar keys address "$MK")
USD=$(stellar contract alias show test-dollar --network $N)
run() { # who, step label, args...
  local who=$1 label=$2; shift 2
  local out; out=$(stellar contract invoke --id watch --source "$who" --network $N -- "$@" 2>&1) || { echo "$label FAILED: $(echo "$out" | grep -m1 -i error)"; return 1; }
  echo "$label | $(echo "$out" | grep -o 'tx/[0-9a-f]\{64\}' | head -1 | cut -c4-) | $(echo "$out" | tail -1)"
}
bal() { stellar contract invoke --id test-dollar --source "$GK" --network $N -- balance --id "$1" 2>/dev/null; }
h() { printf '%064x' "$1"; }
photos() { echo "[\"$(h $1)\",\"$(h $(($1+1)))\",\"$(h $(($1+2)))\"]"; }

echo "0. Guest gets 160 play dollars"
stellar contract invoke --id test-dollar --source "$GK" --network $N -- mint --to "$G" --amount 16000 >/dev/null
THING=$(run "$C" "1. Caretaker lists the shortlet" create --host "$C" --name '"2-bed, Lekki"' --kind shortlet \
  --items '["Bedside lamp","TV","Keys"]' \
  --rules '{"inspect_secs":60,"decide_secs":172800,"late_secs":0,"late_hold_bps":0,"can_pass":false}')
echo "$THING"; THING=${THING##* }
RET=$(( $(date +%s) + 86400 ))
STAY=$(run "$C" "2. Caretaker photographs every item and offers it" offer --thing "$THING" \
  --terms "{\"guest\":\"$G\",\"mediator\":\"$M\",\"token\":\"$USD\",\"deposit\":\"10000\",\"rent\":\"6000\",\"check_in\":0,\"return_by\":$RET}" \
  --photos "$(photos 1)")
echo "$STAY"; STAY=${STAY##* }
run "$GK" "3. Guest checks every item, pays \$60 rent and a \$100 caution fee" accept --stay "$STAY" --photos "$(photos 10)" --faults '[]'
run "$GK" "4. Guest hands back with a photo of every item" hand_back --stay "$STAY" --photos "$(photos 20)"
run "$C" "5. Caretaker accepts the return" accept_back --stay "$STAY"
echo "   guest balance: $(bal "$G") cents"
sleep 70
run "$C" "6. Later: caretaker claims the lamp" claim --stay "$STAY" \
  --damage "[{\"item\":0,\"amount\":\"5000\",\"evidence\":\"$(h 99)\"}]" || true
echo "   who_at now: $(stellar contract invoke --id watch --source "$GK" --network $N -- who_at --thing "$THING" --at $(( $(date +%s) - 30 )) 2>/dev/null)"
echo "THING=$THING STAY=$STAY"
