extern crate std;
use super::*;
use soroban_sdk::{
    testutils::{Address as _, Ledger},
    Env,
};
use test_naira::{TestNaira, TestNairaClient};

const START: u64 = 1_800_000_000;
const MIN: u64 = 60;
const HOUR: u64 = 3_600;
const DAY: u64 = 86_400;
/// 150,000.00 tNGN, the caution fee from the story.
const FEE: i128 = 15_000_000;
const LAMP: u32 = 0;
const TV: u32 = 1;

struct World {
    e: Env,
    w: WatchClient<'static>,
    naira: TestNairaClient<'static>,
    host: Address,
    guest: Address,
    mediator: Address,
}

fn shortlet() -> Rules {
    Rules {
        inspect_secs: 30 * MIN,
        decide_secs: 2 * DAY,
        late_secs: 0,
        late_hold_bps: 0,
        can_pass: false,
    }
}
fn car() -> Rules {
    Rules {
        inspect_secs: 15 * MIN,
        decide_secs: 2 * DAY,
        late_secs: 7 * DAY,
        late_hold_bps: 2_000,
        can_pass: false,
    }
}
fn event_hall() -> Rules {
    Rules {
        inspect_secs: 2 * HOUR,
        decide_secs: 2 * DAY,
        late_secs: 0,
        late_hold_bps: 0,
        can_pass: true,
    }
}

impl World {
    fn new() -> Self {
        let e = Env::default();
        e.mock_all_auths();
        e.ledger().set_timestamp(START);
        let w = WatchClient::new(&e, &e.register(Watch, ()));
        let naira = TestNairaClient::new(&e, &e.register(TestNaira, ()));
        let (host, guest, mediator) = (
            Address::generate(&e),
            Address::generate(&e),
            Address::generate(&e),
        );
        naira.mint(&guest, &FEE);
        World {
            e,
            w,
            naira,
            host,
            guest,
            mediator,
        }
    }
    fn wait(&self, secs: u64) {
        let now = self.now();
        self.e.ledger().set_timestamp(now + secs);
    }
    fn now(&self) -> u64 {
        self.e.ledger().timestamp()
    }
    fn hash(&self, n: u8) -> BytesN<32> {
        BytesN::from_array(&self.e, &[n; 32])
    }
    /// One photo for each of the three items.
    fn shots(&self, n: u8) -> Vec<BytesN<32>> {
        vec![&self.e, self.hash(n), self.hash(n + 1), self.hash(n + 2)]
    }
    fn none(&self) -> Vec<u32> {
        vec![&self.e]
    }
    fn thing(&self, rules: &Rules) -> u64 {
        let s = |t: &str| String::from_str(&self.e, t);
        let items = vec![&self.e, s("Bedside lamp"), s("TV"), s("Keys")];
        self.w.create(
            &self.host,
            &s("2-bed, Lekki"),
            &s("shortlet"),
            &items,
            rules,
        )
    }
    fn terms(&self) -> Terms {
        Terms {
            guest: self.guest.clone(),
            mediator: self.mediator.clone(),
            token: self.naira.address.clone(),
            deposit: FEE,
            return_by: self.now() + 3 * DAY,
        }
    }
    fn checked_in(&self, rules: &Rules) -> (u64, u64) {
        let thing = self.thing(rules);
        let stay = self.w.offer(&thing, &self.terms(), &self.shots(1));
        self.w.accept(&stay, &self.shots(10), &self.none());
        (thing, stay)
    }
    fn damage(&self, item: u32, amount: i128) -> Vec<Damage> {
        vec![
            &self.e,
            Damage {
                item,
                amount,
                evidence: self.hash(99),
            },
        ]
    }
    fn step(&self, stay: u64) -> Step {
        self.w.get_stay(&stay).step
    }
    /// Nothing may be left in the contract once a stay is over.
    fn assert_empty(&self) {
        assert_eq!(self.naira.balance(&self.w.address), 0);
    }
}

// ------------------------------------------------------------- the lamp story

