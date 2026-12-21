"use client";
import { useEffect, useState } from "react";
import { TEMPLATES, type Kind } from "@/lib/templates";
import { useWallet } from "@/lib/useWallet";
import { fromFile, sample, type Photo } from "@/lib/photos";
import { createListing, updateListing, removeListing, getListing, type Listing } from "@/lib/market";
import { photoUrl } from "@/lib/photos";
import { fund } from "@/lib/watch";
import WalletPanel from "@/components/WalletPanel";

export default function ListYourPlace() {
  const w = useWallet();
  const [kind, setKind] = useState<Kind>("shortlet");
  const t = TEMPLATES[kind];
  const [title, setTitle] = useState("");
  const [area, setArea] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState(t.rent);
  const [deposit, setDeposit] = useState(t.deposit);
  const [currency, setCurrency] = useState<"usd" | "usdc">("usd");
  const [photos, setPhotos] = useState<(Photo | null)[]>(t.items.map(() => null));
  const [up, setUp] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [made, setMade] = useState<Listing | null>(null);

  // ?edit=<id> opens an existing listing for its caretaker to change.
  const [edit, setEdit] = useState<Listing | null>(null);
  const [cover, setCover] = useState<Photo | null>(null);
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("edit");
    if (!id) return;
    getListing(id).then((l) => {
      setEdit(l); setKind(l.kind as Kind); setCurrency(l.currency); setTitle(l.title); setArea(l.area); setDescription(l.description);
      setPrice(l.price); setDeposit(l.deposit); setPhotos(l.photos.map((h) => ({ hash: h, url: photoUrl(h) })));
      if (l.cover) setCover({ hash: l.cover, url: photoUrl(l.cover) });
    }).catch((e) => setErr((e as Error).message));
  }, []);
  useEffect(() => { if (!edit) setPhotos(TEMPLATES[kind].items.map(() => null)); }, [kind, edit]);
  useEffect(() => { if (!edit) { setPrice(currency === "usdc" ? 2 : t.rent); setDeposit(currency === "usdc" ? 5 : t.deposit); } }, [currency, t, edit]);
  useEffect(() => { if (w.address) fund(w.address).catch(() => {}); }, [w.address]);

  const pick = (i: number) => async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return; setUp(i);
    try { const p = await fromFile(f); setPhotos((a) => a.map((x, j) => (j === i ? p : x))); } catch (er) { setErr((er as Error).message); } finally { setUp(null); }
  };
  const pickCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return; setUp(-2);
    try { setCover(await fromFile(f)); } catch (er) { setErr((er as Error).message); } finally { setUp(null); }
  };
  const [removed, setRemoved] = useState(false);
  const remove = async () => {
    if (!edit || !w.address || !window.confirm("Take this listing down? Stays already offered are not affected.")) return;
    setBusy(true); setErr(null);
    try { await removeListing(w.address, edit.id); setRemoved(true); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const samples = async () => { setUp(-1); try { setPhotos(await Promise.all(t.items.map((it) => sample(it, "Listing photo")))); } finally { setUp(null); } };
  const problem = !w.address ? "Connect your wallet first." : edit && w.address !== edit.host ? "Connect the wallet that listed this place." : !title.trim() ? "Give it a title." : !area.trim() ? "Say which area it is in." : photos.some((p) => !p) ? "Add a photo of every item." : !(price > 0 && deposit > 0) ? "Set a price and a deposit." : null;

  const go = async () => {
    if (problem) return;
    setBusy(true); setErr(null);
    const body = { title, area, description, price, deposit, photos: photos.map((p) => p!.hash), cover: cover?.hash };
    try { setMade(edit ? await updateListing(w.address!, edit.id, body) : await createListing(w.address!, { ...body, kind, currency })); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  if (removed) return (
    <main className="wrap trymain">
      <h1>Listing removed</h1>
      <p className="lede">Guests can no longer find it. Stays you already offered carry on as normal.</p>
      <div className="row" style={{ marginTop: 20 }}><a className="btn big" href="/trips">My trips</a></div>
    </main>
  );
  if (made) return (
    <main className="wrap trymain">
      <h1>{edit ? "Your listing is updated" : "Your place is listed"}</h1>
      <p className="lede">Guests can find it now. When someone asks to book, the request shows up in My trips, and you answer with an offer.</p>
      <div className="row" style={{ marginTop: 20 }}><a className="btn big" href={`/stays/${made.id}`}>See your listing</a><a className="btn ghost big" href="/trips">My trips</a></div>
    </main>
  );

  return (
    <main className="wrap trymain">
      <h1>{edit ? "Edit your listing" : "List your place"}</h1>
      <p className="lede">Guests who do not know you can find it, read your record, and book. Rent and deposit are held by the contract; you get the rent at check-in. Testnet only.</p>
      <div className="trygrid">
        <div>
          <div className={`card stepcard ${w.address ? "done" : "now"}`}>
            <div className="stephead"><h3>1. Connect your wallet</h3></div>
            <p className="dim" style={{ marginBottom: 14 }}>This wallet is the caretaker. Your public record builds up on it with every stay.</p>
            <WalletPanel w={w} />
          </div>
          <div className="card stepcard now">
            <div className="stephead"><h3>2. Describe it</h3></div>
            {!edit && <div className="tabs" style={{ marginTop: 0 }}>{Object.values(TEMPLATES).map((x) => <button key={x.kind} className={`tab ${kind === x.kind ? "on" : ""}`} onClick={() => setKind(x.kind)}>{x.label}</button>)}</div>}
            <div style={{ display: "grid", gap: 10, marginTop: 14 }}>
              <input className="addr" style={{ fontFamily: "var(--body)" }} placeholder={`Title, like "${t.thing}"`} value={title} onChange={(e) => setTitle(e.target.value)} />
              <input className="addr" style={{ fontFamily: "var(--body)" }} placeholder="Area, like Lekki Phase 1, Lagos" value={area} onChange={(e) => setArea(e.target.value)} />
              <textarea className="addr" rows={4} style={{ fontFamily: "var(--body)" }} placeholder="What guests should know: rooms, power, water, house rules" value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            {!edit && <div className="tabs" style={{ marginTop: 14 }}>
              <button className={`tab ${currency === "usd" ? "on" : ""}`} onClick={() => setCurrency("usd")}>Play dollars</button>
              <button className={`tab ${currency === "usdc" ? "on" : ""}`} onClick={() => setCurrency("usdc")}>USDC, guests pay by bank transfer</button>
            </div>}
            <div className="fields" style={{ marginTop: 12 }}>
              <label className="dim" style={{ display: "flex", alignItems: "center", gap: 8 }}>Price per {t.unit}<input type="number" min={1} value={price} onChange={(e) => setPrice(Number(e.target.value))} style={{ width: 110 }} />{currency === "usdc" ? "USDC" : "$"}</label>
              <label className="dim" style={{ display: "flex", alignItems: "center", gap: 8 }}>Deposit<input type="number" min={1} value={deposit} onChange={(e) => setDeposit(Number(e.target.value))} style={{ width: 110 }} />{currency === "usdc" ? "USDC" : "$"}</label>
            </div>
            <p className="faint" style={{ fontSize: 13, marginTop: 8 }}>Set the deposit to at least what your most expensive item would cost to fix. A claim can never be more than the deposit.{currency === "usdc" ? " On testnet a guest can add at most 9 USDC per bank transfer, so keep prices small." : ""}</p>
          </div>
          <div className="card stepcard now">
            <div className="stephead"><h3>3. Photograph every item</h3></div>
            <p className="dim">These are your condition record. Every offer you send carries their fingerprints on-chain.</p>
            <div className="item" style={{ marginTop: 12 }}>
              <div className="ph">{cover ? <img src={cover.url} alt="Main photo" /> : <span>{up === -2 ? "Uploading…" : "Optional"}</span>}</div>
              <div className="meta"><b>Main photo of the place</b><label className="up">{cover ? "Change" : "Add photo"}<input type="file" accept="image/*" hidden onChange={pickCover} /></label></div>
            </div>
            <div className="items">
              {t.items.map((it, i) => (
                <div className="item" key={it}>
                  <div className="ph">{photos[i] ? <img src={photos[i]!.url} alt={it} /> : <span>{up === i || up === -1 ? "Uploading…" : "No photo"}</span>}</div>
                  <div className="meta"><b>{it}</b><label className="up">{photos[i] ? "Retake" : "Add photo"}<input type="file" accept="image/*" capture="environment" hidden onChange={pick(i)} /></label></div>
                </div>
              ))}
            </div>
            <button className="btn ghost small" onClick={samples} disabled={up !== null}>Use sample photos</button>
            {err && <div className="note bad">{err}</div>}
            <div className="row" style={{ marginTop: 16 }}>
              <button className="btn big" disabled={!!problem || busy} onClick={go}>{busy && <span className="spin" />}{busy ? "Approve the sign-in in your wallet…" : edit ? "Save changes" : "List it"}</button>
              {edit && <button className="btn ghost" disabled={busy || w.address !== edit.host} onClick={remove}>Remove listing</button>}
              {problem && <span className="faint" style={{ fontSize: 14 }}>{problem}</span>}
            </div>
          </div>
        </div>
        <aside className="side">
          <div className="card watchnow">
            <span className="faint" style={{ fontSize: 13, fontWeight: 600 }}>What happens next</span>
            <ol className="howlist">
              <li>A guest finds your place and asks for dates.</li>
              <li>You answer in <b>My trips</b> with an offer and a vetted mediator.</li>
              <li>The guest books: rent and deposit go into the contract.</li>
              <li>At check-in the rent reaches you.</li>
              <li>At checkout you inspect, accept or claim.</li>
            </ol>
          </div>
          <p className="faint" style={{ fontSize: 12 }}>Already have a guest? <a href="/start">Send them an offer directly</a>.</p>
        </aside>
      </div>
    </main>
  );
}
