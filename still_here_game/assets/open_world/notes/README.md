# Still Here — Open-World 3D Environment Assets (V1 + V2 Quality Pass)

**Status:** Review-only pending user visual approval. Nothing in this directory has been added to `/workspace/still_here/game/` or deployed.

## Folder Structure
- `v2/glbs/` — **17 revised quality-pass GLBs** superseding v1 pass walls, climbable ledges, trees (matched decimated LOD1s + fixed dark gnarled moor tree), and kitbashed ruins/landmarks.
- `v2/previews/` — **9 revised portrait previews** with **readable moonlit night lighting** across every category, including dedicated 9:16 narrow mountain-pass corridor views (`pass_corridor_{day,night}_9x16.png`) and the 6-species animated animals sheet.
- `animals/` — **6 rigged, animated dark-fantasy animal GLBs** (Horse, Cow, Stag, Deer, Wolf, Moorland Hound; 12–13 animations each; Quaternius CC0), included per the user's Dec 18 2:20 AM PT request relayed by Prime.
- `glbs/` & `previews/` — Original **v1** batch preserved untouched.
- `textures/jpg/` & `textures/ktx2/` — **32 CC0 PBR texture sets (96 maps)** sized for iPhone Safari (512px / 1024px).
- `ASSET_LIST.md`, `TEXTURE_SOURCES.md`, `manifest.json` — Updated for v2 and animals.

## Verification & Scope Notes
- **Zero WebGL Errors:** All 52 rendered assets (v1 unchanged + 17 v2 revised + 6 animated animals) loaded and rendered in Three.js r170 (`GLTFLoader`, headless Chrome WebGL2) with **0 console/WebGL errors**.
- **Distant Skybox Trees Deferred:** Per the user's 2:29 AM PT update, no distant-skybox-to-real-tree transition system or loader logic was built; tree LOD1s are provided purely as matched visual assets for review.
- **Open Travel vs Sealed Passes:** `sealed_pass_barrier.glb` is used strictly for post-60 sealed passes (**Ulgrath Pass** in Z1 and **The Sea Road / Choked Arch** in Z9), never for North Pass, Salt Pass, or Ice-Break Road.
