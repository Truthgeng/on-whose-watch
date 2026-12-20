import Rail from "./Rail";
import { TEMPLATES } from "@/lib/templates";

export default function Home() {
  return (
    <main>
      <div className="wrap hero">
        <div>
          <h1>On whose watch did it break?</h1>
          <p className="sub">
            A handover layer on Stellar. Responsibility for a rented thing passes from host to guest and back, signed
            by both. Once it is back with the host, they cannot bill you for it.
          </p>
          <div className="ctas">
            <a className="btn" href="/try">Try a shortlet handover</a>
            <a className="btn ghost" href="#how">How it works</a>
          </div>
          <div className="facts">
            <div><b>30 min</b><span>for a caretaker to inspect</span></div>
            <div><b>1 list</b><span>of damage per stay, no drip feeding</span></div>
            <div><b>4 kinds</b><span>of rental on one contract</span></div>
          </div>
        </div>
        <div className="rail"><Rail /></div>
      </div>

      <section className="block" id="how" style={{ scrollMarginTop: 80 }}>
        <div className="wrap">
          <p className="story">
            We rented a shortlet in Lagos and paid a <em>₦150,000</em> caution fee. We filmed the room on the way in and
            on the way out, but missed a corner. Hours after we left, the caretaker called: <em>the lamp is broken</em>.
            We were sure it wasn&apos;t. We replaced it anyway, because that was the only way to get our money back.
          </p>
          <div className="bento">
            <div className="card c4"><h3>Every item, both ends</h3><p>The caretaker photographs each item on the list. You confirm each one on arrival and again at checkout. The app won&apos;t let anyone skip the lamp.</p></div>
            <div className="card c4"><h3>The clock is the rule</h3><p>When you hand back, the caretaker has 30 minutes to inspect while you are still there. Accept, claim, or say nothing: after 30 minutes it is their watch again.</p></div>
            <div className="card c4"><h3>Only the claim is held</h3><p>Claim ₦40,000 of a ₦150,000 deposit and ₦110,000 comes back straight away. A mediator you both chose decides the rest, or you get it back.</p></div>
            <div className="card c8"><h3>What goes on Stellar</h3><p>Who held the place and from when, both signatures at every handover, a fingerprint of each photo, the deposit, and any claim. The photos stay with you. Nobody, including us, can edit the log or backdate a claim.</p></div>
            <div className="card c4"><h3>What it can&apos;t do</h3><p>It can&apos;t prove who broke something. It settles who was responsible at the time, which is the question the caretaker&apos;s call skips.</p></div>
          </div>
        </div>
      </section>

      <section className="block">
        <div className="wrap">
          <h2>One contract, any rental</h2>
          <p className="lede">Each kind of rental is a checklist plus a few rules. The contract underneath is the same, so a car hire firm or an equipment shop can plug in without writing their own.</p>
          <div className="kinds">
            {Object.values(TEMPLATES).map((t) => (
              <div className="card" key={t.kind}>
                <h3>{t.label}</h3>
                <p>{t.note}</p>
                <ul>
                  <li>Inspect within {t.real.inspect}</li>
                  {t.real.late && <li>Late bills: {t.real.late}</li>}
                  {t.real.passOn && <li>Can pass through several people</li>}
                  <li>{t.items.length} items on the list</li>
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="block">
        <div className="wrap bento" style={{ marginTop: 0 }}>
          <div className="c6">
            <h2>Four calls to plug it in</h2>
            <p className="lede">Create the thing with its checklist, hand it over, take it back, and claim only inside the window. Our shortlet app uses exactly these, nothing private.</p>
          </div>
          <pre className="code c6">{`create(host, name, kind, items, rules)
offer(thing, terms, photos)   // host's photos
accept(stay, photos, faults)  // guest pays, watch passes
hand_back(stay, photos)       // inspection clock starts
accept_back(stay) | claim(stay, damage)
who_at(thing, time)           // on whose watch?`}</pre>
        </div>
      </section>

      <footer><div className="wrap">Built for Stellar Hacks: Full Orbit. Testnet only, with play money. Not audited.</div></footer>
    </main>
  );
}
