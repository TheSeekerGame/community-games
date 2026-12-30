// The colour an animal has when one meets it: its own (essence/ecology.js), kept apart from the ground it stands on and neither too dark nor too light.
// Apart from the plan of its body, so that its name (essence/names.js) can be true without growing it.
import { mix, shift, hex, toLab } from '../core/color.js';

export function coatOf(spec, world) {
  if (spec.livery) { const u = ((spec.seed >>> 7) % 97) / 97 - 0.5; return shift(spec.colors.body, { l: u * 0.07, h: u * 0.22 }); }
  const p = world?.pal, c = spec.colors, L = toLab(c.body)[0]; let body = c.body;
  if (p && spec.medium === 'ground') { const g = toLab(p.g1)[0]; if (Math.abs(L - g) < 0.08) body = shift(body, { l: L < g ? -(0.09 - (g - L)) : -0.12 }); }
  if (spec.singular) body = mix(shift(body, { c: 0.5 }), hex('#D3D9DC'), 0.62);                    // the one: pale, as if lit from inside
  if (spec.medium === 'water') body = shift(body, { l: -0.1, c: 0.9 });
  const lb = toLab(body)[0], big = spec.role === 'giant' || spec.role === 'leviathan', lo = big ? 0.24 : 0.28, hi = big ? 0.46 : spec.medium === 'water' ? 0.42 : spec.singular ? 0.8 : 0.66; return shift(body, { l: lb < lo ? lo - lb : lb > hi ? hi - lb : 0, c: big ? 0.6 : 0.78 });
}
