// Builds a whole character in a pose: skeleton → shaded parts → outline → painter.
import { Grid } from '../vendor/pixelfx/critters-lib.js'
import { mix } from '../vendor/pixelfx/index.js'
import { INK, WHITE, H, s3, block, capsule, limb, ik, ball, outlineFn } from './kit.js'

const DEG = Math.PI / 180

// Pose: screen space, feet at (0,0), y up negative, facing +x, in units of a medium character (k = 1).
export const POSE = {
  x: 0, y: 0, face: 1, lean: 0, crouch: 0, lift: 0, tilt: 0,
  nh: [9, -37], fh: [-8, -38], nf: [5, 0], ff: [-6, 0], // near/far hand, near/far foot
  weapon: 0, // weapon angle offset (deg) from the forearm
  eyes: 'open', lid: 0, look: [0.4, 0], mouth: 'smile',
  flash: 0, squash: 0, t: 0, wing: 0.3, jaw: 0, reach: 0,
}

// Joints from a pose. k scales the whole skeleton.
export function joints(spec, P) {
  const k = spec.k, S = spec.skel
  const hip = [P.lean * 0.15, -(S.hip * k) + P.crouch * k]
  const lr = P.lean * DEG
  const chest = [hip[0] + Math.sin(lr) * S.torso * k, hip[1] - Math.cos(lr) * S.torso * k]
  const neck = [chest[0] + Math.sin(lr) * 3 * k, chest[1] - 3 * k]
  const tr = (P.lean * 0.6 + P.tilt) * DEG
  const head = [neck[0] + Math.sin(tr) * S.headUp * k + S.headFwd * k, neck[1] - Math.cos(tr) * S.headUp * k]
  const sc = (v) => [v[0] * k, v[1] * k + P.crouch * k * 0.3]
  return { k, hip, chest, neck, head, tr,
    shN: [chest[0] + S.shX * k, chest[1] + 3 * k], shF: [chest[0] - S.shX * k, chest[1] + 3 * k],
    hpN: [hip[0] + 2 * k, hip[1]], hpF: [hip[0] - 3 * k, hip[1]],
    nh: sc(P.nh), fh: sc(P.fh), nf: [P.nf[0] * k, P.nf[1]], ff: [P.ff[0] * k, P.ff[1]] }
}

function legDraw(g, spec, hipPt, foot, R, dark, J) {
  const k = J.k, S = spec.skel, { elbow: knee, end } = ik(hipPt, foot, S.thigh * k, S.shin * k, -1)
  const r = S.legR * k
  limb(g, hipPt, knee, r * 1.15, r, R, R.length - 2 - dark)
  limb(g, knee, end, r, r * 0.85, R, R.length - 2 - dark)
  const F = spec.feet ?? spec.mat.boot
  block(g, end[0] + 2.5 * k, end[1] - 2.2 * k, 5 * k, 2.6 * k, 2.4, (u, v) => s3(F, F.length - 1.6 - dark - u * 0.5 - v * 1.2))
}

function armDraw(g, spec, sh, hand, R, dark, J, near, P) {
  const k = J.k, S = spec.skel, { elbow, end } = ik(sh, hand, S.upper * k, S.fore * k, 1)
  const r = S.armR * k
  limb(g, sh, elbow, r * 1.1, r, R, R.length - 2 - dark)
  limb(g, elbow, end, r, r * 0.9, spec.mat.sleeve2 ?? R, R.length - 2 - dark)
  const ang = Math.atan2(end[1] - elbow[1], end[0] - elbow[0])
  if (near && spec.weapon) spec.weapon(g, end, ang + (P.weapon ?? 0) * DEG, spec, J, P)
  const Hn = spec.mat.hand ?? spec.mat.skin
  ball(g, end[0], end[1], r * 1.25, r * 1.2, Hn, Hn.length - 1.5 - dark)
  return { elbow, end, ang }
}

// Draw one humanoid into grids; returns nothing, grids are filled.
function humanoid(gb, ga, spec, P) {
  const J = joints(spec, P), M = spec.mat
  spec.behind?.(gb, J, P, spec)
  legDraw(gb, spec, J.hpF, J.ff, M.leg, 1, J)
  armDraw(gb, spec, J.shF, J.fh, M.sleeve, 1, J, false, P)
  spec.back?.(gb, J, P, spec)
  spec.torso(gb, J, P, spec)
  legDraw(gb, spec, J.hpN, J.nf, M.leg, 0, J)
  spec.overLegs?.(gb, J, P, spec)
  spec.head(gb, J, P, spec)
  armDraw(ga, spec, J.shN, J.nh, M.sleeve, 0, J, true, P)
  spec.front?.(ga, J, P, spec)
}

// Put a character on the painter. variant picks the palette (0 classic, 1 dusk, 2 neon).
export function drawCharacter(p, spec, pose = {}) {
  const P = { ...POSE, ...pose }
  const box = spec.box ?? [-70, -150, 140, 160]
  const gb = new Grid(box[0], box[1], box[2], box[3]), ga = new Grid(box[0], box[1], box[2], box[3])
  if (spec.custom) spec.custom(gb, ga, P, spec)
  else humanoid(gb, ga, spec, P)
  const soft = spec.mat.soft ?? mix(INK, spec.mat.outline ?? H('#6a5a7a'), 0.45)
  gb.outline(outlineFn(soft))
  ga.outline(outlineFn(soft))
  // near arm over the body
  for (let i = 0; i < ga.c.length; i++) if (ga.c[i]) { gb.c[i] = ga.c[i]; gb.a[i] = ga.a[i] }
  if (P.flash) gb.recolor((x, y, c) => (P.flash > 1 ? mix(c, H('#ff3a3a'), 0.6) : mix(c, WHITE, Math.min(1, P.flash))))
  const sq = P.squash ?? 0
  const fx = P.face < 0 ? -1 : 1
  for (let j = 0; j < gb.h; j++) for (let i = 0; i < gb.w; i++) {
    const c = gb.c[j * gb.w + i]
    if (!c) continue
    const lx = gb.x0 + i, ly = gb.y0 + j
    const X = P.x + fx * lx + (fx < 0 ? -1 : 0), Y = P.y - (P.lift ?? 0) + ly * (1 - sq * 0.25)
    p.dot(X, Y, c, 1)
    if (sq < 0 && j % Math.max(2, Math.round(4 / -sq)) === 0) p.dot(X, Y - 1, c, 1)
  }
}

// Ground shadow under a character.
export function shadowUnder(p, x, y, w, lift = 0) {
  const k = Math.max(0.35, 1 - lift / 80)
  p.ellipse(x, y + 1, w * k, Math.max(1.5, 3 * k), H('#0c0812'), 0.45)
}
