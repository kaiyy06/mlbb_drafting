# Overlay assets

Put your own hero artwork here. These folders are ignored by git: hero art
belongs to Moonton, so it is never committed to this repository.

| Folder | Files | Used for |
|---|---|---|
| `models/` | `<hero-id>.glb` | 3D model shown on the pick card when the hero locks in |
| `portraits/` | `<hero-id>.webp` (or `.png`, `.jpg`, `.avif`) | Ban slots, and pick cards when there is no model or 3D is off |
| `logos/` | any name, e.g. `fcon.png` | Team logos; set the team's logo URL to `/assets/logos/fcon.png` |

Hero ids are listed in `packages/heroes/src/index.ts`, e.g. `fanny`, `yi-sun-shin`, `x-borg`.

After adding or removing files, rebuild the manifest the overlay reads:

```sh
npm run assets:manifest -w @mlbb/web
```

## Keeping models light

The overlay loads a model only when its hero is picked, but large files still
cost memory and GPU time. Before adding a model, compress it with
[glTF Transform](https://gltf-transform.dev/):

```sh
npx @gltf-transform/cli optimize input.glb models/<hero-id>.glb \
  --compress meshopt --texture-compress webp --texture-size 1024
```

Use **Meshopt** compression, not Draco: the overlay decodes Meshopt locally,
while Draco would need a decoder from a CDN. Aim for under 2 MB per hero.
