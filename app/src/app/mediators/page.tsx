"use client";
import { useCallback, useEffect, useState } from "react";
import { REGISTRY_ID, WatchError, call, read, fund } from "@/lib/watch";
import { walletSigner } from "@/lib/wallet";
import { useWallet } from "@/lib/useWallet";
import { mediators, allStays, type MediatorInfo } from "@/lib/host";
import WalletPanel from "@/components/WalletPanel";

const REG_ERRORS: Record<number, string> = { 1: "Not on the list", 2: "This wallet is already on the list or waiting for approval", 3: "Name is required (up to 60 characters) and the note can be up to 280" };
const short = (s: string) => s.slice(0, 4) + "…" + s.slice(-4);

export default function Mediators() {
  const w = useWallet();
  const me = w.address;
  const [list, setList] = useState<MediatorInfo[] | null>(null);
  const [admin, setAdmin] = useState<string | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    setList(await mediators());
    setAdmin(await read<string>(REGISTRY_ID, "admin"));
    const stays = await allStays();
    const c: Record<string, number> = {};
    stays.forEach((s) => { c[s.mediator] = (c[s.mediator] ?? 0) + 1; });
    setCounts(c);
  }, []);
  useEffect(() => { load().catch(() => setList([])); }, [load]);
  useEffect(() => { if (me) fund(me).catch(() => {}); }, [me]);

  const run = async (label: string, method: string, args: Record<string, unknown>, done: string) => {
    if (!me) return;
    setBusy(label); setMsg(null);
    try { await call(REGISTRY_ID, walletSigner(me), method, args); setMsg({ ok: true, text: done }); await load(); }
    catch (e) { const code = e instanceof WatchError ? e.code : null; setMsg({ ok: false, text: code && REG_ERRORS[code] ? REG_ERRORS[code] : (e as Error).message }); }
    finally { setBusy(null); }
  };
  const isAdmin = !!me && me === admin;
  const mineRow = list?.find((m) => m.who === me);
  const group = (st: number) => (list ?? []).filter((m) => m.status === st);

  const Row = ({ m }: { m: MediatorInfo }) => (
    <div className="trip">
      <div className="lrow"><b>{m.name}</b>{m.status === 1 ? <i className="vet">Vetted</i> : m.status === 0 ? <span className="pill pending">Waiting for approval</span> : <span className="pill declined">Removed</span>}</div>
      <span className="dim" style={{ fontSize: 14 }}>{m.note}</span>
      <span className="faint" style={{ fontSize: 13 }}><span className="mono">{short(m.who)}</span>. {(counts[m.who] ?? 0) === 1 ? "1 stay chose them" : `${counts[m.who] ?? 0} stays chose them`}. {Number(m.status) === 0 ? "Applied" : "On the list since"} {new Date(m.since * 1000).toLocaleDateString()}.</span>
      {isAdmin && (
        <div className="row">
          {m.status !== 1 && <button className="btn small" disabled={!!busy} onClick={() => run("Approving", "approve", { who: m.who }, `${m.name} is now vetted.`)}>Approve</button>}
          {m.status !== 2 && <button className="btn small ghost" disabled={!!busy} onClick={() => run("Removing", "remove", { who: m.who }, `${m.name} was removed.`)}>Remove</button>}
        </div>
      )}
    </div>
  );

  return (
    <main className="wrap trymain">
      <h1>Vetted mediators</h1>
      <p className="lede">A mediator decides only when the caretaker and guest disagree: a damage claim, or a guest refusing the place on arrival. They can never award more than what is in question, and if they do nothing the guest gets it back. Anyone can apply. The platform approves people onto this list, and every offer records on-chain whether its mediator was on it.</p>

      <div className="tripgrid">
        <section>
          <h2 className="h3" style={{ fontSize: 26 }}>On the list</h2>
          {!list && <p className="dim" style={{ marginTop: 10 }}>Reading the list from the contract…</p>}
          {group(1).map((m) => <Row key={m.who} m={m} />)}
          {group(0).length > 0 && <h2 className="h3" style={{ fontSize: 22, marginTop: 26 }}>Waiting for approval</h2>}
          {group(0).map((m) => <Row key={m.who} m={m} />)}
          {isAdmin && group(2).length > 0 && <h2 className="h3" style={{ fontSize: 22, marginTop: 26 }}>Removed</h2>}
          {isAdmin && group(2).map((m) => <Row key={m.who} m={m} />)}
        </section>
        <section>
          <div className="card">
            <h3 className="h3">Apply to be a mediator</h3>
            <p className="dim" style={{ margin: "6px 0 14px" }}>Tell guests and caretakers who you are and why both sides can trust you. You appear as waiting until the platform approves you.</p>
            <WalletPanel w={w} />
            {me && (mineRow && mineRow.status !== 2 ? (
              <p className="note info">This wallet is on the list as {mineRow.status === 1 ? "a vetted mediator" : "waiting for approval"}.</p>
            ) : (
              <div style={{ display: "grid", gap: 10, marginTop: 14 }}>
                <input className="addr" style={{ fontFamily: "var(--body)" }} placeholder="Your name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
                <textarea className="addr" style={{ fontFamily: "var(--body)" }} rows={3} maxLength={280} placeholder="Who you are, in a sentence or two" value={note} onChange={(e) => setNote(e.target.value)} />
                <button className="btn" disabled={!!busy || !name.trim()} onClick={() => run("Applying (approve in your wallet)", "apply", { who: me, name: name.trim(), note: note.trim() }, "Applied. You will show as vetted once approved.")}>{busy ? <><span className="spin" />{busy}</> : "Apply"}</button>
              </div>
            ))}
            {msg && <div className={`note ${msg.ok ? "info" : "bad"}`}>{msg.text}</div>}
          </div>
          <p className="faint" style={{ fontSize: 13, marginTop: 12 }}>List administered by <span className="mono">{admin ? short(admin) : "…"}</span>{isAdmin ? " (you)" : ""}. Registry contract <span className="mono">{short(REGISTRY_ID)}</span>.</p>
        </section>
      </div>
    </main>
  );
}
