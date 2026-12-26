//! Rust port of `pogo.blood`: same state layout, same arithmetic, same exports.
#![cfg_attr(target_arch = "wasm32", no_std)]


const TIP: usize = 6;
const X: usize = 0;
const Y: usize = 1;
const A: usize = 2;
const VX: usize = 3;
const VY: usize = 4;
const W: usize = 5;
const S_TARGET: usize = 12;
const S_STIFF: usize = 13;
const S_DAMP: usize = 14;
const S_PIVOT: usize = 15;
const S_PIVOT_X: usize = 16;
const S_PIVOT_Y: usize = 17;
const S_GRAVITY: usize = 18;
const S_DT: usize = 19;
const S_LEN_MIN: usize = 20;
const S_LEN_MAX: usize = 21;
const S_RADIUS: usize = 22;
const S_HALF: usize = 23;
const S_MASS: usize = 24;
const S_TIP_MASS: usize = 25;
const S_MU: usize = 26;
const S_TIP_MU: usize = 27;
const S_CONTACTS: usize = 32;
const SLOTS: usize = 4;
const CONTACT: usize = 5;
const S_TIP_CONTACTS: usize = S_CONTACTS + 1 + SLOTS * CONTACT;
#[cfg(test)]
const S_SIZE: usize = S_TIP_CONTACTS + 1 + SLOTS * CONTACT;

#[cfg(target_arch = "wasm32")]
fn sqrt_i(x: f64) -> f64 {
    #[link_name = "llvm.sqrt.f64"]
    unsafe extern "C" {
        fn sqrt(x: f64) -> f64;
    }
    unsafe { sqrt(x) }
}
#[cfg(not(target_arch = "wasm32"))]
fn sqrt_i(x: f64) -> f64 {
    unsafe extern "C" {
        fn sqrt(x: f64) -> f64;
    }
    unsafe { sqrt(x) }
}
const MARGIN: f64 = 0.02;
const SLOP: f64 = 0.005;
const MAX_SWEEP: f64 = 1024.0;
const MAX_DEPTH: f64 = 0.01;
// Rapier 0.21 integrates free fall in sub-steps, so a step drops slightly less than `v * dt`.
const SAG: f64 = 0.375;
const ITERATIONS: usize = 24;

type State = [f64];

#[derive(Clone, Copy)]
struct V2 {
    x: f64,
    y: f64,
}

const fn v(x: f64, y: f64) -> V2 {
    V2 { x, y }
}
fn dot(a: V2, b: V2) -> f64 {
    a.x * b.x + a.y * b.y
}
fn sub(a: V2, b: V2) -> V2 {
    v(a.x - b.x, a.y - b.y)
}
fn along(a: V2, d: V2, t: f64) -> V2 {
    v(a.x + d.x * t, a.y + d.y * t)
}
fn cross(a: V2, b: V2) -> f64 {
    a.x * b.y - a.y * b.x
}
fn clamp(x: f64, lo: f64, hi: f64) -> f64 {
    if x < lo {
        lo
    } else if x > hi {
        hi
    } else {
        x
    }
}
fn low(a: f64, b: f64) -> f64 {
    if a < b { a } else { b }
}
fn high(a: f64, b: f64) -> f64 {
    if a > b { a } else { b }
}
fn sqrt(x: f64) -> f64 {
    sqrt_i(x)
}

