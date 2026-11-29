# Mechanical Precision model

## Time, distance and the ball

The 360 × 494 field uses positive Y toward the player. One base time unit equals one 120 Hz tick. A velocity of 1 means 120 field units per second. Taking the radius-6 drawing to represent a pinball of radius 13.5 mm gives an illustrative 2.25 mm per field unit and 0.27 m/s per unit of speed. The incline and coil strengths are arcade calibrations. All equations use unit mass.

Production consumes three equal substeps per tick. On the lower field each substep applies semi-implicit Euler gravity and linear rolling resistance before drifting the ball. With base duration h, g = 0.033 and c = 0.00012, the velocity update is **v′ = (v + (0,g)h)(1 − ch)**. Free axial spin decays by the same factor. This reduced-order rolling resistance applies once. Surface friction acts separately at impact. The speed ceiling of 11 bounds the displacement before contact and clips exceptional energy transfer after flipper motion.

Spin represents rotation around the axis perpendicular to the playfield. It supplies a tangential surface velocity at the rubber. The moment of inertia is **I = 2mr²/5**, the solid-sphere value. Gravitational potential on the lower plane is −gy plus an arbitrary datum. Kinetic energy is **K = (vx² + vy²)/2 + 0.2r²ω²**. The model omits orientation and the other two components of spin, so it cannot model a ball transitioning from sliding to pure three-axis rolling on felt. The artwork’s specular highlight is fixed to the virtual lamps.

## Power and controls

The spring has stiffness per unit mass 12.25 and preload 6.6/3.5. A charge q in [0,1] releases stored energy k(preload+q)²/2 into launch speed √k(preload+q). This explicit spring model gives the familiar v0.1 launch curve, with the weakest release at 6.67 and the strongest at 10.1. Holding Space adds 1/50 compression per tick. The middle 21–31 ticks arm the skill shot. In all 50 supported cases the regression launches the real ball, checks physical exit from the shooter and follows the neutral-bat drain. The one-way divider closes only after the center crosses the shooter threshold.

Passive rail restitution is 0.81. Bat rubber uses 0.69 in the moving contact frame. A powered bumper adds 2.2 outward after passive reflection. A sling adds ±2.4 horizontally toward the center and −2.8 upfield. A successful nudge adds ±1.9 horizontally and −2.5 vertically. The lab records normal/tangential impulse and energy before/after impact. Coil impulses, bat work, spring release, external nudges and speed clipping have distinct trace kinds. Numerical overlap repair can change potential energy slightly. Placement repair is separate from normal restitution.

The validated parameters live in the table definition. Changing table semantics requires a new table revision. The production solver accepts neither a render interval nor a runtime rate selector. The lab supplies other timesteps only to explicitly controlled experiments.

## Measurement and diagnosis

The standalone mechanical workload uses a 1e−7 field-unit endpoint tolerance, 1e−8 velocity/impact-time tolerances, and a 1e−9 allowance for kinetic-energy roundoff. These tolerances exceed the geometric clearance and are many orders of magnitude smaller than the radius. The model rejects non-finite ball or bat state and invalid stock before consuming an input. Exceptions identify the failing tick. The recorder reproduces powered and passive motion through input and fixed configuration.

[Collision method](COLLISION_MODEL.md) · [Flipper characterisation](FLIPPER_CHARACTERISATION.md) · [Laboratory and controlled rate study](PHYSICS_LAB.md)
