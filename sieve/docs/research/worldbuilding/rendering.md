# Rendering tricks that fit

Budget: 60 frames a second on a built-in graphics chip, under 250 draw calls and 350 thousand triangles. The picture is about 400 lines high with dithering. That helps: a per-pixel trick covers perhaps a seventh of the pixels of full HD. It also means very fine detail is wasted.

Costs quoted from papers are for other machines. Always time it here.

## Light from behind: ice, salt, crystal
**What.** Thin or cloudy things glow when the light is behind them. A cheap trick adds light when you look *towards* the sun through the surface, bent a little by the way the surface faces, times how thin it is.
**Why.** The strongest sign that something is ice and not blue stone.
**Here.** One dot product and a power, plus a guess for thickness: thin at edges and ridges, thick inside. **Cost.** Almost nothing. **Effort.** Small. **Where.** Underglass ridges, Saltern rims, Geode crystals, leaves.
**Source.** [Zucconi on fast light-through](https://www.alanzucconi.com/2017/08/30/fast-subsurface-scattering-1/), after Barré-Brisebois and Bouchard.

## Looking into ice
**What.** Move the texture with the view angle so that it seems to lie below the surface (*parallax*). An Unreal example repeats this 24 times for cloudy depth, with a mask for cracks.
**Here.** 24 is too many. Two or three *separate* layers, each a crack pattern at its own depth, look clean and suit the low resolution. They fade with depth and turn bluer. Add light from behind at the cracks. **Cost.** One lookup per layer. The spec's limit is 1 ms. **Effort.** Medium. **Where.** Underglass.
**Watch.** Cracks need even widths. See [true distance to a border](terrain.md#true-distance-to-a-border). A texture can hold it ready-made.
**Source.** [Cracked ice](https://80.lv/articles/how-to-build-cracked-ice-in-material-editor/).

## Sand that glitters
**What.** Journey's sand: more contrast in the light, a bright rim, a broad shine as on water, single sparkling grains, ripples that change with slope.
**Here.** Take rim, broad shine and grains. Grains: a random direction per small cell, lit when it lines up. At 400 lines one grain is a whole pixel, so use few and fade them with distance. **Cost.** One lookup. **Effort.** Small. **Where.** Blackwell, Saltern, snow. A different grain colour per type.
**Sources.** [Journey sand](https://www.alanzucconi.com/2019/10/08/journey-sand-shader-1/). An exact method for [glints](https://arxiv.org/pdf/2306.05051) exists; it is more than we need.

## Hiding repeats
**What.** Cut the ground into hexagons, give each its own shift of the texture, blend at the edges. Repeats vanish.
**Here.** Only for baked patterns such as reaction-diffusion. The present ground uses 3D noise and hardly needs it. **Cost.** Three lookups instead of one. **Effort.** Small. **Source.** [Mikkelsen, 2022](https://jcgt.org/published/0011/03/05/paper-lowres.pdf).

## Textures on steep walls
**What.** *Triplanar* mapping projects from three sides and blends. *Biplanar* uses only the two that matter.
**Here.** Only if baked patterns must go on cliffs or cave walls. **Cost.** Two lookups. **Effort.** Small. **Source.** [Quilez, biplanar](https://iquilezles.org/articles/biplanar/).

## Fog
**What.** The full method cuts the view into about 160 × 90 × 64 boxes and lights each. It took about 1.1 ms on the consoles of 2014, with a kind of program (compute shaders) that WebGL lacks.
**Here.** Does not fit. We have height fog as a formula. Extend it: a second layer with its own top and slow waves on it. For Lowtide the fog *sea* needs a visible upper face: a soft shell that fades where it meets ground. **Cost.** Under 0.3 ms (guess). **Effort.** Medium. **Where.** Lowtide, Husk's rifts.
**Sources.** [Wronski's slides](https://bartwronski.com/wp-content/uploads/2014/08/bwronski_volumetric_fog_siggraph2014.pdf), [Quilez on fog](https://iquilezles.org/articles/fog/).

## Clouds
**What.** Horizon's clouds are marched through 3D noise. At first this took about 20 ms. Updating one pixel in 16 per frame brought it to about 2 ms.
**Here.** Does not fit, and the dithered look would show the update pattern. Keep flat clouds. Give them depth with one extra lookup towards the sun: darker where cloud lies that way. **Cost.** One lookup. **Effort.** Small.
**Source.** [Talk listing and slides](https://advances.realtimerendering.com/s2015/index.html).

## Sky
**What.** A sky from small lookup tables took 0.31 ms at 1280 × 720 in the paper's test. It handles changing air and views from space.
**Here.** We already have a one-pass sky with a similar idea for light scattered many times. Change only if odd air looks wrong: green, thick or very dusty. **Effort.** Large. **Source.** [Hillaire, 2020](https://sebh.github.io/publications/egsr2020.pdf).

## Rays in the picture (screen-space tracing)
**What.** Follow a ray through what is already drawn, for reflections. Only what is on screen can be reflected.
**Here.** 25 steps took 5 to 6 ms at full HD on a small 2012 laptop chip. At our size perhaps a quarter of that (guess). Use it for *one* thing at a time: still black residue, a salt flat after rain. Otherwise use the sky colour. **Effort.** Medium. **Where.** Blackwell's pools.
**Sources.** [McGuire and Mara](https://jcgt.org/published/0003/04/04/paper.pdf), [blog with code](https://casual-effects.blogspot.com/2014/08/screen-space-ray-tracing.html), BSD 2-Clause.

## Things that flow
**What.** Slide a texture along a direction, reset it, and hide the reset behind a second copy half a beat later.
**Here.** Lava, residue, dust falls and fog. Take the direction from the slope or along the cave's way, so no flow map is needed. **Cost.** Two lookups. **Effort.** Small. **Where.** Fire Roads, Silent Falls, Dustsea's cliffs. **Source.** [Flow and distortion](https://catlikecoding.com/unity/tutorials/flow/texture-distortion/).

## Dots that stay on things
**What.** Dither dots usually stick to the screen and seem to swim when you move. Dither3D fixes them to surfaces and keeps their size on screen.
**Here.** It needs surface coordinates everywhere, which the noise ground lacks. An experiment for props or caves, not a plan. **Effort.** Large. **Source.** [Dither3D](https://github.com/runevision/Dither3D), MPL-2.0.

## Far trees as pictures (impostors)
**What.** Draw a tree once from many sides into one texture and show a flat card far away. Own knowledge; no source could be opened.
**Here.** Far forest is already drawn as raised, coloured ground. That is cheaper and fits the style. At 400 lines a 60-triangle version of a lone giant does the same job. **Skip.**