fn sin_cos(x: f64) -> (f64, f64) {
    const INV_PIO2: f64 = core::f64::consts::FRAC_2_PI;
    const PIO2_1: f64 = 1.57079632673412561417e+00;
    const PIO2_1T: f64 = 6.07710050650619224932e-11;
    let t = x * INV_PIO2;
    let n = (t + if t >= 0.0 { 0.5 } else { -0.5 }) as i64;
    let nf = n as f64;
    let r = x - nf * PIO2_1 - nf * PIO2_1T;
    let r2 = r * r;
    let s = r
        * (1.0
            + r2 * (-1.0 / 6.0
                + r2 * (1.0 / 120.0
                    + r2 * (-1.0 / 5040.0
                        + r2 * (1.0 / 362880.0
                            + r2 * (-1.0 / 39916800.0
                                + r2 * (1.0 / 6227020800.0
                                    + r2 * (-1.0 / 1307674368000.0))))))));
    let c = 1.0
        + r2 * (-1.0 / 2.0
            + r2 * (1.0 / 24.0
                + r2 * (-1.0 / 720.0
                    + r2 * (1.0 / 40320.0
                        + r2 * (-1.0 / 3628800.0
                            + r2 * (1.0 / 479001600.0
                                + r2 * (-1.0 / 87178291200.0)))))));
    match n & 3 {
        0 => (s, c),
        1 => (c, -s),
        2 => (-s, -c),
        _ => (-c, s),
    }
}

fn up(angle: f64) -> V2 {
    let (s, c) = sin_cos(angle);
    v(0.0 - s, c)
}

#[derive(Clone, Copy)]
struct Hit {
    gap: f64,
    n: V2,
    p: V2,
}

fn sphere(c: V2, r: f64, a: V2, b: V2, back: V2) -> Hit {
    let e = sub(b, a);
    let t = clamp(dot(sub(c, a), e) / high(dot(e, e), 1e-12), 0.0, 1.0);
    let p = along(a, e, t);
    let d = sub(c, p);
    let len = sqrt(dot(d, d));
    if len < 1e-9 {
        let l = sqrt(high(dot(e, e), 1e-12));
        let n = v(0.0 - e.y / l, e.x / l);
        let side = if dot(n, back) < 0.0 { -1.0 } else { 1.0 };
        return Hit { gap: 0.0 - r, n: v(n.x * side, n.y * side), p };
    }
    Hit { gap: len - r, n: v(d.x / len, d.y / len), p }
}

fn segments(t: &[f64]) -> impl Iterator<Item = (V2, V2)> + '_ {
    t.chunks_exact(4).map(|e| (v(e[0], e[1]), v(e[2], e[3])))
}

fn pierced(c: V2, u: V2, half: f64, r: f64, a: V2, b: V2) -> Option<Hit> {
    let e = sub(b, a);
    let det = cross(u, e);
    if det.abs() < 1e-9 {
        return None;
    }
    let s = cross(sub(a, c), e) / det;
    let k = cross(sub(a, c), u) / det;
    if s < 0.0 - half || s > half || k < 0.0 || k > 1.0 {
        return None;
    }
    let l = sqrt(dot(e, e));
    let n = v(0.0 - e.y / l, e.x / l);
    let tilt = dot(u, n);
    let below = if tilt > 0.0 { (s + half) * tilt } else { (s - half) * tilt };
    let above = tilt.abs() * 2.0 * half - below;
    let p = along(a, e, k);
    Some(if below <= above {
        Hit { gap: 0.0 - r - below, n, p }
    } else {
        Hit { gap: 0.0 - r - above, n: v(0.0 - n.x, 0.0 - n.y), p }
    })
}

fn capsule(c: V2, u: V2, half: f64, r: f64, a: V2, b: V2, margin: f64) -> Hit {
    if let Some(h) = pierced(c, u, half, r, a, b) {
        return h;
    }
    let top = along(c, u, half);
    let bottom = along(c, u, 0.0 - half);
    let h1 = sphere(top, r, a, b, sub(c, top));
    let h2 = sphere(bottom, r, a, b, sub(c, bottom));
    let mut best = if h1.gap < h2.gap { h1 } else { h2 };
    if h1.gap <= margin && h2.gap <= margin && dot(h1.n, h2.n) > 0.99 {
        best.p = v((h1.p.x + h2.p.x) / 2.0, (h1.p.y + h2.p.y) / 2.0);
        return best;
    }
    for q in [a, b] {
        let s = clamp(dot(sub(q, c), u), 0.0 - half, half);
        if s > 0.0 - half && s < half {
            let d = sub(along(c, u, s), q);
            let len = sqrt(dot(d, d));
            if len - r < best.gap && len > 1e-9 {
                best = Hit { gap: len - r, n: v(d.x / len, d.y / len), p: q };
            }
        }
    }
    best
}

