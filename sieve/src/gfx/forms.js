// The plain bodies that models are put together from, each at a place of its own: for furniture, machines, tools, ruins. b is a mesher (kit.js), its transform comes back as it was.
//   box(b, x, y, z, w, h, d, c, mat, bevel, edge)      its middle at x y z; edge: a colour for the cut corners
//   ball(b, x, y, z, r, c, mat, o)                     o: what kit.js ball takes, { detail, warp, color }
//   rod(b, p, q, r, c, mat, sides)                     a straight one from p to q; r may be [at p, at q]
export const box = (b, x, y, z, w, h, d, c, mat, bevel = 0, edge = null) => b.at(x, y, z).paint(c, mat).box(w, h, d, { center: true, bevel, edge }).pop();
export const ball = (b, x, y, z, r, c, mat, o) => b.at(x, y, z).paint(c, mat).ball(r, o).pop();
export const rod = (b, p, q, r, c, mat, sides = 6) => b.paint(c, mat).tube([p, q], r, { sides });