#[test]
fn the_lamp_called_in_hours_after_checkout_is_refused() {
    let w = World::new();
    let (thing, stay) = w.checked_in(&shortlet());
    assert_eq!(w.naira.balance(&w.guest), 0);
    assert_eq!(w.w.who_at(&thing, &w.now()), w.guest);

    w.wait(2 * DAY);
    w.w.hand_back(&stay, &w.shots(20));
    w.wait(10 * MIN);
    w.w.accept_back(&stay);
    assert_eq!(w.naira.balance(&w.guest), FEE);

    // Hours later the caretaker calls: "the lamp is broken".
    w.wait(4 * HOUR);
    assert_eq!(
        w.w.try_claim(&stay, &w.damage(LAMP, 500_000)),
        Err(Ok(Error::WatchEnded))
    );
    assert_eq!(w.w.who_at(&thing, &w.now()), w.host);
    assert_eq!(w.naira.balance(&w.guest), FEE);
    w.assert_empty();
}

#[test]
fn a_silent_host_loses_the_right_to_claim() {
    let w = World::new();
    let (thing, stay) = w.checked_in(&shortlet());
    w.w.hand_back(&stay, &w.shots(20));
    let deadline = w.w.get_stay(&stay).deadline;

    assert_eq!(w.w.try_settle(&stay), Err(Ok(Error::TooEarly)));
    w.wait(30 * MIN);
    assert_eq!(
        w.w.try_claim(&stay, &w.damage(LAMP, 1)),
        Err(Ok(Error::WatchEnded))
    );
    assert_eq!(w.w.try_accept_back(&stay), Err(Ok(Error::WatchEnded)));
    // Already the host's watch, before anybody settles.
    assert_eq!(w.w.who_at(&thing, &deadline), w.host);
    assert_eq!(w.w.who_at(&thing, &(deadline - 1)), w.guest);

    w.wait(5 * HOUR);
    w.w.settle(&stay);
    assert_eq!(w.naira.balance(&w.guest), FEE);
    // The log records the deadline, not the moment settle was called.
    assert_eq!(w.w.get_log(&thing, &2).since, deadline);
    assert_eq!(
        w.w.get_record(&w.host),
        Record {
            silent: 1,
            ..Default::default()
        }
    );
    w.assert_empty();
}

// ------------------------------------------------------------------- checklist

#[test]
fn nobody_can_skip_an_item() {
    let w = World::new();
    let thing = w.thing(&shortlet());
    let two = vec![&w.e, w.hash(1), w.hash(2)];
    assert_eq!(
        w.w.try_offer(&thing, &w.terms(), &two),
        Err(Ok(Error::MissingPhotos))
    );
    let stay = w.w.offer(&thing, &w.terms(), &w.shots(1));
    assert_eq!(
        w.w.try_accept(&stay, &two, &w.none()),
        Err(Ok(Error::MissingPhotos))
    );
    w.w.accept(&stay, &w.shots(10), &w.none());
    assert_eq!(
        w.w.try_hand_back(&stay, &two),
        Err(Ok(Error::MissingPhotos))
    );
    w.w.hand_back(&stay, &w.shots(20));
    assert_eq!(w.w.get_photos(&stay, &Phase::Before), w.shots(1));
    assert_eq!(w.w.get_photos(&stay, &Phase::Arrival), w.shots(10));
    assert_eq!(w.w.get_photos(&stay, &Phase::Return), w.shots(20));
}

#[test]
fn faults_marked_on_arrival_cannot_be_claimed() {
    let w = World::new();
    let thing = w.thing(&shortlet());
    let stay = w.w.offer(&thing, &w.terms(), &w.shots(1));
    w.w.accept(&stay, &w.shots(10), &vec![&w.e, LAMP]);
    // Still the host's watch until they agree.
    assert_eq!(w.step(stay), Step::FaultsMarked);
    assert_eq!(w.w.who_at(&thing, &w.now()), w.host);
    w.w.agree_faults(&stay);
    assert_eq!(w.w.who_at(&thing, &w.now()), w.guest);
    w.w.hand_back(&stay, &w.shots(20));
    assert_eq!(
        w.w.try_claim(&stay, &w.damage(LAMP, 100)),
        Err(Ok(Error::AlreadyFaulty))
    );
    w.w.claim(&stay, &w.damage(TV, 100));
}