fn near(c: V2, reach: f64, a: V2, b: V2) -> bool {
    low(a.x, b.x) <= c.x + reach
        && high(a.x, b.x) >= c.x - reach
        && low(a.y, b.y) <= c.y + reach
        && high(a.y, b.y) >= c.y - reach
}

fn clearance(s: &State, t: &[f64], torso: V2, tip: V2, u: V2, reach: f64) -> f64 {
    let mut best = reach;
    for (a, b) in segments(t) {
        if near(torso, s[S_HALF] + s[S_RADIUS] + reach, a, b) {
            best = low(best, capsule(torso, u, s[S_HALF], s[S_RADIUS], a, b, 0.0).gap);
        }
        if near(tip, s[S_RADIUS] + reach, a, b) {
            best = low(best, sphere(tip, s[S_RADIUS], a, b, u).gap);
        }
    }
    best
}

fn keep(s: &mut State, at: usize, h: Hit) {
    let n = s[at] as usize;
    let mut slot = n;
    if n == SLOTS {
        slot = 0;
        for k in 1..SLOTS {
            if s[at + 1 + k * CONTACT + 4] > s[at + 1 + slot * CONTACT + 4] {
                slot = k;
            }
        }
        if s[at + 1 + slot * CONTACT + 4] <= h.gap {
            return;
        }
    } else {
        s[at] = (n + 1) as f64;
    }
    let o = at + 1 + slot * CONTACT;
    s[o..o + CONTACT].copy_from_slice(&[h.n.x, h.n.y, h.p.x, h.p.y, h.gap]);
}

fn collide(s: &mut State, t: &[f64]) {
    s[S_CONTACTS] = 0.0;
    s[S_TIP_CONTACTS] = 0.0;
    let torso = v(s[X], s[Y]);
    let tip = v(s[TIP + X], s[TIP + Y]);
    let u = up(s[A]);
    let r = s[S_RADIUS];
    for (a, b) in segments(t) {
        if near(torso, s[S_HALF] + r + MARGIN, a, b) {
            let c = capsule(torso, u, s[S_HALF], r, a, b, MARGIN);
            if c.gap <= MARGIN {
                keep(s, S_CONTACTS, c);
            }
        }
        if near(tip, r + MARGIN, a, b) {
            let h = sphere(tip, r, a, b, u);
            if h.gap <= MARGIN {
                keep(s, S_TIP_CONTACTS, h);
            }
        }
    }
    for at in [S_CONTACTS, S_TIP_CONTACTS] {
        for k in 1..s[at] as usize {
            let a = at + 1;
            let b = at + 1 + k * CONTACT;
            if s[b + 4] < s[a + 4] {
                for f in 0..CONTACT {
                    s.swap(a + f, b + f);
                }
            }
        }
    }
}

fn push(s: &mut State, body: usize, im: f64, ii: f64, d: V2, r: V2, j: f64) {
    s[body + VX] += d.x * j * im;
    s[body + VY] += d.y * j * im;
    s[body + W] += (r.x * d.y - r.y * d.x) * j * ii;
}

fn speed(s: &State, body: usize, d: V2, r: V2) -> f64 {
    (s[body + VX] - s[body + W] * r.y) * d.x + (s[body + VY] + s[body + W] * r.x) * d.y
}

