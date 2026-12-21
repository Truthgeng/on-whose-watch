"use client";
import { use, useCallback, useEffect, useState } from "react";
import { Keypair, Networks, Transaction } from "@stellar/stellar-sdk";
import { Buffer } from "buffer";
import { WATCH_ID, EXPLORER, read } from "@/lib/watch";
import { hexOf } from "@/lib/photos";
import { useWallet } from "@/lib/useWallet";
import { getAgreement, signAgreement } from "@/lib/market";
import { agreementText, fingerprint, type Agreement, type AgreementInput, type Party } from "@/lib/agreement";

const PARTIES: { party: Party; label: string; why: string }[] = [
  { party: "guest", label: "Guest", why: "Agrees to the terms and to the mediator deciding any dispute." },
  { party: "caretaker", label: "Caretaker", why: "Agrees to the terms and to the mediator deciding any dispute." },
  { party: "mediator", label: "Mediator", why: "Accepts the duty to decide fairly and declares no interest in either side." },
];
const when = (ms: number) => new Date(ms).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });

/** True if this signed request really carries the agreement's fingerprint and the account's signature. */
function checks(xdr: string, a: Agreement, address: string) {
  try {
    const tx = new Transaction(xdr, Networks.TESTNET);
    const op = tx.operations[0];
    if (tx.source !== address || op?.type !== "manageData" || !op.value || Buffer.from(op.value).toString() !== a.hash) return false;
    const kp = Keypair.fromPublicKey(address);
    return tx.signatures.some((s) => { try { return kp.verify(tx.hash(), Buffer.from(s.toXDR()).subarray(-64)); } catch { return false; } });
  } catch { return false; }
}

export default function AgreementPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const w = useWallet();
  const [a, setA] = useState<Agreement | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [rebuilt, setRebuilt] = useState<"same" | "different" | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setA(await getAgreement(id)); } catch (e) { setErr((e as Error).message); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  // Rebuild the text in this browser straight from the contract, so nobody has to trust our server.
  useEffect(() => {
    if (!a) return;
    (async () => {
      try {
        const stay = BigInt(id);
        const s = await read<{ thing: bigint; terms: AgreementInput["terms"] }>(WATCH_ID, "get_stay", { stay });
        const t = await read<AgreementInput["thing"] & { host: string }>(WATCH_ID, "get_thing", { thing: s.thing });
        const photos = await read<unknown[]>(WATCH_ID, "get_photos", { stay, phase: 0 }).catch(() => []);
        const text = agreementText({ stayId: id, contract: WATCH_ID, host: t.host, thing: t, terms: s.terms, photos: photos.map(hexOf) });
        setRebuilt((await fingerprint(text)) === a.hash ? "same" : "different");
      } catch { setRebuilt(null); }
    })();
  }, [a, id]);

  async function sign() {
    if (!w.address) return;
    setBusy(true); setNote(null);
    try { setA(await signAgreement(w.address, id)); setNote("Signed. Your signature is stored with the agreement and anyone can check it."); }
    catch (e) { setNote((e as Error).message); }
    finally { setBusy(false); }
  }

  if (err) return <main className="wrap trymain"><h1>No agreement for stay #{id}</h1><p className="lede">{err}</p></main>;
  if (!a) return <main className="wrap trymain"><h1>Loading the agreement…</h1></main>;

  const signed = (p: Party) => a.signatures.find((s) => s.party === p);
  const count = PARTIES.filter((p) => signed(p.party)).length;
  const mine = w.address ? PARTIES.find((p) => a.parties[p.party] === w.address) : undefined;

  return (
    <main className="wrap receipt">
      <div className="rhead">
        <div>
          <div className="rbrand">On Whose Watch</div>
          <h1>Stay agreement</h1>
          <p className="dim">Stay #{id}. Signed by {count} of 3. {count === 3 ? "Complete." : "Waiting for " + PARTIES.filter((p) => !signed(p.party)).map((p) => p.label.toLowerCase()).join(" and ") + "."}</p>
        </div>
        <div className="row noprint">
          <button className="btn" onClick={() => window.print()}>Save as PDF or print</button>
          <a className="btn ghost" href={`/stay/${id}`}>Back to the stay</a>
        </div>
      </div>

      <section className="rsec noprint">
        <h2>Sign</h2>
        {!w.address && <><p className="dim">Connect the wallet you use for this stay to sign.</p><button className="btn" onClick={w.open} disabled={w.connecting}>{w.connecting ? "Connecting…" : "Connect wallet"}</button></>}
        {w.address && !mine && <p className="dim">The connected wallet is not the guest, caretaker or mediator of this stay, so it can read this agreement but not sign it.</p>}
        {w.address && mine && (signed(mine.party)
          ? <p>You signed as the {mine.label.toLowerCase()} on {when(signed(mine.party)!.at)}.</p>
          : <><p>You are the {mine.label.toLowerCase()}. {mine.why} Your wallet signs the fingerprint below. Nothing is sent to the network and nothing is paid.</p>
            <button className="btn" onClick={sign} disabled={busy}>{busy ? "Waiting for your wallet…" : `Sign as ${mine.label.toLowerCase()}`}</button></>)}
        {note && <p className="note">{note}</p>}
      </section>

      <section className="rsec">
        <h2>Signatures</h2>
        <table className="rtable"><thead><tr><th>Party</th><th>Account</th><th>Signed</th></tr></thead><tbody>
          {PARTIES.map((p) => {
            const s = signed(p.party);
            const ok = s && checks(s.xdr, a, a.parties[p.party]);
            return <tr key={p.party}><td>{p.label}</td><td className="mono">{a.parties[p.party]}</td>
              <td>{s ? <>{when(s.at)}{ok ? ", signature checks out" : ", signature does not check out"}</> : <span className="dim">Not yet</span>}</td></tr>;
          })}
        </tbody></table>
        <p className="faint" style={{ fontSize: 13 }}>Each signature is checked in this browser against the account, not taken from our server.</p>
      </section>

      <section className="rsec agreement">
        {a.text.split("\n").map((line, i) =>
          i === 0 ? null
            : /^\d+\. /.test(line) ? <h3 key={i}>{line}</h3>
            : line.startsWith("  ") ? <p key={i} className="aitem">{line.trim()}</p>
            : line ? <p key={i} className={i < 3 ? "dim" : undefined}>{line}</p> : null)}
      </section>

      <section className="rsec rverify">
        <h2>Check this agreement</h2>
        <p>Fingerprint (SHA-256 of the text): <span className="mono">{a.hash}</span></p>
        <p>{rebuilt === "same" ? "Your browser rebuilt this text from the contract and got the same fingerprint, so the terms above are the ones on-chain."
          : rebuilt === "different" ? "Your browser rebuilt this text from the contract and got a different fingerprint. Do not rely on this copy."
          : "Rebuilding the text from the contract…"}</p>
        <p>Every term comes from the Watch contract on Stellar testnet: <a href={`${EXPLORER}/contract/${WATCH_ID}`} target="_blank" rel="noreferrer" className="mono">{WATCH_ID}</a>, stay {id}. A signature is the party&apos;s wallet signing a transaction that holds this fingerprint and the stay number. The transaction can never be submitted, so signing costs nothing.</p>
        <p className="faint">This agreement is written to be read as a contract between the parties. It is not legal advice.</p>
      </section>
    </main>
  );
}