#[test]
fn cancelling_before_the_watch_passes_refunds_the_guest() {
    let w = World::new();
    let thing = w.thing(&shortlet());
    let stay = w.w.offer(&thing, &w.terms(), &w.shots(1));
    w.w.accept(&stay, &w.shots(10), &vec![&w.e, TV]);
    assert_eq!(w.w.try_cancel(&stay, &w.mediator), Err(Ok(Error::NotYours)));
    w.w.cancel(&stay, &w.guest);
    assert_eq!(w.naira.balance(&w.guest), FEE);
    assert_eq!(w.w.try_cancel(&stay, &w.guest), Err(Ok(Error::WrongStep)));
    // The place is free again.
    w.w.offer(&thing, &w.terms(), &w.shots(1));
    w.assert_empty();
}

#[test]
fn a_guest_on_watch_cannot_cancel() {
    let w = World::new();
    let (_, stay) = w.checked_in(&shortlet());
    assert_eq!(w.w.try_cancel(&stay, &w.guest), Err(Ok(Error::WrongStep)));
}

#[test]
fn one_stay_at_a_time() {
    let w = World::new();
    let (thing, _) = w.checked_in(&shortlet());
    assert_eq!(
        w.w.try_offer(&thing, &w.terms(), &w.shots(1)),
        Err(Ok(Error::Busy))
    );
}

// ---------------------------------------------------------------------- claims

#[test]
fn only_the_claimed_part_is_held() {
    let w = World::new();
    let (thing, stay) = w.checked_in(&shortlet());
    w.w.hand_back(&stay, &w.shots(20));
    w.w.claim(&stay, &w.damage(TV, 4_000_000));
    assert_eq!(w.naira.balance(&w.guest), FEE - 4_000_000);
    assert_eq!(w.w.who_at(&thing, &w.now()), w.host);
    // One list per stay: no drip-feeding new damage.
    assert_eq!(
        w.w.try_claim(&stay, &w.damage(LAMP, 1)),
        Err(Ok(Error::WatchEnded))
    );
    w.w.agree_claim(&stay);
    assert_eq!(w.naira.balance(&w.host), 4_000_000);
    assert_eq!(w.step(stay), Step::Closed);
    w.assert_empty();
}

#[test]
fn mediator_can_split_a_claim() {
    let w = World::new();
    let (_, stay) = w.checked_in(&shortlet());
    w.w.hand_back(&stay, &w.shots(20));
    w.w.claim(&stay, &w.damage(TV, 4_000_000));
    assert_eq!(w.w.try_decide(&stay, &4_000_001), Err(Ok(Error::BadAmount)));
    assert_eq!(w.w.try_decide(&stay, &-1), Err(Ok(Error::BadAmount)));
    w.w.decide(&stay, &1_000_000);
    assert_eq!(w.naira.balance(&w.host), 1_000_000);
    assert_eq!(w.naira.balance(&w.guest), FEE - 1_000_000);
    assert_eq!(
        w.w.get_record(&w.host),
        Record {
            claimed: 1,
            upheld: 1,
            ..Default::default()
        }
    );
    w.assert_empty();
}

#[test]
fn a_silent_mediator_means_the_guest_is_refunded() {
    let w = World::new();
    let (_, stay) = w.checked_in(&shortlet());
    w.w.hand_back(&stay, &w.shots(20));
    w.w.claim(&stay, &w.damage(TV, FEE));
    assert_eq!(w.w.try_settle(&stay), Err(Ok(Error::TooEarly)));
    w.wait(2 * DAY);
    assert_eq!(w.w.try_decide(&stay, &FEE), Err(Ok(Error::WatchEnded)));
    w.w.settle(&stay);
    assert_eq!(w.naira.balance(&w.guest), FEE);
    w.assert_empty();
}

#[test]
fn claims_cannot_exceed_the_deposit_or_repeat_an_item() {
    let w = World::new();
    let (_, stay) = w.checked_in(&shortlet());
    w.w.hand_back(&stay, &w.shots(20));
    let d = |item, amount| Damage {
        item,
        amount,
        evidence: w.hash(9),
    };
    let bad = |v: Vec<Damage>, err| assert_eq!(w.w.try_claim(&stay, &v), Err(Ok(err)));
    bad(vec![&w.e], Error::BadAmount);
    bad(vec![&w.e, d(LAMP, 0)], Error::BadAmount);
    bad(vec![&w.e, d(LAMP, FEE), d(TV, 1)], Error::BadAmount);
    bad(
        vec![&w.e, d(LAMP, i128::MAX), d(TV, i128::MAX)],
        Error::BadAmount,
    );
    bad(vec![&w.e, d(LAMP, 1), d(LAMP, 1)], Error::BadChecklist);
    bad(vec![&w.e, d(3, 1)], Error::BadChecklist);
}