#[allow(clippy::too_many_arguments)]
fn contacts(s: &mut State, at: usize, body: usize, im: f64, ii: f64, mu: f64, dt: f64, acc: &mut [f64; 8]) {
    for k in 0..s[at] as usize {
        let o = at + 1 + k * CONTACT;
        let n = v(s[o], s[o + 1]);
        let r = v(s[o + 2] - s[body + X], s[o + 3] - s[body + Y]);
        let rn = r.x * n.y - r.y * n.x;
        let want = 0.0 - high(s[o + 4], 0.0) / dt;
        let was = acc[k * 2];
        acc[k * 2] = high(0.0, was - (speed(s, body, n, r) - want) / (im + rn * rn * ii));
        push(s, body, im, ii, n, r, acc[k * 2] - was);
        let q = v(0.0 - n.y, n.x);
        let rq = r.x * q.y - r.y * q.x;
        let slid = acc[k * 2 + 1];
        let cap = mu * acc[k * 2];
        acc[k * 2 + 1] = clamp(slid - speed(s, body, q, r) / (im + rq * rq * ii), 0.0 - cap, cap);
        push(s, body, im, ii, q, r, acc[k * 2 + 1] - slid);
    }
}

fn capsule_inertia(m: f64, half: f64, r: f64) -> f64 {
    let pi = core::f64::consts::PI;
    let rect = 4.0 * half * r;
    let disc = pi * r * r;
    let d = m / (rect + disc);
    d * rect * (4.0 * half * half + 4.0 * r * r) / 12.0
        + d * disc * (r * r / 2.0 + half * half + 8.0 * half * r / (3.0 * pi))
}

fn step(s: &mut State, t: &[f64]) {
    let dt = s[S_DT];
    collide(s, t);
    let im1 = 1.0 / s[S_MASS];
    let ii1 = 1.0 / capsule_inertia(s[S_MASS], s[S_HALF], s[S_RADIUS]);
    let ii2 = 2.0 / (s[S_TIP_MASS] * s[S_RADIUS] * s[S_RADIUS]);
    let held = s[S_PIVOT] != 0.0;
    let im2 = if held { 0.0 } else { 1.0 / s[S_TIP_MASS] };
    if !held {
        s[VY] += s[S_GRAVITY] * dt;
        s[TIP + VY] += s[S_GRAVITY] * dt;
    }
    let u = up(s[A]);
    let side = v(u.y, 0.0 - u.x);
    let gap = sub(v(s[X], s[Y]), v(s[TIP + X], s[TIP + Y]));
    let len = dot(gap, u);
    let soft = dt * s[S_STIFF] + s[S_DAMP];
    let cfm = 1.0 / high(dt * soft, 1e-12);
    let pull = (len - s[S_TARGET]) * s[S_STIFF] / high(soft, 1e-12);
    let zero = v(0.0, 0.0);
    let lever = v(0.0 - u.x * len, 0.0 - u.y * len);
    let mut spring = 0.0;
    let mut stop = 0.0;
    let mut acc1 = [0.0; 8];
    let mut acc2 = [0.0; 8];
    let axial = im1 + im2;
    for _ in 0..ITERATIONS {
        let rate = speed(s, 0, u, zero) - speed(s, TIP, u, zero);
        let was = spring;
        spring = was - (rate + pull + cfm * was) / (axial + cfm);
        push(s, 0, im1, ii1, u, zero, spring - was);
        push(s, TIP, im2, ii2, u, zero, was - spring);
        let rate = speed(s, 0, u, zero) - speed(s, TIP, u, zero);
        let held_at = stop;
        let lo = (s[S_LEN_MIN] - len) / dt;
        let hi = (s[S_LEN_MAX] - len) / dt;
        let free = held_at - rate / axial;
        stop = if free + lo / axial > 0.0 {
            free + lo / axial
        } else if free + hi / axial < 0.0 {
            free + hi / axial
        } else {
            0.0
        };
        push(s, 0, im1, ii1, u, zero, stop - held_at);
        push(s, TIP, im2, ii2, u, zero, held_at - stop);
        let twist = (s[W] - s[TIP + W]) / (ii1 + ii2);
        s[W] -= twist * ii1;
        s[TIP + W] += twist * ii2;
        let shear = speed(s, 0, side, lever) - speed(s, TIP, side, zero);
        let j = 0.0 - shear / (axial + len * len * ii1);
        push(s, 0, im1, ii1, side, lever, j);
        push(s, TIP, im2, ii2, side, zero, 0.0 - j);
        if held {
            s[TIP + VX] = 0.0;
            s[TIP + VY] = 0.0;
        } else {
            contacts(s, S_TIP_CONTACTS, TIP, im2, ii2, s[S_TIP_MU], dt, &mut acc2);
        }
        contacts(s, S_CONTACTS, 0, im1, ii1, s[S_MU], dt, &mut acc1);
    }
    advance(s, t, dt);
}

