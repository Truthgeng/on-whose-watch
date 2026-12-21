import { ERRORS_LIST } from "./errors";

const WATCH = "CAUMNQSGVYPZLTX4WULBWWF33PFUJCB7TYHL5EEUJQ4SEDJTVSPSWABY";

const STEPS: [string, string, string][] = [
  ["create(host, name, kind, items, rules)", "Host", "Registers the thing with its checklist and rules: inspection window, decision window, late-bill window and share, and whether it can be passed on."],
  ["offer(thing, terms, photos)", "Host", "One photo fingerprint per item, plus the guest, mediator, token, deposit and return time."],
  ["book(stay)", "Guest", "Pays rent and deposit into the contract ahead of check-in. Nothing reaches the host yet."],
  ["accept(stay, photos, faults)", "Guest", "Check-in: the guest's own photos and items already faulty. The rent reaches the host and it is the guest's watch. Without booking first, this also takes the payment."],
  ["refuse_arrival(stay, evidence)", "Guest", "At check-in, instead of accepting: not as described. The deposit comes back and the mediator decides the rent."],
  ["no_show(stay)", "Anyone", "After the arrival window with no check-in: the host keeps the rent, the guest gets the deposit back."],
  ["agree_faults(stay)", "Host", "Only needed if the guest marked faults. Those items can never be claimed for, and the rent is released."],
  ["cancel(stay, by)", "Host or guest", "Everything paid goes back. A host cancelling a paid booking shows on their record; a guest can cancel only before check-in."],
  ["pass_on(stay, to) / take_over(stay)", "Holder, then next", "Hand the watch to someone else, such as a planner to a vendor. Both sign."],
  ["hand_back(stay, photos)", "Holder", "Checkout photos. The inspection clock starts."],
  ["accept_back(stay)", "Host", "All good. Watch back to the host, deposit back to the guest."],
  ["claim(stay, damage)", "Host", "One list of damage, only inside the window. Only that sum is held."],
  ["claim_late(stay, amount, happened_at, evidence)", "Host", "A bill that arrives later, such as a traffic fine. Refused unless dated during the guest's watch."],
  ["agree_claim(stay) / decide(stay, award)", "Guest / mediator", "Settle a claim. Silence until the deadline means the guest gets it back."],
  ["settle(stay)", "Anyone", "Moves money once a deadline has passed."],
  ["who_at(thing, time)", "Anyone", "The question in the name: who was responsible at that moment?"],
];

export default function Developers() {
  return (
    <main className="wrap trymain devpage">
      <h1>Plug in</h1>
      <p className="lede">On Whose Watch is one Soroban contract on Stellar. Our shortlet app is just one front end for it. A car hire company, a camera rental shop or a booking site can call the same contract from its own app and get the same rules, the same public host records and the same receipts.</p>

      <section className="sec" style={{ paddingTop: 40 }}>
        <h2>Register a rental, then ask who had it</h2>
        <pre className="code">{`import { contract, Networks } from "@stellar/stellar-sdk";

const watch = await contract.Client.from({
  contractId: "${WATCH}",
  rpcUrl: "https://soroban-testnet.stellar.org",
  networkPassphrase: Networks.TESTNET,
  publicKey: host, signTransaction,           // from any Stellar wallet
});

const thing = (await (await watch.create({ host, name: "Toyota Corolla, LND 482 KJ",
  kind: "car", items: ["Body", "Tyres", "Fuel level", "Documents"],
  rules: { inspect_secs: 900n, decide_secs: 86400n, late_secs: 604800n,
           late_hold_bps: 2000, can_pass: false } })).signAndSend()).result;

// Later, anyone can ask the question in the name:
const who = (await watch.who_at({ thing, at: BigInt(fineDate) })).result;`}</pre>
      </section>

      <section className="sec" style={{ paddingTop: 40 }}>
        <h2>Every call</h2>
        <div className="calls">
          {STEPS.map(([fn, who, what]) => <div key={fn}><code>{fn}</code><span>{who}</span><p>{what}</p></div>)}
        </div>
      </section>

      <section className="sec" style={{ paddingTop: 40 }}>
        <h2>What you get for free</h2>
        <div className="market">
          <div><h3>Host records</h3><p><code>get_record(host)</code> returns accepted, silent, claimed, upheld, cancelled and refused counts. Link to <code>/host/&lt;address&gt;</code> or embed <code>/api/badge/&lt;address&gt;</code> as an image.</p></div>
          <div><h3>Receipts</h3><p>Every stay has a printable receipt at <code>/stay/&lt;id&gt;/receipt</code>, built from the contract&apos;s own <code>paid</code> and <code>watch_passed</code> events.</p></div>
          <div><h3>What is on-chain</h3><p>Everything that moves money or settles a dispute: offers, payments, check-in, returns, claims, decisions, refusals and records. Listings and booking requests are text and messages, so the app keeps them in Vercel Blob. You can keep your own listings anywhere and only call the contract.</p></div>
          <div><h3>Mediator list</h3><p>The registry&apos;s <code>is_approved(who)</code> is checked at <code>offer</code>. Its admin can be handed to a Stellar multisig account with <code>set_admin</code>, so approval can move from one key to a group.</p></div>
          <div><h3>Photo storage</h3><p>POST a JPEG to <code>/api/photo</code>. It is stored under its SHA-256, the same fingerprint you pass to <code>offer</code>, <code>accept</code> and <code>hand_back</code>.</p></div>
        </div>
      </section>

      <section className="sec" style={{ paddingTop: 40 }}>
        <h2>Errors</h2>
        <table className="rtable"><thead><tr><th>Code</th><th>Name</th><th>Meaning</th></tr></thead><tbody>
          {ERRORS_LIST.map(([c, n, m]) => <tr key={c}><td>{c}</td><td className="mono">{n}</td><td>{m}</td></tr>)}
        </tbody></table>
      </section>

      <section className="sec" style={{ paddingTop: 40 }}>
        <p className="dim">Source, tests and deploy scripts: <a href="https://github.com/Truthgeng/on-whose-watch" style={{ color: "var(--cobalt)", fontWeight: 700 }}>github.com/Truthgeng/on-whose-watch</a>. Testnet only, not audited.</p>
      </section>
    </main>
  );
}