#[test]
fn host_can_start_the_clock_if_the_guest_vanishes() {
    let w = World::new();
    let (_, stay) = w.checked_in(&shortlet());
    assert_eq!(w.w.try_open_overdue(&stay), Err(Ok(Error::TooEarly)));
    w.wait(3 * DAY + 1);
    w.w.open_overdue(&stay);
    w.w.claim(&stay, &w.damage(TV, 100));
    assert_eq!(w.naira.balance(&w.guest), FEE - 100);
}

// -------------------------------------------------------- same core, other rules

#[test]
fn car_hire_fine_counts_only_if_dated_on_your_watch() {
    let w = World::new();
    let (_, stay) = w.checked_in(&car());
    let driving = w.now() + HOUR;
    w.wait(DAY);
    w.w.hand_back(&stay, &w.shots(20));
    w.w.accept_back(&stay);
    let hold = FEE / 5;
    assert_eq!(w.naira.balance(&w.guest), FEE - hold);
    assert_eq!(w.step(stay), Step::LateHold);

    w.wait(3 * DAY);
    let fine = |amount, at| w.w.try_claim_late(&stay, &amount, &at, &w.hash(7));
    // The next driver's fine, and one from before the hire.
    assert_eq!(fine(1_000_000, w.now() - HOUR), Err(Ok(Error::NotOnWatch)));
    assert_eq!(fine(1_000_000, START - 1), Err(Ok(Error::NotOnWatch)));
    assert_eq!(fine(hold + 1, driving), Err(Ok(Error::BadAmount)));
    assert_eq!(fine(1_000_000, driving), Ok(Ok(())));
    w.w.agree_claim(&stay);
    assert_eq!(w.naira.balance(&w.host), 1_000_000);
    assert_eq!(w.step(stay), Step::LateHold);

    w.wait(4 * DAY);
    assert_eq!(fine(1, driving), Err(Ok(Error::WatchEnded)));
    w.w.settle(&stay);
    assert_eq!(w.naira.balance(&w.guest), FEE - 1_000_000);
    w.assert_empty();
}

#[test]
fn car_damage_claim_still_keeps_the_late_share() {
    let w = World::new();
    let (_, stay) = w.checked_in(&car());
    w.w.hand_back(&stay, &w.shots(20));
    w.w.claim(&stay, &w.damage(TV, FEE - 1_000_000));
    // Only 1,000,000 was left, less than the usual 20%.
    assert_eq!(w.w.get_stay(&stay).late_hold, 1_000_000);
    assert_eq!(w.naira.balance(&w.guest), 0);
    w.wait(2 * DAY);
    w.w.settle(&stay);
    assert_eq!(w.step(stay), Step::LateHold);
    w.wait(5 * DAY);
    w.w.settle(&stay);
    assert_eq!(w.naira.balance(&w.guest), FEE);
    w.assert_empty();
}

#[test]
fn a_shortlet_never_accepts_late_bills() {
    let w = World::new();
    let (_, stay) = w.checked_in(&shortlet());
    w.w.hand_back(&stay, &w.shots(20));
    w.w.accept_back(&stay);
    assert_eq!(
        w.w.try_claim_late(&stay, &1, &START, &w.hash(1)),
        Err(Ok(Error::NoLateClaims))
    );
}

#[test]
fn an_event_hall_passes_through_several_people() {
    let w = World::new();
    let (thing, stay) = w.checked_in(&event_hall());
    let vendor = Address::generate(&w.e);
    let planner_time = w.now();
    w.wait(HOUR);
    w.w.pass_on(&stay, &vendor);
    // Being invited is not enough; the vendor must sign.
    assert_eq!(w.w.who_at(&thing, &w.now()), w.guest);
    w.w.take_over(&stay);
    let vendor_time = w.now();
    w.wait(HOUR);
    w.w.hand_back(&stay, &w.shots(20));
    w.w.accept_back(&stay);
    assert_eq!(w.w.who_at(&thing, &planner_time), w.guest);
    assert_eq!(w.w.who_at(&thing, &vendor_time), vendor);
    assert_eq!(w.w.who_at(&thing, &w.now()), w.host);
    // The deposit belongs to whoever paid it.
    assert_eq!(w.naira.balance(&w.guest), FEE);
    w.assert_empty();
}