fn advance(s: &mut State, t: &[f64], dt: f64) {
    let airborne = s[S_PIVOT] == 0.0 && s[S_CONTACTS] == 0.0 && s[S_TIP_CONTACTS] == 0.0;
    let sag = if airborne { SAG * s[S_GRAVITY] * dt * dt } else { 0.0 };
    let d1 = v(s[VX] * dt, s[VY] * dt - sag);
    let d2 = v(s[TIP + VX] * dt, s[TIP + VY] * dt - sag);
    let turn = s[W] * dt;
    let c1 = v(s[X], s[Y]);
    let c2 = v(s[TIP + X], s[TIP + Y]);
    let far = sqrt(high(dot(d1, d1), dot(d2, d2))) + turn.abs() * (s[S_HALF] + s[S_RADIUS]);
    let mut f = 1.0;
    if far > s[S_RADIUS] / 4.0 {
        let start = clearance(s, t, c1, c2, up(s[A]), far + MARGIN);
        let floor = low(start, 0.0) - SLOP;
        if start < far {
            let blocked = |k: f64| {
                clearance(s, t, along(c1, d1, k), along(c2, d2, k), up(s[A] + turn * k), MARGIN) < floor
            };
            let parts = low(((far / (s[S_RADIUS] / 4.0)) as i64 as f64) + 1.0, MAX_SWEEP);
            let mut k = 1.0;
            while k <= parts {
                let pose = up(s[A] + turn * k / parts);
                if clearance(s, t, along(c1, d1, k / parts), along(c2, d2, k / parts), pose, MARGIN) < floor {
                    let mut safe = (k - 1.0) / parts;
                    let mut hit = k / parts;
                    for _ in 0..12 {
                        let m = (safe + hit) / 2.0;
                        if blocked(m) {
                            hit = m;
                        } else {
                            safe = m;
                        }
                    }
                    f = safe;
                    break;
                }
                k += 1.0;
            }
        }
    }
    s[X] += d1.x * f;
    s[Y] += d1.y * f;
    s[A] += turn * f;
    s[TIP + X] += d2.x * f;
    s[TIP + Y] += d2.y * f;
    s[TIP + A] = s[A];
    settle(s, t);
}

fn settle(s: &mut State, t: &[f64]) {
    let u = up(s[A]);
    let held = s[S_PIVOT] != 0.0;
    if held {
        s[TIP + X] = s[S_PIVOT_X];
        s[TIP + Y] = s[S_PIVOT_Y];
    }
    let gap = sub(v(s[X], s[Y]), v(s[TIP + X], s[TIP + Y]));
    let len = clamp(dot(gap, u), s[S_LEN_MIN], s[S_LEN_MAX]);
    let off = v(u.x * len - gap.x, u.y * len - gap.y);
    let mut share = if held { 1.0 } else { s[S_TIP_MASS] / (s[S_MASS] + s[S_TIP_MASS]) };
    if share < 1.0 {
        let d = v(0.0 - off.x * (1.0 - share), 0.0 - off.y * (1.0 - share));
        share = 1.0 - (1.0 - share) * tip_room(s, t, d);
    }
    s[X] += off.x * share;
    s[Y] += off.y * share;
    s[TIP + X] -= off.x * (1.0 - share);
    s[TIP + Y] -= off.y * (1.0 - share);
    if held {
        return;
    }
    for at in [S_CONTACTS, S_TIP_CONTACTS] {
        if s[at] > 0.0 && s[at + 5] < 0.0 - SLOP {
            shift(s, v(s[at + 1], s[at + 2]), (0.0 - SLOP - s[at + 5]) * 0.2);
        }
    }
    for _ in 0..4 {
        let h = deepest(s, t);
        if h.gap >= 0.0 - MAX_DEPTH {
            return;
        }
        shift(s, h.n, 0.0 - MAX_DEPTH - h.gap);
    }
}

