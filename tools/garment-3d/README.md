# Photo → 3D hoodie

Turns one photo showing the front and back side by side into a hollow, textured GLB.
Result used by the site: `public/models/fraternite-de-sang.glb`.

1. `build.py` (numpy, scipy, pillow, scikit-image): outline from `src.jpg` → mesh + textures; prints are redrawn sharp.
2. `dump.py` → raw arrays, then `glb.mjs` (gltf-transform, meshoptimizer, sharp) → `hoodie.glb`.
3. `view.html?a=0,90,180` renders turnarounds and the product images.

Crop offsets, seam, hood opening and pocket coordinates in `build.py` belong to this photo.

`oculus-tee/`: the same pipeline for a T-shirt shot in two photos; run `look.py` (outlines), `build.py`, then `tee_glb.mjs`.
