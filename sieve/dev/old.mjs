// import './old.mjs' as the first line of a test that asks how life, sound or caves work by themselves: it takes its worlds from generation 0, where every planet has some.
// Since generation 1 (universe/types.js) most planets are dead, and one taken at random has nothing to look at
import { GEN } from '../src/universe/types.js';
GEN.now = GEN.home = 0;