#[test]
fn a_shortlet_cannot_be_passed_on() {
    let w = World::new();
    let (_, stay) = w.checked_in(&shortlet());
    assert_eq!(
        w.w.try_pass_on(&stay, &w.mediator),
        Err(Ok(Error::CannotPassOn))
    );
    assert_eq!(w.w.try_take_over(&stay), Err(Ok(Error::CannotPassOn)));
}

// --------------------------------------------------------------- inputs and auth

#[test]
fn bad_rules_and_terms_are_refused() {
    let w = World::new();
    let s = String::from_str(&w.e, "x");
    let items = vec![&w.e, s.clone()];
    for r in [
        Rules {
            inspect_secs: 0,
            ..shortlet()
        },
        Rules {
            decide_secs: 90 * DAY,
            ..shortlet()
        },
        Rules {
            late_hold_bps: 1,
            ..shortlet()
        },
        Rules {
            late_hold_bps: 10_001,
            ..car()
        },
    ] {
        assert_eq!(
            w.w.try_create(&w.host, &s, &s, &items, &r),
            Err(Ok(Error::BadRules))
        );
    }
    assert_eq!(
        w.w.try_create(&w.host, &s, &s, &vec![&w.e], &shortlet()),
        Err(Ok(Error::BadChecklist))
    );
    let thing = w.thing(&shortlet());
    let offer = |t: Terms| {
        w.w.try_offer(&thing, &t, &w.shots(1))
            .err()
            .unwrap()
            .unwrap()
    };
    assert_eq!(
        offer(Terms {
            mediator: w.host.clone(),
            ..w.terms()
        }),
        Error::MediatorNotNeutral
    );
    assert_eq!(
        offer(Terms {
            mediator: w.guest.clone(),
            ..w.terms()
        }),
        Error::MediatorNotNeutral
    );
    assert_eq!(
        offer(Terms {
            deposit: -1,
            ..w.terms()
        }),
        Error::BadAmount
    );
    assert_eq!(
        offer(Terms {
            return_by: START,
            ..w.terms()
        }),
        Error::BadTime
    );
}

#[test]
fn who_at_needs_a_time_it_knows_about() {
    let w = World::new();
    let thing = w.thing(&shortlet());
    assert_eq!(
        w.w.try_who_at(&thing, &(START - 1)),
        Err(Ok(Error::BadTime))
    );
    assert_eq!(
        w.w.try_who_at(&thing, &(START + 1)),
        Err(Ok(Error::BadTime))
    );
    assert_eq!(w.w.try_who_at(&99, &START), Err(Ok(Error::NotFound)));
}

/// Each action must be signed by the right person, checked against the real
/// authorisation the contract asked for.
#[test]
fn every_action_is_signed_by_the_right_person() {
    let w = World::new();
    let signer = |who: &Address, name: &str| {
        let auths = w.e.auths();
        assert!(
            auths.iter().any(|(a, _)| a == who),
            "{name} not signed by the right person"
        );
        assert_eq!(auths.len(), 1, "{name} asked for extra signatures");
    };
    let thing = w.thing(&event_hall());
    signer(&w.host, "create");
    let stay = w.w.offer(&thing, &w.terms(), &w.shots(1));
    signer(&w.host, "offer");
    w.w.accept(&stay, &w.shots(1), &vec![&w.e, LAMP]);
    signer(&w.guest, "accept");
    w.w.agree_faults(&stay);
    signer(&w.host, "agree_faults");
    let vendor = Address::generate(&w.e);
    w.w.pass_on(&stay, &vendor);
    signer(&w.guest, "pass_on");
    w.w.take_over(&stay);
    signer(&vendor, "take_over");
    w.w.hand_back(&stay, &w.shots(1));
    signer(&vendor, "hand_back");
    w.w.claim(&stay, &w.damage(TV, 10));
    signer(&w.host, "claim");
    w.w.decide(&stay, &5);
    signer(&w.mediator, "decide");
}

#[test]
fn without_a_signature_nothing_moves() {
    let w = World::new();
    let (_, stay) = w.checked_in(&shortlet());
    w.e.set_auths(&[]);
    assert!(w.w.try_hand_back(&stay, &w.shots(20)).is_err());
    assert!(w.w.try_open_overdue(&stay).is_err());
    assert_eq!(w.step(stay), Step::OnWatch);
}
