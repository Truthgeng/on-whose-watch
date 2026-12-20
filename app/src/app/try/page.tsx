"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Keypair } from "@stellar/stellar-sdk";
import { Buffer } from "buffer";
import { TEMPLATES, type Kind } from "@/lib/templates";
import { NAIRA_ID, WATCH_ID, EXPLORER, WatchError, call, fund, ledgerTime, sha256, toKobo, toNaira, type Signer } from "@/lib/watch";
import { connect, disconnect, onTestnet, walletSigner } from "@/lib/wallet";

type Role = "caretaker" | "guest" | "mediator" | "vendor";
type Phase = "before" | "arrival" | "return";
interface Shot { url: string; hash: string }
interface FeedRow { t: number; text: string; hash?: string | null; kind?: "ok" | "err" }
interface Saved {
  keys: Partial<Record<Role, string>>;
  kind: Kind;
  thing?: string;
  stay?: string;
  shots: Record<Phase, (Shot | null)[]>;
  faults: number[];
  feed: FeedRow[];
  returnedAt?: number;
  /** Guest's own wallet address, when they play the guest with a real wallet. */
  wallet?: string;
}
const STEP = ["Offered", "Faults marked", "On the guest's watch", "Inspecting", "Claim open", "Late bills window", "Closed", "Cancelled"];
const STORE = "oww-demo-v1";
const fmt = (n: number) => "₦" + n.toLocaleString("en-NG", { maximumFractionDigits: 0 });
const short = (s: string) => s.slice(0, 4) + "…" + s.slice(-4);

function blank(kind: Kind): Saved {
  const n = TEMPLATES[kind].items.length;
  return { keys: {}, kind, shots: { before: Array(n).fill(null), arrival: Array(n).fill(null), return: Array(n).fill(null) }, faults: [], feed: [] };
}

async function toShot(blob: Blob): Promise<Shot> {
  const img = await createImageBitmap(blob);
  const scale = Math.min(1, 640 / img.width);
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  const url = c.toDataURL("image/jpeg", 0.72);
  const bytes = Buffer.from(url.split(",")[1], "base64");
  return { url, hash: (await sha256(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length) as ArrayBuffer)).toString("hex") };
}

/** A labelled stand-in photo, for judges testing on a laptop. */
async function sampleShot(item: string, phase: Phase, broken: boolean): Promise<Shot> {
  const c = document.createElement("canvas"); c.width = 640; c.height = 480;
  const x = c.getContext("2d")!;
  const g = x.createLinearGradient(0, 0, 640, 480); g.addColorStop(0, "#1d1f24"); g.addColorStop(1, "#2b2620");
  x.fillStyle = g; x.fillRect(0, 0, 640, 480);
  x.fillStyle = broken ? "#ff6b6b" : "#f2b84b"; x.font = "600 36px Inter, sans-serif"; x.fillText(item, 36, 220);
  x.fillStyle = "#9a9891"; x.font = "22px Inter, sans-serif";
  x.fillText(`${phase === "before" ? "Before arrival" : phase === "arrival" ? "On arrival" : "At checkout"}${broken ? ", damaged" : ""}`, 36, 262);
  x.fillText(new Date().toLocaleString(), 36, 296);
  x.fillStyle = "#66645f"; x.font = "18px Inter, sans-serif"; x.fillText("Sample photo", 36, 440);
  const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), "image/jpeg", 0.8));
  return toShot(blob);
}

