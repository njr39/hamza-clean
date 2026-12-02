# Environment identity rule (Banna, 2 Dec 2026, Tarek's order)
Source of truth: wsSigTable() in src/js/52-ws-chroma.js, mirrored in world.json `chroma`. Every world has ONE row: colour + tether style + weight.

| Axis | Rule |
|---|---|
| Colour | One hue family per world, never shared with a live world. Min distance CIELAB dE >= 30 to every other row. Allowed families: coral, rose, ice-cyan, teal, ice-white, light cobalt, steel. Banned: gold, brown, bright green, royal blue, purple. Amber is the Core and "waiting on 39" only; red is "stopped" only. |
| Tether shape | One shader style 0-7 (03-shaders.js uStyle), never shared. 0 plain, 1 pulse+rim, 2 SOP dashes, 3 data packets, 4 hue-shift rope, 5 helix, 6 beaded wave, 7 crystalline. All eight are taken: the ninth world needs a new style branch in the fibre shader first. |
| Weight and glow | w = route radius (.04 hairline to .095 rope), hw = halo radius, hg = halo gain. Wide soft halo = ambient/social worlds, hairline = precise/archival. |
| Text | Labels stay stage-white on obsidian; core colour is never used for body text. Rim colour (light) is the only tint allowed behind text. |
| New world | Add one row to wsSigTable and one `chroma` block in world.json, run the pairwise dE check, pick the lowest unused style. Locked: elbatron-talent keeps its own palette and plain cobalt filament. |
