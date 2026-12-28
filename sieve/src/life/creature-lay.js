// The body of a species as plain shapes: its plan, and its skin in two levels of detail. No materials here, so that a worker can do it
// (planet/worker.js): a skin takes long enough to be felt, and it is needed while the ship comes down.
import { Skin } from './creature-mesh.js';
import { groundPlan } from './creature-plan.js';
import { growParts, skinGround } from './creature-parts.js';
import '../beasts/gear.js';
import { ownPlan, layOwn } from '../beasts/bodies/kit.js';
import '../beasts/bodies/all.js';
import { drifterPlan, flyerPlan, fishPlan } from './creature-float.js';

export const planOf = (spec, world) => (spec.body?.plan ? ownPlan : spec.role === 'drifter' ? drifterPlan : spec.role === 'flyer' ? flyerPlan : spec.role === 'fish' || spec.role === 'leviathan' ? fishPlan : (s, w) => growParts(groundPlan(s, w)))(spec, world);
export const lay = (X, low) => { const S = new Skin(low ? (X.crit ? .36 : .5) : X.crit ? .52 : X.kind === 'fish' ? .7 : 1, low); if (X.own) layOwn(X, S); else if (X.kind === 'drift' || X.kind === 'fly' || X.kind === 'fish' || X.kind === 'leviathan') for (const f of X.parts) f(S); else skinGround(X, S); return S.build(); };
export const skins = (spec, world) => { const X = planOf(spec, world); return [lay(X, false), lay(X, true)]; };