interface ItemsProps {
  t: (typeof TEMPLATES)[Kind]; s: Saved; phase: Phase; editable: boolean; faults?: boolean;
  pick: (phase: Phase, i: number) => (e: React.ChangeEvent<HTMLInputElement>) => void;
  fill: (phase: Phase) => () => void; toggle: (i: number) => void;
}
function Items({ t, s, phase, editable, faults, pick, fill, toggle }: ItemsProps) {
  return (
    <>
      <div className="items">
        {t.items.map((it, i) => {
          const sh = s.shots[phase][i];
          const fault = s.faults.includes(i);
          return (
            <div key={it} className={`item ${fault && phase !== "before" ? "fault" : ""}`}>
              <div className="ph">{sh ? <img src={sh.url} alt={it} /> : <span className="faint">No photo</span>}</div>
              <div className="meta">
                <b>{it}</b>
                {sh && <span className="hash">{sh.hash}</span>}
                {editable && (
                  <label className="up">{sh ? "Retake" : "Add photo"}
                    <input type="file" accept="image/*" capture="environment" hidden onChange={pick(phase, i)} />
                  </label>
                )}
                {faults && (
                  <label className="dim" style={{ fontSize: 12 }}>
                    <input type="checkbox" checked={fault} onChange={() => toggle(i)} /> Already faulty
                  </label>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {editable && <button className="btn ghost small" onClick={fill(phase)}>Use sample photos</button>}
    </>
  );
}

function Card({ who, title, children, done }: { who: Role; title: string; children: React.ReactNode; done?: boolean }) {
  return (
    <div className="card stepcard" style={done ? { opacity: 0.55 } : undefined}>
      <div className="stephead"><h3>{title}</h3><span className={`who ${who}`}>{who}</span></div>
      {children}
    </div>
  );
}

function Act({ label, onClick, disabled, kind, busy }: { label: string; onClick: () => unknown; disabled?: boolean; kind?: "ghost" | "bad"; busy: string | null }) {
  return (
    <button className={`btn ${kind ?? ""}`} disabled={!!busy || disabled} onClick={() => { onClick(); }}>
      {busy && busy === label ? <span className="spin" /> : null}{label}
    </button>
  );
}

export default function Try() {
  const [s, setS] = useState<Saved>(() => blank("shortlet"));
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [stay, setStay] = useState<Record<string, unknown> | null>(null);
  const [holder, setHolder] = useState<string | null>(null);
  const [bal, setBal] = useState<Record<string, number>>({});
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  const [claimItem, setClaimItem] = useState(0);
  const [claimAmt, setClaimAmt] = useState(40000);
  const [award, setAward] = useState(20000);
  const [verdict, setVerdict] = useState<{ ok: boolean; title: string; body: string } | null>(null);
  const skew = useRef(0);
  const live = useRef({ stay: s.stay, thing: s.thing });
  live.current = { stay: s.stay, thing: s.thing };

  const t = TEMPLATES[s.kind];
  const kp = useCallback((r: Role) => (s.keys[r] ? Keypair.fromSecret(s.keys[r]!) : null), [s.keys]);
  const addr = useMemo(() => {
    const o: Partial<Record<Role, string>> = {};
    for (const r of ["caretaker", "guest", "mediator", "vendor"] as Role[]) o[r] = s.keys[r] ? Keypair.fromSecret(s.keys[r]!).publicKey() : undefined;
    if (s.wallet) o.guest = s.wallet;
    return o;
  }, [s.keys, s.wallet]);
  /** Who signs for the guest: their own wallet if connected, else the key in this browser. */
  const guest = useCallback((): Signer | Keypair => (s.wallet ? walletSigner(s.wallet) : kp("guest")!), [s.wallet, kp]);
  const [walletNote, setWalletNote] = useState<string | null>(null);
  const nameOf = (a?: string | null) => (Object.entries(addr).find(([, v]) => v === a)?.[0] ?? (a ? short(a) : "nobody"));

  useEffect(() => {
    try { const raw = localStorage.getItem(STORE); if (raw) setS(JSON.parse(raw)); } catch {}
    setLoaded(true);
  }, []);
  useEffect(() => { if (loaded) localStorage.setItem(STORE, JSON.stringify(s)); }, [s, loaded]);
  useEffect(() => { const i = setInterval(() => setNow(Math.floor(Date.now() / 1000) + skew.current), 1000); return () => clearInterval(i); }, []);

  const log = (text: string, hash?: string | null, kind?: "ok" | "err") =>
    setS((p) => ({ ...p, feed: [{ t: Date.now(), text, hash, kind }, ...p.feed].slice(0, 40) }));

  const refresh = useCallback(async () => {
    const g = kp("caretaker");
    if (!g) return;
    try {
      const lt = await ledgerTime();
      skew.current = lt - Math.floor(Date.now() / 1000);
      const b: Record<string, number> = {};
      const who = (["guest", "caretaker"] as Role[]).filter((r) => addr[r]);
      const vals = await Promise.all([
        ...who.map((r) => call<bigint>(NAIRA_ID, g, "balance", { id: addr[r] }, false)),
        call<bigint>(NAIRA_ID, g, "balance", { id: WATCH_ID }, false),
      ]);
      who.forEach((r, i) => (b[r] = toNaira(vals[i].value)));
      b.held = toNaira(vals[who.length].value);
      setBal(b);
      const { stay: sid, thing: tid } = live.current;
      const [st, h] = await Promise.allSettled([
        sid ? call<Record<string, unknown>>(WATCH_ID, g, "get_stay", { stay: BigInt(sid) }, false) : Promise.reject("none"),
        tid ? call<string>(WATCH_ID, g, "who_at", { thing: BigInt(tid), at: BigInt(lt - 1) }, false) : Promise.reject("none"),
      ]);
      if (st.status === "fulfilled") setStay(st.value.value); else if (sid) console.warn("get_stay", st.reason);
      if (h.status === "fulfilled") setHolder(h.value.value); else if (tid) console.warn("who_at", h.reason);
    } catch (e) { console.warn(e); }
  }, [kp, addr]);
  useEffect(() => { refresh(); }, [refresh, s.stay, s.thing]);
  useEffect(() => { const i = setInterval(refresh, 8000); return () => clearInterval(i); }, [refresh]);

  async function run<T>(label: string, fn: () => Promise<T>) {
    setBusy(label);
    try { return await fn(); }
    catch (e) { log(e instanceof WatchError ? e.message : String(e), null, "err"); throw e; }
    finally { setBusy(null); for (const ms of [0, 2500, 6000]) setTimeout(refresh, ms); }
  }

  // ------------------------------------------------------------------ actions
  const setup = () => run("Creating test accounts", async () => {
    const wallet = s.wallet;
    const all: Role[] = t.rules.can_pass ? ["caretaker", "guest", "mediator", "vendor"] : ["caretaker", "guest", "mediator"];
    const roles = all
      .filter((r) => !(wallet && r === "guest"));
    const keys: Partial<Record<Role, string>> = {};
    await Promise.all(roles.map(async (r) => { const k = Keypair.random(); await fund(k.publicKey()); keys[r] = k.secret(); }));
    if (wallet) await fund(wallet); // free test XLM for fees; a funded wallet is left as it is
    const to = wallet ?? Keypair.fromSecret(keys.guest!).publicKey();
    // Test Naira needs no approval to mint, so the caretaker's key pays the fee and the guest's wallet never pops up.
    const m = await call(NAIRA_ID, Keypair.fromSecret(keys.caretaker!), "mint", { to, amount: toKobo(t.deposit) });
    const made = `Made ${roles.length} throwaway testnet accounts: ${roles.join(", ")}${wallet ? `. The guest is your wallet ${short(wallet)}` : ""}`;
    setS((p) => ({ ...blank(p.kind), wallet, keys, feed: [{ t: Date.now(), text: `Guest got ${fmt(t.deposit)} in test naira`, hash: m.hash }, { t: Date.now(), text: made }] }));
  });

  const offer = () => run("Listing and offering", async () => {
    const c = kp("caretaker")!;
    const created = await call<bigint>(WATCH_ID, c, "create", {
      host: c.publicKey(), name: t.thing, kind: t.kind, items: t.items,
      rules: { ...t.rules, inspect_secs: BigInt(t.rules.inspect_secs), decide_secs: BigInt(t.rules.decide_secs), late_secs: BigInt(t.rules.late_secs) },
    });
    log(`Caretaker listed "${t.thing}" with ${t.items.length} items`, created.hash, "ok");
    const lt = await ledgerTime();
    const o = await call<bigint>(WATCH_ID, c, "offer", {
      thing: created.value,
      terms: { guest: addr.guest, mediator: addr.mediator, token: NAIRA_ID, deposit: toKobo(t.deposit), return_by: BigInt(lt + 3600) },
      photos: s.shots.before.map((x) => Buffer.from(x!.hash, "hex")),
    });
    log("Caretaker photographed every item and offered it", o.hash, "ok");
    setS((p) => ({ ...p, thing: String(created.value), stay: String(o.value) }));
  });

  const accept = () => run("Accepting", async () => {
    const r = await call(WATCH_ID, guest(), "accept", {
      stay: BigInt(s.stay!), photos: s.shots.arrival.map((x) => Buffer.from(x!.hash, "hex")), faults: s.faults,
    });
    log(s.faults.length ? `Guest paid ${fmt(t.deposit)} and marked ${s.faults.length} item(s) already faulty` : `Guest checked every item and paid ${fmt(t.deposit)}. The watch is theirs.`, r.hash, "ok");
  });
  const agreeFaults = () => run("Agreeing", async () => {
    const r = await call(WATCH_ID, kp("caretaker")!, "agree_faults", { stay: BigInt(s.stay!) });
    log("Caretaker agreed to the faults. The watch is the guest's.", r.hash, "ok");
  });
  const passOn = () => run("Passing to vendor", async () => {
    const a = await call(WATCH_ID, guest(), "pass_on", { stay: BigInt(s.stay!), to: addr.vendor });
    log("Planner invited the vendor to take over", a.hash);
    const b = await call(WATCH_ID, kp("vendor")!, "take_over", { stay: BigInt(s.stay!) });
    log("Vendor signed. The watch is the vendor's now.", b.hash, "ok");
  });
  const handBack = () => run("Handing back", async () => {
    const signer = holder && holder === addr.vendor ? kp("vendor")! : guest();
    const r = await call(WATCH_ID, signer, "hand_back", { stay: BigInt(s.stay!), photos: s.shots.return.map((x) => Buffer.from(x!.hash, "hex")) });
    log(`Handed back with a photo of every item. Inspection clock started (${t.real.inspect} in real life).`, r.hash, "ok");
  });
  const acceptBack = () => run("Accepting the return", async () => {
    const r = await call(WATCH_ID, kp("caretaker")!, "accept_back", { stay: BigInt(s.stay!) });
    log("Caretaker accepted. The watch is back with them, and the deposit went back to the guest.", r.hash, "ok");
    setS((p) => ({ ...p, returnedAt: Math.floor(Date.now() / 1000) }));
  });
  const claim = () => run("Claiming", async () => {
    const ev = await sha256(new TextEncoder().encode(`damage ${claimItem} ${Date.now()}`).buffer as ArrayBuffer);
    const r = await call(WATCH_ID, kp("caretaker")!, "claim", {
      stay: BigInt(s.stay!), damage: [{ item: claimItem, amount: toKobo(claimAmt), evidence: ev }],
    });
    log(`Caretaker claimed ${fmt(claimAmt)} for the ${t.items[claimItem].toLowerCase()}. The rest went back to the guest.`, r.hash, "ok");
  });
  const settle = () => run("Settling", async () => {
    const r = await call(WATCH_ID, kp("caretaker")!, "settle", { stay: BigInt(s.stay!) });
    log("Time ran out, so the money went back to the guest.", r.hash, "ok");
    setS((p) => ({ ...p, returnedAt: p.returnedAt ?? Math.floor(Date.now() / 1000) }));
  });
  const agreeClaim = () => run("Agreeing", async () => {
    const r = await call(WATCH_ID, guest(), "agree_claim", { stay: BigInt(s.stay!) });
    log("Guest agreed. The caretaker was paid from the deposit.", r.hash, "ok");
  });
  const decide = () => run("Deciding", async () => {
    const r = await call(WATCH_ID, kp("mediator")!, "decide", { stay: BigInt(s.stay!), award: toKobo(award) });
    log(`Mediator awarded the caretaker ${fmt(award)}. The rest went back to the guest.`, r.hash, "ok");
  });
  const lateLamp = () => run("Trying the late claim", async () => {
    try {
      const ev = await sha256(new TextEncoder().encode("lamp " + Date.now()).buffer as ArrayBuffer);
      await call(WATCH_ID, kp("caretaker")!, "claim", { stay: BigInt(s.stay!), damage: [{ item: 0, amount: toKobo(Math.min(25000, t.deposit)), evidence: ev }] });
      setVerdict({ ok: true, title: "Accepted", body: "The claim went through." });
    } catch (e) {
      const code = e instanceof WatchError ? e.code : null;
      setVerdict({ ok: false, title: "Refused by the contract", body: code === 9 ? `The ${t.items[0].toLowerCase()} was handed back and the watch passed to the caretaker. A claim after that never reaches the ledger.` : String((e as Error).message) });
      log(`Late claim for the ${t.items[0].toLowerCase()}: refused (error ${code ?? "?"})`, null, "err");
    }
  });
  const fine = (during: boolean) => run("Sending the fine", async () => {
    const st = stay as { started_at: bigint; returned_at: bigint };
    const at = during ? st.started_at + 1n : st.returned_at + 5n;
    try {
      const ev = await sha256(new TextEncoder().encode("fine " + Date.now()).buffer as ArrayBuffer);
      const r = await call(WATCH_ID, kp("caretaker")!, "claim_late", { stay: BigInt(s.stay!), amount: toKobo(10000), happened_at: at, evidence: ev });
      log("Traffic fine dated during the hire: accepted, now open for the guest or mediator", r.hash, "ok");
    } catch (e) {
      log(`Traffic fine dated ${during ? "during" : "after"} the hire: ${(e as Error).message}`, null, "err");
    }
  });

  const useWallet = () => run("Connecting wallet", async () => {
    const address = await connect();
    const net = await onTestnet();
    setWalletNote(net === false ? "Your wallet is not on Testnet. Switch it to Testnet, then reconnect." : null);
    if (net === false) return;
    setS((p) => ({ ...blank(p.kind), wallet: address }));
    setStay(null); setHolder(null); setBal({});
  });
  const dropWallet = async () => { await disconnect(); setS((p) => ({ ...blank(p.kind) })); setStay(null); setHolder(null); setBal({}); setWalletNote(null); };

  const restart = (kind: Kind = s.kind) => { setS({ ...blank(kind), wallet: s.wallet, keys: kind === s.kind || !TEMPLATES[kind].rules.can_pass || s.keys.vendor ? s.keys : {} }); setStay(null); setHolder(null); setVerdict(null); };
  const switchKind = (k: Kind) => { setS((p) => ({ ...blank(k), wallet: p.wallet })); setStay(null); setHolder(null); setVerdict(null); setBal({}); };

  const pick = (phase: Phase, i: number) => async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    const shot = await toShot(f);
    setS((p) => { const a = [...p.shots[phase]]; a[i] = shot; return { ...p, shots: { ...p.shots, [phase]: a } }; });
  };
  const fillSamples = (phase: Phase) => async () => {
    const out = await Promise.all(t.items.map((it, i) => sampleShot(it, phase, phase === "arrival" && s.faults.includes(i))));
    setS((p) => ({ ...p, shots: { ...p.shots, [phase]: out } }));
  };
  const toggle = (i: number) => setS((p) => ({ ...p, faults: p.faults.includes(i) ? p.faults.filter((x) => x !== i) : [...p.faults, i] }));
  const ip = { t, s, pick, fill: fillSamples, toggle };
  const allShot = (phase: Phase) => s.shots[phase].every(Boolean);

  // ------------------------------------------------------------------ derived
  const step = stay ? Number(stay.step) : -1;
  const deadline = stay ? Number(stay.deadline) : 0;
  const left = Math.max(0, deadline - now);
  const ready = !!s.keys.caretaker;

  return (
    <main className="wrap">
      <div style={{ paddingTop: 34 }}>
        <h1 style={{ fontSize: "clamp(32px,5vw,54px)", letterSpacing: "-.035em", margin: "0 0 10px" }}>Try a handover</h1>
        <p className="lede" style={{ margin: 0 }}>Real transactions on Stellar testnet with play money. You act as every person in turn. The caretaker gets {t.rules.inspect_secs} seconds to inspect here instead of {t.real.inspect}, so the demo ends quickly.</p>
        <div className="tabs">
          {Object.values(TEMPLATES).map((x) => (
            <button key={x.kind} className={`tab ${s.kind === x.kind ? "on" : ""}`} disabled={!!busy} onClick={() => switchKind(x.kind)}>{x.label}</button>
          ))}
        </div>
      </div>

      <div className="trygrid">
        <div>
          <Card who="caretaker" title="1. Set up" done={ready}>
            <p className="dim">Makes throwaway testnet accounts in this browser for the caretaker, {s.wallet ? "" : "guest, "}and a mediator they both trust{t.rules.can_pass ? ", plus a vendor" : ""}, and gives the guest {fmt(t.deposit)} in test naira.</p>
            <div className="tabs" style={{ marginTop: 14 }}>
              <button className={`tab ${!s.wallet ? "on" : ""}`} disabled={!!busy || ready} onClick={dropWallet}>Play every role here</button>
              <button className={`tab ${s.wallet ? "on" : ""}`} disabled={!!busy || ready} onClick={useWallet}>Be the guest with my wallet</button>
            </div>
            {s.wallet && (
              <p className="dim" style={{ fontSize: 14, margin: "8px 0 0" }}>
                Guest wallet <span className="mono">{short(s.wallet)}</span>. It gets free test XLM for fees and {fmt(t.deposit)} in test naira, and you approve each guest step in your wallet. Keep it on Testnet.
              </p>
            )}
            {!s.wallet && <p className="faint" style={{ fontSize: 13, margin: "8px 0 0" }}>Works with Varial (Freighter), xBull, Lobstr, Albedo, Hana and other Stellar wallets.</p>}
            {walletNote && <p style={{ color: "var(--bad)", fontSize: 14, margin: "8px 0 0" }}>{walletNote}</p>}
            <div className="row" style={{ marginTop: 14 }}>
              <Act busy={busy} label="Create test accounts" onClick={setup} disabled={ready} />
              {ready && <button className="btn ghost small" onClick={() => { localStorage.removeItem(STORE); setS((p) => ({ ...blank(p.kind), wallet: p.wallet })); setStay(null); setHolder(null); setVerdict(null); setBal({}); }}>Start over</button>}
            </div>
          </Card>

          {ready && (
            <Card who="caretaker" title={`2. Photograph the ${t.label.toLowerCase()} and offer it`} done={!!s.stay}>
              <p className="dim">{t.thing}. One photo per item. Only each photo&apos;s fingerprint goes on-chain.</p>
              <Items {...ip} phase="before" editable={!s.stay} />
              <div className="row" style={{ marginTop: 14 }}>
                <Act busy={busy} label={`List and offer for a ${fmt(t.deposit)} deposit`} onClick={offer} disabled={!!s.stay || !allShot("before")} />
              </div>
            </Card>
          )}

          {s.stay && (step === 0 || step === 1 || step >= 2) && (
            <Card who="guest" title={`3. Arrive and check every item${s.wallet ? " (your wallet signs)" : ""}`} done={step >= 2}>
              <p className="dim">Photograph each item yourself. Tick anything that is already faulty, so it can never be blamed on you.</p>
              <Items {...ip} phase="arrival" editable={step === 0} faults={step === 0} />
              <div className="row" style={{ marginTop: 14 }}>
                {step === 0 && <Act busy={busy} label={`Accept and pay ${fmt(t.deposit)}`} onClick={accept} disabled={!allShot("arrival")} />}
                {step === 1 && <><span className="dim">The caretaker must agree to the faults first.</span><Act busy={busy} label="Caretaker: agree to faults" onClick={agreeFaults} /></>}
              </div>
            </Card>
          )}

          {step >= 2 && step !== 7 && (
            <Card who={holder === addr.vendor ? "vendor" : "guest"} title="4. Check out" done={step >= 3}>
              {t.rules.can_pass && step === 2 && holder === addr.guest && (
                <div className="row" style={{ marginBottom: 12 }}>
                  <span className="dim">The planner can hand the hall to a vendor, who signs for it.</span>
                  <Act busy={busy} label="Pass to vendor" onClick={passOn} kind="ghost" />
                </div>
              )}
              <p className="dim">The app won&apos;t let you finish until every item has a checkout photo. That is the corner our video missed.</p>
              <Items {...ip} phase="return" editable={step === 2} />
              <div className="row" style={{ marginTop: 14 }}>
                {step === 2 && <Act busy={busy} label="Hand back" onClick={handBack} disabled={!allShot("return")} />}
              </div>
            </Card>
          )}

          {step === 3 && (
            <Card who="caretaker" title="5. Caretaker inspects">
              <div className="countdown">{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</div>
              <div className="bar"><i style={{ width: `${(left / t.rules.inspect_secs) * 100}%` }} /></div>
              <p className="dim" style={{ marginTop: 12 }}>{left > 0 ? "Accept, claim damage, or say nothing. Silence counts as accepted." : "Time is up. It is the caretaker's watch again, and they can no longer claim."}</p>
              {left > 0 ? (
                <>
                  <div className="row" style={{ marginTop: 12 }}><Act busy={busy} label="All good, accept it back" onClick={acceptBack} /></div>
                  <div className="row" style={{ marginTop: 12 }}>
                    <select value={claimItem} onChange={(e) => setClaimItem(Number(e.target.value))}>
                      {t.items.map((it, i) => <option key={it} value={i} disabled={s.faults.includes(i)}>{it}</option>)}
                    </select>
                    <input type="number" value={claimAmt} min={1} max={t.deposit} step={1000} onChange={(e) => setClaimAmt(Number(e.target.value))} style={{ width: 130 }} />
                    <Act busy={busy} label="Claim damage" onClick={claim} kind="bad" />
                  </div>
                </>
              ) : <div className="row" style={{ marginTop: 12 }}><Act busy={busy} label="Guest: release my deposit" onClick={settle} /></div>}
            </Card>
          )}

          {step === 4 && (
            <Card who="mediator" title="6. A claim is open">
              <p className="dim">Only {fmt(toNaira(stay!.disputed as bigint))} is held. The guest can agree, or the mediator decides. If nobody acts before the deadline, the guest gets it back.</p>
              <div className="row" style={{ marginTop: 12 }}>
                <Act busy={busy} label="Guest: agree, it was me" onClick={agreeClaim} kind="ghost" />
                <input type="number" value={award} min={0} step={1000} onChange={(e) => setAward(Number(e.target.value))} style={{ width: 130 }} />
                <Act busy={busy} label="Mediator: award this much" onClick={decide} />
                {left === 0 && <Act busy={busy} label="Deadline passed: refund the guest" onClick={settle} kind="ghost" />}
              </div>
            </Card>
          )}

          {(step === 5 || step === 6) && (
            <Card who="caretaker" title="7. Hours later">
              {t.kind === "car" ? (
                <>
                  <p className="dim">A traffic fine can still arrive for a car, but only if it is dated while you had it. {step === 5 ? `${fmt(toNaira(stay!.late_hold as bigint))} is kept back until the late window closes.` : ""}</p>
                  <div className="row" style={{ marginTop: 12 }}>
                    <Act busy={busy} label="Fine dated during the hire" onClick={() => fine(true)} kind="ghost" />
                    <Act busy={busy} label="Fine dated after the return" onClick={() => fine(false)} kind="bad" />
                    {step === 5 && left === 0 && <Act busy={busy} label="Close the late window" onClick={settle} />}
                  </div>
                </>
              ) : (
                <>
                  <p className="dim">The caretaker calls: &ldquo;the {t.items[0].toLowerCase()} is broken&rdquo;. Try to claim for it now.</p>
                  <div className="row" style={{ marginTop: 12 }}><Act busy={busy} label={`Claim the ${t.items[0].toLowerCase()}`} onClick={lateLamp} kind="bad" /></div>
                </>
              )}
              {verdict && (
                <div className={`verdict ${verdict.ok ? "yes" : "no"}`}>
                  <b>{verdict.title}</b><p className="dim" style={{ margin: "6px 0 0" }}>{verdict.body}</p>
                </div>
              )}
              <div className="row" style={{ marginTop: 14 }}><button className="btn ghost small" onClick={() => restart()}>Run another stay</button></div>
            </Card>
          )}
        </div>

        <aside className="side">
          <div className="card watchnow">
            <span className="faint" style={{ fontSize: 13 }}>Whose watch is it now?</span>
            <div className="big" style={{ textTransform: "capitalize" }}>{holder ? nameOf(holder) : "Not started"}</div>
            {stay && <span className="dim" style={{ fontSize: 14 }}>{STEP[step]}</span>}
          </div>
          {ready && (
            <div className="card">
              <div className="kv">
                <span>Guest</span><span className="mono">{bal.guest !== undefined ? fmt(bal.guest) : "…"}</span>
                <span>Held by contract</span><span className="mono">{bal.held !== undefined ? fmt(bal.held) : "…"}</span>
                <span>Caretaker</span><span className="mono">{bal.caretaker !== undefined ? fmt(bal.caretaker) : "…"}</span>
              </div>
              <p className="faint" style={{ fontSize: 12, margin: "10px 0 0" }}>Test naira. The contract holds money for every demo user.</p>
            </div>
          )}
          <div className="card">
            <h3 style={{ fontSize: 15 }}>On the ledger</h3>
            <div className="feed">
              {s.feed.length === 0 && <span className="faint" style={{ fontSize: 13 }}>Every signed step shows up here with its transaction.</span>}
              {s.feed.map((f) => (
                <div key={f.t + f.text}>
                  <span className={f.kind ?? ""}>{f.text}</span>
                  {f.hash && <><br /><a href={`${EXPLORER}/tx/${f.hash}`} target="_blank" rel="noreferrer">{short(f.hash)} ↗</a></>}
                </div>
              ))}
            </div>
          </div>
          <p className="faint" style={{ fontSize: 12 }}>
            Contract <a href={`${EXPLORER}/contract/${WATCH_ID}`} target="_blank" rel="noreferrer" className="mono">{short(WATCH_ID)}</a>. Keys stay in this browser and only hold test money.
          </p>
        </aside>
      </div>
    </main>
  );
}
