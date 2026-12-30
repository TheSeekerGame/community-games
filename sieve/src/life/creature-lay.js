// The body of a species as plain shapes: its plan, and its skin in two levels of detail. No materials here, so that a worker can do it
// (planet/worker.js): a skin takes long enough to be felt, and it is needed while the ship comes down.
import { Skin } from './creature-mesh.js';
import { groundPlan } from './creature-plan.js';
import { growParts, skinGround } from './creature-parts.js';
import '../beasts/gear.js';
import { ownPlan, layOwn } from '../beasts/bodies/kit.js';
import '../beasts/bodies/all.js';
import { meekPlan } from './meek.js';
import './kindred.js';
import { drifterPlan, flyerPlan, fishPlan } from './creature-float.js';
import { deepPlan } from './deep.js';
import { graft, dress } from '../beasts/graft.js';

const plain = (spec, world) => (spec.body?.plan ? ownPlan : spec.meek ? meekPlan : spec.role === 'drifter' ? drifterPlan : spec.role === 'flyer' ? flyerPlan : spec.role === 'fish' ? deepPlan : spec.role === 'leviathan' ? fishPlan : (s, w) => growParts(groundPlan(s, w)))(spec, world);
// spec.clan: what all enemies of one world have in common is done to whatever body this is (beasts/graft.js)
export const planOf = (spec, world) => { const X = plain(spec, world); return spec.clan ? graft(X, raw) : X; };
// S.fine: threads and legs that do not break up far away. Not for beasts, who keep the skins they had
const raw = (X, low) => { const S = new Skin(low ? (X.crit ? .36 : .5) : X.crit ? .52 : X.kind === 'fish' ? .7 : 1, low); S.fine = !X.spec.body && !X.hide; if (X.own) layOwn(X, S); else if (X.kind === 'drift' || X.kind === 'fly' || X.kind === 'fish' || X.kind === 'leviathan') for (const f of X.parts) f(S); else skinGround(X, S); return S; };
export const lay = (X, low) => { if (X.ops && low && !X.planted) lay(X, false); /* what grows on it is placed on the full skin */ const S = raw(X, low); return (X.ops ? dress(X, S) : S).build(); };
export const skins = (spec, world) => { const X = planOf(spec, world); return [lay(X, false), lay(X, true)]; };