fn tip_room(s: &State, t: &[f64], d: V2) -> f64 {
    let tip = v(s[TIP + X], s[TIP + Y]);
    let mut k = 0.0;
    while k < 1.0 {
        if tip_gap(s, t, along(tip, d, k + 0.125)) < 0.0 - SLOP {
            return k;
        }
        k += 0.125;
    }
    1.0
}

fn tip_gap(s: &State, t: &[f64], tip: V2) -> f64 {
    let mut best = 0.0;
    for (a, b) in segments(t) {
        if near(tip, s[S_RADIUS], a, b) {
            best = low(best, sphere(tip, s[S_RADIUS], a, b, tip).gap);
        }
    }
    best
}

fn shift(s: &mut State, d: V2, by: f64) {
    s[X] += d.x * by;
    s[Y] += d.y * by;
    s[TIP + X] += d.x * by;
    s[TIP + Y] += d.y * by;
}

fn deepest(s: &State, t: &[f64]) -> Hit {
    let torso = v(s[X], s[Y]);
    let tip = v(s[TIP + X], s[TIP + Y]);
    let u = up(s[A]);
    let r = s[S_RADIUS];
    let mut best = Hit { gap: 0.0, n: u, p: tip };
    for (a, b) in segments(t) {
        if near(torso, s[S_HALF] + r, a, b) {
            let h = capsule(torso, u, s[S_HALF], r, a, b, 0.0);
            if h.gap < best.gap {
                best = h;
            }
        }
        if near(tip, r, a, b) {
            let h = sphere(tip, r, a, b, u);
            if h.gap < best.gap {
                best = h;
            }
        }
    }
    best
}

fn is_blocked(s: &State, t: &[f64], c: V2, angle: f64) -> bool {
    let u = up(angle);
    segments(t).any(|(a, b)| {
        near(c, s[S_HALF] + s[S_RADIUS] + MARGIN, a, b)
            && capsule(c, u, s[S_HALF], s[S_RADIUS], a, b, MARGIN).gap <= MARGIN
    })
}

#[cfg(target_arch = "wasm32")]
mod ffi {
    use super::{is_blocked, step, v};
    use core::slice::{from_raw_parts, from_raw_parts_mut};

    #[panic_handler]
    fn panic(_: &core::panic::PanicInfo) -> ! {
        core::arch::wasm32::unreachable()
    }

    /// Hands out fresh pages; the caller allocates once per instance.
    #[unsafe(no_mangle)]
    extern "C" fn pogo_alloc(size: usize, _align: usize) -> usize {
        match core::arch::wasm32::memory_grow(0, size.div_ceil(65536)) {
            usize::MAX => 0,
            page => page * 65536,
        }
    }

    /// # Safety
    /// Both pointers must cover the given number of `f64`s and must not overlap.
    #[unsafe(no_mangle)]
    unsafe extern "C" fn pogo_step(s: *mut f64, s_len: usize, t: *const f64, t_len: usize) {
        let (s, t) = unsafe { (from_raw_parts_mut(s, s_len), from_raw_parts(t, t_len)) };
        step(s, t);
    }

