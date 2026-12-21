import Link from "next/link";
import HeroPhone from "./HeroPhone";
import { TEMPLATES, isLive } from "@/lib/templates";

const ICONS: Record<string, React.ReactNode> = {
  shortlet: <path d="M4 20V10l8-6 8 6v10h-5v-6H9v6z" />,
  car: <path d="M3 15l2-6h14l2 6v4h-3v-2H6v2H3zM7 15h.01M17 15h.01" />,
  equipment: <path d="M4 8h4l2-3h4l2 3h4v11H4zM12 16a3 3 0 100-6 3 3 0 000 6z" />,
  hall: <path d="M3 20h18M5 20V9l7-5 7 5v11M9 20v-6h6v6" />,
};

export default function Home() {
  return (
    <main>
      <header className="hero">
        <div className="wrap">
          <div>
            <h1><span>Hand it over.</span><span>Get it back.</span></h1>
            <p>Find a shortlet in Lagos, read the caretaker&apos;s record, and book. Your rent waits in a contract until you check in, and your caution fee comes back when the inspection clock runs out. Every handover is signed by both sides on Stellar.</p>
            <div className="ctas">
              <Link className="btn key big" href="/stays">Find a shortlet</Link>
              <a className="btn onblue big" href="/try">Try the 3-minute demo</a>
            </div>
            <div className="proof">
              <span className="chip"><i />Live on Stellar testnet</span>
              <span className="chip">32 contract tests pass</span>
              <span className="chip">Open source</span>
            </div>
          </div>
          <HeroPhone />
        </div>
      </header>

      <section className="sec" id="how" style={{ scrollMarginTop: 80 }}>
        <div className="wrap">
          <h2>Why this exists</h2>
          <div className="story">
            <div className="chat" aria-label="The real messages that started this">
              <div className="bubble me"><small>Us, at checkout</small>Keys are on the table. Thanks for having us.</div>
              <div className="bubble"><small>Caretaker, 4 hours later</small>The lamp in the sitting room is broken.</div>
              <div className="bubble me"><small>Us</small>It was working when we left. We filmed the room.</div>
              <div className="bubble"><small>Caretaker</small>Replace it, then I will refund your caution fee.</div>
            </div>
            <div className="storytext">
              <p>We rented a shortlet in Lagos and paid a <strong>caution fee</strong>. Hours after we left, the caretaker said the lamp was broken. We were sure it wasn&apos;t, but our video missed that corner.</p>
              <p>We replaced it, because that was the only way to get our money back. The real problem wasn&apos;t the lamp. Nobody could say <strong>whose watch it was on</strong> when it broke.</p>
            </div>
          </div>

          <h2 className="journeyh">One stay, start to finish</h2>
          <p className="lede">Booking a stranger&apos;s place and handing back the keys are the same contract. What happens at the end of one stay is what the next guest reads before they book.</p>
          <ol className="journey">
            <li className="step"><div className="n">1</div><h3>Find and book</h3><p>Read the caretaker&apos;s record, built from every handover they have done. Your rent and deposit go into the contract, not to the caretaker.</p><Link className="steplink" href="/stays">Find a shortlet</Link></li>
            <li className="step"><div className="n">2</div><h3>Check in, item by item</h3><p>Confirm each item and mark anything already faulty. Only now does the rent reach the caretaker. Not as described? Refuse it and your deposit comes back at once.</p></li>
            <li className="step"><div className="n">3</div><h3>Hand back, start the clock</h3><p>Photograph every item again. The caretaker gets 30 minutes to inspect while you are still there. Silence counts as accepted.</p></li>
            <li className="step"><div className="n">4</div><h3>Only the claim is held</h3><p>Claim $40 of a $100 deposit and $60 comes back to you at once. A vetted mediator decides the rest.</p></li>
            <li className="step loop"><div className="n">5</div><h3>It goes on the record</h3><p>The return, any claim and how it ended are added to the caretaker&apos;s public record. That is what the next guest reads in step 1.</p><Link className="steplink" href="/host/GALQTEPHKMDDGCTCT2PGX2NHXF2LCHCGS4AHWEKOTIKFT7GEBVVUUNOL">See a record</Link></li>
          </ol>

          <div className="doors">
            <div><h3>Booking someone you don&apos;t know?</h3><p>Find a shortlet, read the record, and request your dates. The caretaker answers with an offer you book in the app.</p><Link className="btn" href="/stays">Find a shortlet</Link></div>
            <div><h3>Already agreed with someone?</h3><p>A caretaker who found a guest on WhatsApp or Instagram sends them an offer directly. Same contract, same protection.</p><Link className="btn ghost" href="/start">Send an offer</Link></div>
          </div>
        </div>
      </section>

      <section className="sec" id="different">
        <div className="wrap">
          <h2>More than a deposit held in escrow</h2>
          <p className="lede">Holding a deposit in a contract is the easy part, and others do it. The hard part is proving who had the place when something broke. That is what this contract records.</p>
          <div className="cmpwrap">
            <table className="cmp">
              <thead><tr><th></th><th>A plain deposit escrow</th><th>On Whose Watch</th></tr></thead>
              <tbody>
                <tr><td>Deposit held by a contract</td><td>Yes</td><td>Yes</td></tr>
                <tr><td>Who was responsible at any moment</td><td>Not recorded</td><td>On-chain, to the second. Anyone can ask the contract who had it at a given time</td></tr>
                <tr><td>A claim made after checkout</td><td>Someone has to judge it</td><td>Refused by the contract itself</td></tr>
                <tr><td>Rent</td><td>Paid to the host up front</td><td>Held until the guest checks in</td></tr>
                <tr><td>Condition of each item</td><td>Photos in a chat, easy to dispute</td><td>Photo fingerprints on-chain, before and after</td></tr>
                <tr><td>Place not as described</td><td>Argue it out</td><td>Refuse on arrival, deposit back at once</td></tr>
                <tr><td>Host goes silent</td><td>Money stuck</td><td>Deposit returns to the guest automatically</td></tr>
                <tr><td>Who decides a dispute</td><td>The platform</td><td>A mediator both sides agreed to, from a vetted list kept in its own contract</td></tr>
                <tr><td>The terms</td><td>Code only</td><td>A plain-language agreement signed by all three wallets</td></tr>
                <tr><td>Can a host prove they are fair</td><td>No</td><td>A public record: stays, claims rejected, guests who refused</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="sec">
        <div className="wrap">
          <h2>Shortlets now, any rental next</h2>
          <p className="lede">Version 1 is shortlets in Lagos. Underneath, each kind of rental is only a checklist and a few rules, so the same contract already runs car hire, equipment and event halls. They are tested and switch on in version 2.</p>
          <div className="kinds">
            {Object.values(TEMPLATES).map((t) => (
              <div className={`kind ${t.kind === "shortlet" ? "lead" : ""}`} key={t.kind}>
                <div className="ico"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={t.kind === "shortlet" ? "#ffd23f" : "#2338ff"} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{ICONS[t.kind]}</svg></div>
                <span className={`kindtag ${isLive(t.kind) ? "live" : ""}`}>{isLive(t.kind) ? "Live now" : "Next version"}</span>
                <h3>{t.label}</h3>
                <p>{t.note}</p>
                <div className="meta">Inspect within {t.real.inspect}{t.real.late ? `. Late bills: ${t.real.late}` : ""}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="sec">
        <div className="wrap">
          <div className="fair">
            <div>
              <h2>Fair hosts can prove it</h2>
              <p className="lede">Every stay adds to the caretaker&apos;s public record: returns accepted, claims made, and claims a guest or mediator rejected. Nobody can edit it. A host with a clean record gets a badge for their listing, and guests can pick the host who can show they refund on time.</p>
              <div className="ctas" style={{ marginTop: 22 }}><Link className="btn" href="/stays">Browse places</Link><a className="btn ghost" href="/mediators">See the vetted mediators</a></div>
            </div>
            <div className="fairdemo" aria-label="Sample host record">
              <span className="faint" style={{ fontSize: 13, fontWeight: 600 }}>Sample host record</span>
              <div className="fairbig">14 stays, no rejected claims</div>
              <div className="fairstats"><div><b>12</b>accepted back</div><div><b>1</b>let the clock run out</div><div><b>1</b>claim, upheld</div></div>
              <div className="fakebadge"><svg width="20" height="20" viewBox="0 0 32 32" aria-hidden="true"><path d="M6 4h14l6 6v18H6z" fill="#FFD23F" stroke="#0E1240" strokeWidth="2.2" strokeLinejoin="round" /><circle cx="16" cy="11" r="2.6" fill="#0E1240" /><path d="M11 19h10M11 23h7" stroke="#0E1240" strokeWidth="2.2" strokeLinecap="round" /></svg><b>On Whose Watch</b><i />14 stays, no rejected claims</div>
            </div>
          </div>
        </div>
      </section>

      <section className="sec">
        <div className="wrap">
          <h2>Protection for everyone in the stay</h2>
          <div className="market roles">
            <div><h3>Guest</h3><ul>
              <li>The deposit is held by the contract, so a caretaker cannot keep it or run off with it.</li>
              <li>No late claims, no second list, and nothing marked faulty on arrival can be claimed.</li>
              <li>Rent waits in the contract until you check in. If the place is not as described, refuse it and a mediator decides the rent.</li>
            </ul></div>
            <div><h3>Caretaker</h3><ul>
              <li>Guests pay rent and deposit into the contract before arriving, and a no-show still pays the rent.</li>
              <li>If the guest leaves without handing back, you start the inspection clock yourself.</li>
              <li>You see the guest&apos;s past stays and claims before you send the offer.</li>
            </ul></div>
            <div><h3>Mediator</h3><ul>
              <li>Picked from a public vetted list that anyone can apply to and the platform approves. Each offer records on-chain whether its mediator was vetted.</li>
              <li>Can award between zero and what is held, never more, and cannot send money anywhere else.</li>
              <li>If they do nothing, the held amount goes back to the guest.</li>
            </ul></div>
          </div>
        </div>
      </section>

      <section className="sec">
        <div className="wrap">
          <h2>Built for how renting works here</h2>
          <div className="market">
            <div><h3>Today</h3><p>The caution fee goes into the caretaker&apos;s account. Whether it comes back, when, and how much is up to them, and a late call about a lamp is hard to argue with.</p></div>
            <div><h3>With On Whose Watch</h3><p>The deposit sits in the contract, not with the caretaker. It comes back the moment the inspection ends, and only an amount the caretaker claims in time can be held.</p></div>
            <div><h3>With real money</h3><p>Everything is priced in dollars. A guest pays a payment provider by bank transfer and receives USDC on Stellar, so rent and deposit hold their value for the whole stay. Our real stays do this on testnet through Stellar&apos;s test provider. On mainnet the same flow goes through licensed providers such as Yellow Card, and caretakers cash USDC out to their bank through networks like Onafriq.</p></div>
          </div>
        </div>
      </section>

      <section className="sec">
        <div className="wrap dev">
          <div>
            <h2>Built to plug into</h2>
            <p className="lede">Find a shortlet, the demo and direct offers all use only these public calls. A car hire firm or booking site can call the same contract from its own listings. <a href="/developers">See how to plug in</a>. Photos are stored under their own fingerprint, and only that fingerprint, both signatures and the money go on-chain.</p>
          </div>
          <pre className="code">{`create(host, name, kind, items, rules)
offer(thing, terms, photos)    `}<span className="c">{`// host's photos`}</span>{`
book(stay)                     `}<span className="c">{`// rent + deposit held`}</span>{`
accept(stay, photos, faults)   `}<span className="c">{`// check-in, rent paid`}</span>{`
refuse_arrival(stay, proof)    `}<span className="c">{`// not as described`}</span>{`
hand_back(stay, photos)        `}<span className="c">{`// clock starts`}</span>{`
accept_back(stay) | claim(stay, damage)
`}<span className="k">who_at</span>{`(thing, time)            `}<span className="c">{`// whose watch?`}</span></pre>
        </div>
        <div className="wrap">
          <div className="limits">
            <div><h3>What goes on Stellar</h3><p>Who held the thing and from when, both signatures at every handover, photo fingerprints, the deposit and any claim.</p></div>
            <div><h3>What nobody can do</h3><p>Edit the log, backdate a claim, or hold more of the deposit than they claimed. That includes us.</p></div>
            <div><h3>What it can&apos;t prove</h3><p>Who broke something, or that a caretaker owns the place. It settles who was responsible at the time, and public records make a fake or unfair host easy to spot.</p></div>
          </div>
        </div>
      </section>

      <div className="wrap">
        <div className="final">
          <h2>Play the lamp story yourself</h2>
          <div className="ctas"><a className="btn big" href="/try">Try the live demo</a><Link className="btn ghost big" href="/stays">Find a shortlet</Link></div>
        </div>
        <footer>Built for Stellar Hacks: Full Orbit. Testnet only, with play money. Not audited. <a href="/developers">For developers</a>. <a href="/mediators">Mediators</a>. <a href="/list">List your place</a>. <a href="https://github.com/Truthgeng/on-whose-watch">Code</a>.</footer>
      </div>
    </main>
  );
}
