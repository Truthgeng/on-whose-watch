use soroban_sdk::{contracterror, contractevent, contracttype, Address, BytesN, String, Vec};

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    NotFound = 1,
    BadRules = 2,
    BadChecklist = 3,
    /// Every item on the checklist needs its own photo.
    MissingPhotos = 4,
    BadAmount = 5,
    BadTime = 6,
    /// Someone else is already using this thing.
    Busy = 7,
    WrongStep = 8,
    /// The inspection window is over: it is no longer the guest's watch.
    WatchEnded = 9,
    /// The other side still has time to act.
    TooEarly = 10,
    /// The item was marked faulty before the guest took over.
    AlreadyFaulty = 11,
    /// The date given is outside this guest's watch.
    NotOnWatch = 12,
    MediatorNotNeutral = 13,
    CannotPassOn = 14,
    NoLateClaims = 15,
    NotYours = 16,
}

/// How a kind of thing behaves. This is what changes between a shortlet and a car.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Rules {
    /// Time the host has to inspect once the guest hands back.
    pub inspect_secs: u64,
    /// Time the mediator has to decide a disputed claim.
    pub decide_secs: u64,
    /// How long after the return a late bill (a traffic fine) may still arrive. 0 = never.
    pub late_secs: u64,
    /// Share of the deposit kept back for late bills, in basis points.
    pub late_hold_bps: u32,
    /// Whether the guest may pass the thing on to somebody else.
    pub can_pass: bool,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Thing {
    pub host: Address,
    pub name: String,
    pub kind: String,
    pub items: Vec<String>,
    pub rules: Rules,
    /// The stay in progress, if any.
    pub live: Option<u64>,
    /// Number of entries in the watch log.
    pub log_len: u32,
}

/// One line of the watch log: from `since`, `holder` was responsible.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct WatchEntry {
    pub holder: Address,
    pub since: u64,
}

#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Step {
    /// Host has recorded the condition and is waiting for the guest.
    Offered = 0,
    /// Guest accepted but marked faults; host must agree to them.
    FaultsMarked = 1,
    /// The guest is responsible.
    OnWatch = 2,
    /// Handed back; the host's inspection clock is running.
    Inspecting = 3,
    /// The host claimed damage; waiting for the guest or the mediator.
    Claimed = 4,
    /// Returned, with a small part kept for late bills.
    LateHold = 5,
    Closed = 6,
    Cancelled = 7,
    /// Guest has paid rent and deposit in advance; waiting for check-in.
    Booked = 8,
    /// Guest refused at arrival (not as described); the mediator decides the rent.
    ArrivalDispute = 9,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Claim {
    /// Checklist position. For late bills this is not used and `late` is true.
    pub item: u32,
    pub amount: i128,
    pub evidence: BytesN<32>,
    pub happened_at: u64,
    pub late: bool,
}

/// What a host submits for one damaged item.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Damage {
    pub item: u32,
    pub amount: i128,
    pub evidence: BytesN<32>,
}

/// Terms of an offer, all fixed before the guest pays anything.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Terms {
    pub guest: Address,
    pub mediator: Address,
    pub token: Address,
    pub deposit: i128,
    /// Rent for the whole stay, held until the guest checks in. 0 if paid elsewhere.
    pub rent: i128,
    /// When the guest may arrive. 0 means the stay starts as soon as the guest accepts.
    pub check_in: u64,
    pub return_by: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Stay {
    pub thing: u64,
    pub terms: Terms,
    pub step: Step,
    /// Who is holding the thing now. Differs from the guest only after a pass-on.
    pub holder: Address,
    /// Person invited to take over from the holder.
    pub next_holder: Option<Address>,
    pub faults: Vec<u32>,
    pub started_at: u64,
    /// When responsibility went back to the host.
    pub returned_at: u64,
    /// Deadline of the current step, where it has one.
    pub deadline: u64,
    pub late_until: u64,
    /// Money in dispute right now.
    pub disputed: i128,
    /// Money kept for late bills.
    pub late_hold: i128,
    pub claims: Vec<Claim>,
    /// Rent has been paid to the host (at check-in).
    pub rent_paid: bool,
    /// The mediator was on the vetted list when the offer was made.
    pub vetted: bool,
}

#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Phase {
    /// Host, before the guest arrives.
    Before = 0,
    /// Guest, on arrival.
    Arrival = 1,
    /// Guest, when handing back.
    Return = 2,
}

/// A host's public track record.
#[contracttype]
#[derive(Clone, Debug, Default, Eq, PartialEq)]
pub struct Record {
    /// Returns the host accepted with no claim.
    pub clean: u32,
    /// Returns where the host let the clock run out.
    pub silent: u32,
    /// Returns where the host claimed damage.
    pub claimed: u32,
    /// Claims that ended with the host being paid something.
    pub upheld: u32,
    /// Bookings the host cancelled after the guest had paid.
    pub cancelled: u32,
    /// Guests who refused the place at arrival as not as described.
    pub refused: u32,
}

#[contracttype]
#[derive(Clone)]
pub enum Key {
    NextThing,
    NextStay,
    Thing(u64),
    Stay(u64),
    Log(u64, u32),
    Photos(u64, Phase),
    Record(Address),
    Registry,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct WatchPassed {
    #[topic]
    pub thing: u64,
    #[topic]
    pub holder: Address,
    pub since: u64,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct StepChanged {
    #[topic]
    pub stay: u64,
    pub step: Step,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Paid {
    #[topic]
    pub stay: u64,
    #[topic]
    pub to: Address,
    pub amount: i128,
}