    /// # Safety
    /// See `pogo_step`.
    #[unsafe(no_mangle)]
    unsafe extern "C" fn pogo_blocked(s: *mut f64, s_len: usize, t: *const f64, t_len: usize, x: f64, y: f64, angle: f64) -> u32 {
        let (s, t) = unsafe { (from_raw_parts_mut(s, s_len), from_raw_parts(t, t_len)) };
        is_blocked(s, t, v(x, y), angle) as u32
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const GROUND: [f64; 4] = [-5.0, 0.0, 5.0, 0.0];

    fn rig(y: f64) -> [f64; S_SIZE] {
        let mut s = [0.0; S_SIZE];
        s[Y] = y + 0.46;
        s[TIP + Y] = y;
        s[S_TARGET..S_TARGET + 3].copy_from_slice(&[0.46, 60.0, 6.0]);
        s[S_GRAVITY..=S_TIP_MU].copy_from_slice(&[-8.678, 1.0 / 240.0, 0.24, 0.46, 0.05, 0.17, 1.0, 0.15, 0.475, 0.275]);
        s
    }

    #[test]
    fn falls_like_a_free_body() {
        let mut s = rig(10.0);
        for _ in 0..240 {
            step(&mut s, &[]);
        }
        assert!((s[VY] + 8.678).abs() < 1e-9);
        assert!((s[Y] - s[TIP + Y] - 0.46).abs() < 1e-9);
    }

    #[test]
    fn a_tilted_spinning_crash_never_buries_the_tip() {
        for speed in [10.0, 40.0, 90.0] {
            for tilt in [-1.2, -0.6, 0.6, 1.2] {
                let mut s = rig(0.8);
                let u = up(tilt);
                (s[A], s[TIP + A]) = (tilt, tilt);
                (s[X], s[Y]) = (u.x * 0.46, 0.8 + u.y * 0.46);
                (s[VY], s[TIP + VY]) = (-speed, -speed);
                (s[W], s[TIP + W]) = (-8.7, -8.7);
                for _ in 0..60 {
                    step(&mut s, &GROUND);
                    assert!(s[TIP + Y] > 0.035);
                }
            }
        }
    }

    #[test]
    fn an_absurd_speed_still_finishes_the_step() {
        for speed in [1e12, -1e12] {
            let mut s = rig(0.04);
            (s[VY], s[TIP + VY]) = (speed, speed);
            step(&mut s, &GROUND);
            assert!(s[TIP + Y].abs() < 1e11);
        }
    }

    #[test]
    fn a_fast_fall_lands_instead_of_tunnelling() {
        let mut s = rig(1.0);
        (s[VY], s[TIP + VY]) = (-90.0, -90.0);
        let mut touched = false;
        for _ in 0..60 {
            step(&mut s, &GROUND);
            touched |= s[S_TIP_CONTACTS] > 0.0;
            assert!(s[TIP + Y] > 0.03);
        }
        assert!(touched);
    }
}

#[cfg(test)]
mod trig_accuracy {
    use super::sin_cos;
    #[test]
    fn accuracy() {
        for range in [1.0f64, 10.0, 1000.0, 100000.0] {
            let mut max_s = 0.0f64;
            let mut max_c = 0.0f64;
            let steps = 400000i64;
            for i in -steps..=steps {
                let x = i as f64 / steps as f64 * range;
                let (s, c) = sin_cos(x);
                max_s = max_s.max((s - x.sin()).abs());
                max_c = max_c.max((c - x.cos()).abs());
            }
            println!("range {range}: max err sin {max_s:e} cos {max_c:e}");
        }
    }
}
#[cfg(test)]
mod dbg_t {
    use super::sin_cos;
    #[test]
    fn dbg() {
        for x in [0.1f64, 0.5, 0.78, 0.79, 1.0, 2.0, 3.0, -0.8, 1000.0] { let (s,c)=sin_cos(x); println!("x={x} s={s:.17} ref={:.17} err={:e} c={c:.17} refc={:.17} errc={:e}", x.sin(), (s-x.sin()).abs(), x.cos(), (c-x.cos()).abs()); }
    }
}
