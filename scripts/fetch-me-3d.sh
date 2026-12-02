#!/bin/bash
# 2 Dec 2026: pulls 39's 3D model into UNMADE. me-3d*.glb = the REAL 39 (from his photo sheet, Meshy ultra, rigged, 1.78 m);
# me-3d-hoodie*.glb = the earlier model from the hologram video (kept as a spare).
# Run on the Mac:  bash ~/Downloads/ELCEREBRO/scripts/fetch-me-3d.sh   then hard-refresh the stage.
set -e
D="$HOME/Downloads/ELCEREBRO/vendor/env/unmade-tex/hologram"; mkdir -p "$D"
B="https://d8j0ntlcm91z4.cloudfront.net/user_3BzR114bDZdP3ZI6EO3ddxkdHQp"
get() { echo "  $2"; curl -fL --retry 2 -o "$D/$2.part" "$B/$1" && mv "$D/$2.part" "$D/$2"; }
echo "Downloading 6 files (about 80 MB) to $D"
get hf_20261202_123251_707b7b5b-cdba-476b-909e-d6fe8f6694a8.glb me-3d.glb
get hf_20261202_124120_5bc31f03-d85c-4c95-8d45-6a7f1c53eb07.glb me-3d-chat.glb
get hf_20261202_124121_fa2d14f9-621d-474f-907e-bc00f0059a5c.glb me-3d-walk.glb
get hf_20261202_121804_423ec48c-45fa-4734-9406-76e0c6879cff.glb me-3d-hoodie.glb
get hf_20261202_122658_9ef92768-7a60-4e2f-989f-419208373ac0.glb me-3d-hoodie-chat.glb
get hf_20261202_122659_6a7de189-d9bd-4282-82c3-b19a39bb4831.glb me-3d-hoodie-walk.glb
ls -la "$D"/me-3d*.glb
echo "Done. Hard-refresh the stage (Cmd+Shift+R) and enter UNMADE."
