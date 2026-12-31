// The sky of Stillwood: one ash-white ceiling, dust that falls straight down, and no sound of leaves. The first bed is the ground itself, the second air that goes through bare trunks
export function sky(w, base) {
  base.cloud = 0; base.fall = 'ash'; base.high = 0; base.sheet = 0; base.ring = base.ring2 = base.pillar = base.bow = 0; base.starEach = Math.max(base.starEach, 200); base.starRun = 1;
  base.sound = { beds: [{ noise: 'brown', hz: 64, q: 1.2, gain: 0.1, wind: 0, sway: 0.1, when: null }, { noise: 'pink', hz: 310, q: 5, gain: 0.05, wind: 0.5, sway: 0.7, when: null }] }; return base;
}
