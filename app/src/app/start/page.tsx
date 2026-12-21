"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { StrKey } from "@stellar/stellar-sdk";
import { Buffer } from "buffer";
import { TEMPLATES, LIVE, NEXT_NOTE, type Kind } from "@/lib/templates";
import { WATCH_ID, call, fund, ledgerTime } from "@/lib/watch";
import { tokenOf, USDC_ID, DOLLAR_TOKEN } from "@/lib/token";
import MediatorPicker from "@/components/MediatorPicker";
import { guestHistory } from "@/lib/host";
import { walletSigner } from "@/lib/wallet";
import { useWallet } from "@/lib/useWallet";
import { fromFile, sample, type Photo } from "@/lib/photos";
import WalletPanel from "@/components/WalletPanel";

/** Real-world timings in seconds, used when "quick test" is off. */
const REAL: Record<Kind, { inspect: number; decide: number; late: number }> = {
  shortlet: { inspect: 1800, decide: 86400, late: 0 },
  car: { inspect: 900, decide: 86400, late: 7 * 86400 },
  equipment: { inspect: 3600, decide: 86400, late: 0 },
  hall: { inspect: 7200, decide: 86400, late: 0 },
};

export default function Start() {
  const router = useRouter();
  const w = useWallet();
  const [kind, setKind] = useState<Kind>("shortlet");
  const t = TEMPLATES[kind];
  const [name, setName] = useState(t.thing);
  const [deposit, setDeposit] = useState(t.deposit);
  const [photos, setPhotos] = useState<(Photo | null)[]>(Array(t.items.length).fill(null));
  const [up, setUp] = useState<number | null>(null);
  const [guest, setGuest] = useState("");
  const [mediator, setMediator] = useState("");
  const [quick, setQuick] = useState(true);
  const [usdc, setUsdc] = useState(false);
  const tok = tokenOf(usdc ? USDC_ID : DOLLAR_TOKEN);
  const fmt = tok.fmt;
  const maxDeposit = usdc ? 9 : 10_000;
  const [rent, setRent] = useState(t.rent);
  const [ahead, setAhead] = useState(true);
  const [checkIn, setCheckIn] = useState("");
  const [gh, setGh] = useState<{ stays: number; withClaims: number } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => { setName(t.thing); setPhotos(Array(t.items.length).fill(null)); }, [kind, t]);
  useEffect(() => { setDeposit(usdc ? 5 : t.deposit); setRent(usdc ? 3 : t.rent); }, [usdc, kind, t]);
  // Default check-in: two minutes from now with quick timers, tomorrow at 2pm otherwise.
  useEffect(() => {
    const d = new Date(); if (quick) d.setMinutes(d.getMinutes() + 2); else { d.setDate(d.getDate() + 1); d.setHours(14, 0, 0, 0); }
    const pad = (n: number) => String(n).padStart(2, "0");
    setCheckIn(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`);
  }, [quick]);
  useEffect(() => {
    setGh(null);
    if (StrKey.isValidEd25519PublicKey(guest.trim())) guestHistory(guest.trim()).then(setGh).catch(() => {});
  }, [guest]);
  // Free test XLM for fees, as soon as a wallet is connected.
  useEffect(() => { if (w.address) fund(w.address).catch(() => {}); }, [w.address]);

  const pick = (i: number) => async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    setUp(i); setErr(null);
    try { const p = await fromFile(f); setPhotos((a) => a.map((x, j) => (j === i ? p : x))); }
    catch (er) { setErr((er as Error).message); } finally { setUp(null); }
  };
  const samples = async () => {
    setUp(-1); setErr(null);
    try { setPhotos(await Promise.all(t.items.map((it) => sample(it, "Before arrival")))); }
    catch (er) { setErr((er as Error).message); } finally { setUp(null); }
  };

  const me = w.address;
  const valid = (a: string) => StrKey.isValidEd25519PublicKey(a.trim());
  const problem =
    !me ? "Connect your wallet first."
    : photos.some((p) => !p) ? "Add a photo of every item."
    : !valid(guest) ? "Paste the guest's Stellar address (starts with G)."
    : !valid(mediator) ? "Choose a mediator."
    : new Set([me, guest.trim(), mediator.trim()]).size < 3 ? "Caretaker, guest and mediator must be three different wallets."
    : deposit <= 0 || rent < 0 || deposit + rent > maxDeposit ? `Rent plus deposit must be more than 0 and at most ${fmt(maxDeposit)} on testnet.`
    : null;

  const go = async () => {
    if (problem || !me) return;
    setErr(null);
    try {
      const sg = walletSigner(me);
      const r = quick ? t.rules : { ...t.rules, inspect_secs: REAL[kind].inspect, decide_secs: REAL[kind].decide, late_secs: REAL[kind].late };
      setBusy("Listing (approve 1 of 2 in your wallet)");
      const created = await call<bigint>(WATCH_ID, sg, "create", {
        host: me, name, kind, items: t.items,
        rules: { ...r, inspect_secs: BigInt(r.inspect_secs), decide_secs: BigInt(r.decide_secs), late_secs: BigInt(r.late_secs) },
      });
      setBusy("Sending the offer (approve 2 of 2)");
      const lt = await ledgerTime();
      const ci = ahead ? Math.max(lt + 30, Math.floor(new Date(checkIn).getTime() / 1000)) : 0;
      const o = await call<bigint>(WATCH_ID, sg, "offer", {
        thing: created.value,
        terms: { guest: guest.trim(), mediator: mediator.trim(), token: tok.id, deposit: tok.to(deposit), rent: tok.to(rent), check_in: BigInt(ci), return_by: BigInt((ci || lt) + (quick ? 3600 : 14 * 86400)) },
        photos: photos.map((p) => Buffer.from(p!.hash, "hex")),
      });
      router.push(`/stay/${o.value}?new=1`);
    } catch (e) {
      setErr((e as Error).message);
    } finally { setBusy(null); }
  };

  return (
    <main className="wrap trymain">
      <h1>Offer a stay to someone you know</h1>
      <p className="lede">For a guest who already found you. You are the caretaker: photograph the place, set the rent and deposit, and send one link to the guest. Strangers can find your place instead if you <a href="/list">list it</a>. Testnet only, with test money.</p>

      <div className="trygrid" style={{ gridTemplateColumns: "minmax(0,1fr) 340px" }}>
        <div>
          <div className={`card stepcard ${me ? "done" : "now"}`}>
            <div className="stephead"><h3>1. Connect your wallet</h3><span className="who"><span className="av caretaker">C</span>Caretaker</span></div>
            <p className="dim" style={{ marginBottom: 14 }}>This wallet becomes the caretaker. It gets free test XLM for fees.</p>
            <WalletPanel w={w} />
          </div>

          <div className={`card stepcard ${me && !photos.some((p) => !p) ? "done" : me ? "now" : ""}`}>
            <div className="stephead"><h3>2. Photograph every item</h3><span className="who"><span className="av caretaker">C</span>Caretaker</span></div>
            {LIVE.length > 1 ? <div className="tabs" style={{ marginTop: 0 }}>
              {LIVE.map((k) => TEMPLATES[k]).map((x) => <button key={x.kind} className={`tab ${kind === x.kind ? "on" : ""}`} onClick={() => setKind(x.kind)} disabled={!!busy}>{x.label}</button>)}
            </div> : <p className="faint" style={{ fontSize: 13, margin: 0 }}>Shortlets only for now. {NEXT_NOTE}</p>}
            <div className="fields" style={{ marginTop: 14 }}>
              <input value={name} onChange={(e) => setName(e.target.value)} aria-label="Name of the place or item" style={{ flex: "1 1 240px", font: "600 15px var(--body)", background: "var(--paper)", border: 0, boxShadow: "inset 0 0 0 2px var(--line)", borderRadius: 12, padding: "11px 13px" }} />
              
            </div>
            <div className="items">
              {t.items.map((it, i) => (
                <div className="item" key={it}>
                  <div className="ph">{photos[i] ? <img src={photos[i]!.url} alt={it} /> : <span>{up === i || up === -1 ? "Uploading…" : "No photo"}</span>}</div>
                  <div className="meta"><b>{it}</b>
                    {photos[i] && <span className="hash">{photos[i]!.hash}</span>}
                    <label className="up">{photos[i] ? "Retake" : "Add photo"}<input type="file" accept="image/*" capture="environment" hidden onChange={pick(i)} /></label>
                  </div>
                </div>
              ))}
            </div>
            <button className="btn ghost small" onClick={samples} disabled={up !== null}>Use sample photos</button>
            <p className="faint" style={{ fontSize: 13, marginTop: 10 }}>Photos are stored under their own fingerprint, and that fingerprint goes on-chain, so nobody can swap a photo later.</p>
          </div>

          <div className={`card stepcard ${problem ? (me ? "now" : "") : "now"}`}>
            <div className="stephead"><h3>3. Money, guest and mediator</h3><span className="who"><span className="av caretaker">C</span>Caretaker</span></div>
            <p className="dim">Set the deposit to at least what your most expensive item would cost to fix, because a claim can never be more than the deposit.</p>
            <div className="tabs" style={{ marginTop: 14 }}>
              <button className={`tab ${!usdc ? "on" : ""}`} onClick={() => setUsdc(false)} disabled={!!busy}>Play dollars</button>
              <button className={`tab ${usdc ? "on" : ""}`} onClick={() => setUsdc(true)} disabled={!!busy}>USDC, guest pays by bank transfer</button>
            </div>
            <p className="faint" style={{ fontSize: 13, marginTop: 8 }}>{usdc ? "The guest pays a payment provider by bank transfer and receives USDC. On testnet the provider is Stellar's test anchor, which sends at most 9 USDC each time, so keep rent plus deposit at 9 or less." : "Play money anyone can mint, so testing needs nothing else."}</p>
            <div className="fields" style={{ marginTop: 12 }}>
              <label className="dim" style={{ display: "flex", alignItems: "center", gap: 8 }}>Rent for the stay<input type="number" value={rent} min={0} step={usdc ? 0.5 : 5} onChange={(e) => setRent(Number(e.target.value))} style={{ width: 110 }} />{usdc ? "USDC" : "$"}</label>
              <label className="dim" style={{ display: "flex", alignItems: "center", gap: 8 }}>Deposit<input type="number" value={deposit} min={1} step={usdc ? 0.5 : 5} onChange={(e) => setDeposit(Number(e.target.value))} style={{ width: 110 }} />{usdc ? "USDC" : "$"}</label>
            </div>
            <label className="flag" style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 12, fontSize: 14 }}>
              <input type="checkbox" checked={ahead} onChange={(e) => setAhead(e.target.checked)} />
              Guest books ahead and pays now. Rent reaches you at check-in.
            </label>
            {ahead && <label className="dim" style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8, fontSize: 14 }}>Check-in from<input type="datetime-local" className="addr" style={{ width: 230 }} value={checkIn} onChange={(e) => setCheckIn(e.target.value)} /></label>}
            <div style={{ display: "grid", gap: 10, marginTop: 14 }}>
              <input placeholder="Guest's wallet address (G…)" value={guest} onChange={(e) => setGuest(e.target.value)} className="addr" />
              {gh && <p className="faint" style={{ fontSize: 13, margin: 0 }}>{gh.stays === 0 ? "This guest's wallet has no past stays." : `This guest has ${gh.stays} past stay(s), ${gh.withClaims} with a damage claim.`}</p>}
              <b style={{ fontSize: 14, marginTop: 6 }}>Mediator</b>
              <MediatorPicker value={mediator} onChange={setMediator} exclude={[me ?? "", guest.trim()]} />
            </div>
            <label className="flag" style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 14, fontSize: 14 }}>
              <input type="checkbox" checked={quick} onChange={(e) => setQuick(e.target.checked)} />
              Quick test timers: {t.rules.inspect_secs} seconds to inspect instead of {t.real.inspect}
            </label>
            {err && <div className="note bad">{err}</div>}
            <div className="row" style={{ marginTop: 16 }}>
              <button className="btn big" disabled={!!problem || !!busy} onClick={go}>{busy && <span className="spin" />}{busy ?? `Send offer: ${fmt(rent)} rent, ${fmt(deposit)} deposit`}</button>
              {problem && <span className="faint" style={{ fontSize: 14 }}>{problem}</span>}
            </div>
          </div>
        </div>

        <aside className="side">
          <div className="card watchnow">
            <span className="faint" style={{ fontSize: 13, fontWeight: 600 }}>How a real stay works</span>
            <ol className="howlist">
              <li><b>You</b> list it and send the link.</li>
              <li><b>The guest</b> opens it, books and pays rent and deposit into the contract.</li>
              <li><b>At check-in</b> they photograph each item, and the rent reaches you.</li>
              <li><b>At checkout</b> the guest photographs every item and hands back.</li>
              <li><b>You</b> accept or claim before the clock runs out.</li>
              <li><b>The mediator</b> decides only if there is a claim.</li>
            </ol>
          </div>
          <p className="faint" style={{ fontSize: 12 }}>Want to see it alone first? <a href="/try">Play every role in one browser</a>.</p>
        </aside>
      </div>
    </main>
  );
}
