# Renovating a model

**Read this before you change any model's shape.** Several agents work on this at once, and the one
thing a swarm cannot produce by itself is a consistent look. This is the definition of done that
makes six people's work look like one game.

Robert asked for it in one sentence: *"i want every 3d model to become more detailed, still cubey and
keeping our cartooney, vibrant color artstyle, but more cubey."*

Read that last clause again. **More cubey, not less.** The answer to "make it more detailed" in this
game is never a smoother curve or a rounder edge - it is MORE BOXES. A tree gets another tier of
canopy, not a bevelled one. A car gets a wing mirror and a door line, not a filleted roof.

---

## The five rules

**1. More boxes, not smaller faces.** Detail means parts you can name: a chimney, a door, a sill, a
wheel arch, a gutter, a crate on the roof. If you cannot say what a new box IS, it is noise and it
costs frames for nothing.

**2. Every box earns its place at the distance it is seen from.** A doorknob on a skyscraper is
wasted; a doorknob on a cabin you walk up to is not. Before adding a part, ask how close the player
ever gets to this model, and look at the answer in the game rather than guessing. The model catalogue
([`models.html`](models.html), reachable from the pause menu) tells you how many of each there are
and how big they are - a model that appears 1249 times is a model whose box count matters.

**3. Five to ten colours per model.** Vibrant, and enough of them that the parts read as different
things rather than as one object with seams. Pick them so the model reads from a distance as a
silhouette and up close as parts. Never shade a face by hand - the Mesher already darkens a box's
sides for you, which is why a flat-coloured box still reads as three dimensional, and a hand-shaded
one reads as dirty.

Below five and a renovated model tends to come out as one colour with detail scratched into it;
above ten it stops reading as one object. If a model genuinely wants more than ten - a market stall,
a fairground - say so where you write it rather than quietly going over.

**4. Nothing is perfectly flat, perfectly straight, or perfectly uniform.** This is Robert's standing
rule and it applies to models as well as to ground. Two of the same building on one street must not
be identical: vary by a hash of the position, never by `Math.random()` (it changes every frame and
the chunk mesh is built once - see `AUDIT.md`, "What a chunk mesh can and cannot do").

**5. Proportional to the player.** The player is about 1.7 m tall. A door is 2.1 m. One storey is
3.2-3.6 m to the eaves. Check your model against the player in the game, not against the model next
to it - that is how a whole street ends up half scale together and looks fine until you walk into it.

---

## What "done" means for one model

1. It has more nameable parts than it had, and you can list them.
2. It reads correctly at the distance it is actually seen from - **you looked at it in the game**,
   not only in the catalogue.
3. It is the right size against the player.
4. Two of them side by side are not identical.
5. The frame cost is measured, not assumed, if you added more than a handful of boxes.
6. `tools/typenames.mjs` still passes - one thing, one name.

## The traps that have each cost a session here

- **A chunk mesh is built once and kept.** Appearance that depends on WHERE works; appearance that
  depends on WHEN does not. Animation lives in `happenings.js`, not in the model.
- **`looseGeo` builds props at x:0, y:0** and is only for debris knocked flying. Do not reason about
  static models from it.
- **World coordinates in metres must go through `mix()`** from `region.js` before you use them as a
  hash. A hand-rolled hash that ends in a multiply leaves the low bits unmixed, and `% 4` reads
  exactly the bits a multiply cannot mix.
- **Two model functions claiming one type name** is not an error - it is one of them silently never
  drawing again. `tools/typenames.mjs` is the only thing that catches it.
