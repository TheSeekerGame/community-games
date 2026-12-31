// The grounds of the types (src/types/<id>/skin.js): pieces of shader that ground.js puts into its own, each behind its #ifdef. A world compiles only its own.
import { skin as tally } from '../types/tally/skin.js';
import { skin as blackwell } from '../types/blackwell/skin.js';
import { skin as stillwood } from '../types/stillwood/skin.js';
import { skin as underglass } from '../types/underglass/skin.js';
const SKINS = { tally, blackwell, stillwood, underglass };
export const skinOf = (w) => SKINS[w.land.own?.kind] || null;
const behind = (S, code) => (code ? `\n#ifdef ${S.define}\n${code}\n#endif\n` : '');
// text: the fragment shader of the ground. pars go before main(), frag where what lies on the ground is decided, after() last of all, on the finished light in c
export function dressed(text, S) {
  const put = (at, code, from = 'before') => { if (!text.includes(at)) throw new Error(`ground.js has no place for a skin: ${at}`); text = text.replace(at, () => (from === 'before' ? code + at : at + code)); };
  put('void main(){', behind(S, `${S.pars || ''}\nvec3 lum = vec3(0.0);`)); put('alb *= 1.0 + clamp(hill * 3.0, -0.45, 0.35)', behind(S, `{ float mark = vG.y;\n${S.frag || ''}\n}`));
  put('float v = uSkin > 0.5 ? 0.0 : vG.y;', behind(S, `c += lum; { float mark = vG.y;\n${S.after || ''}\n}`)); return text.replace('float v = uSkin > 0.5 ? 0.0 : vG.y;', 'float v = 0.0;');      /* vG.y is the mark here, not the light of dark worlds */
}
