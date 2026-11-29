# Geometry Machine table definition v2

`game/core/table.js` builds a JSON-compatible definition in table coordinates. The module validates the result and recursively freezes it before export as `TABLE`. Rendering and simulation consume the same positions. Revision 2 describes the Mechanical Precision foundation. Only this definition is wired into the cabinet.

| Field | Value or structure |
| --- | --- |
| schemaVersion | Integer 2 |
| mechanics | Bounded gravity, rolling drag, restitution, friction, bat actuation rates and spring coefficients |
| id, revision | Lowercase identifier of 1–64 letters, digits or hyphens, plus positive safe integer revision |
| width, height, ballRadius | Positive finite playfield dimensions up to 2,048 units and ball radius up to 32 |
| drainY | Y of the return trough, within the playfield height |
| shooter | Spawn x and y plus a capsule called gate |
| rails | 1–128 capsules, each with a kind |
| bumpers | Three circular pop records |
| targets | Eight circular standup records |
| rollovers | Three nonblocking switch records |
| flippers | Two records ordered left, right |

A capsule has endpoints `a` and `b`, each an array of two finite in-bounds coordinates, and positive radius `r` no greater than 16. Endpoints must differ. Rail kind is one of `rail`, `divider`, `return`, and `sling`. Sling front edges provide the powered response. Each of the other kinds describes passive hardware for the renderer.

A pop, target or switch has integer `id` matching its index, a text `label`, center coordinates `x` and `y`, and positive radius `r` up to 64. Switch IDs 0, 1 and 2 denote the left orbit entrance, right entrance and crown. Crossing the crown between the two different entrances in under three seconds completes the orbit. Target IDs 0–7 also index the dimension lamps.

A flipper record includes its pivot `x,y`, positive `length`, positive rubber radius `r`, and finite `rest` and `active` angles in radians, measured from the positive X axis toward positive Y. The moving endpoints are computed from the pivot, length and instantaneous angle.

For example, a segment of lower return guide can be represented by the following data.

```json
{"a":[44,392],"b":[111,415],"r":2,"kind":"return"}
```

## Extending the collection

Keep centers and endpoints in the same top-left coordinate system as the artwork. Pipe a new definition through `validateTable`, test reachability, compare it with its painted geometry and add cabinet selection only when playable. The validator checks declared data shape, bounds and hardware counts. It cannot certify a shot path, eliminate dead pockets or evaluate play balance.

The released v1 definition is preserved in game/legacy/v010/table.js. Version 2 validates bounded materials and nondegenerate flipper sweeps. Launch direction, one-way gate behavior, mirrored sling impulses, gravity, charge curve and target bank mapping are implemented in the Geometry Machine physics and rules. Other layouts may need additional mechanics or a new schema. Changing collision geometry or behavior requires a table revision or game version change so replay compatibility remains explicit.
