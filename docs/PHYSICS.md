# Vehicle dynamics and race simulation

## Interface and conventions

The pure simulation module is independent of renderer, DOM and audio. `createSimulation(trackSpec, vehicleSpec, options)` constructs a deterministic state; `step(dt,input)` accepts normalized controls and advances the fixed 1/120 s clock (up to 0.25 s admitted per call). `snapshot()`, `standings()` and `results()` expose data; a future authoritative server can run this same solver. No multiplayer transport or authority enforcement yet exists.

Local coordinates are x/z horizontal metres and y elevation metres. Heading is clockwise radians from +z. Forward and right velocities are body-frame quantities.

## Implemented model

- **Planar dynamic bicycle**, mass, equivalent axle inertia, longitudinal weight transfer; low-speed kinematic blending for numerical stability. Heading, yaw rate and lateral velocity are integrated separately.
- Axle slip angles: \(\alpha_f=\arctan((v_y+l_f r)/v_x)-\delta\), \(\alpha_r=\arctan((v_y-l_r r)/v_x)\); low speed denominator is bounded. Axle lateral force saturates smoothly as `-mu*Fz*tanh(Cα*alpha/(mu*Fz))`.
- Longitudinal force includes geared synthetic torque map, rated-power cap, gear-dependent RPM, shift interruption, engine braking, brake bias, rolling resistance and approximate gradient resistance.
- Combined-force circle and TC/ABS-like priority on lateral force; bounded corrective yaw moment approximates stability assist. These are not a wheel-level electronic control implementation.
- Downforce and aerodynamic drag use \(F=\frac12\rho v^2CA\) with estimated area terms. Centerline elevation follows track data; no suspension/vertical ride contact is solved.
- Wetness/rubber/temperature influence grip; simplified tire temperature and wear, fuel consumption, brake temperature, damage, and an estimated hybrid charge state. No hybrid power map, deformable tire or measured thermal model.
- Procedural road corridor and barrier offset; approximate oriented-ellipse car contacts. Grid and timing use unwrapped centerline progress. Recovery costs a time penalty.
- AI uses pure pursuit, look-ahead curvature-braking estimates, traffic awareness, ability variations and the same solver as the player. Approximate sector timing at thirds of route; provisional rules, not official series regulations.
- A synthetic pit corridor sits beside the start straight. Requesting a stop moves the car onto that corridor, applies an estimated 80 km/h pit limit, and services fuel, tyre wear and damage after a stationary stop in the pit box. This is not surveyed pit geometry or an official pit-speed rule.
- Sprint and endurance increase fuel use and tyre wear so a stop can matter. Qualifying ranks by best lap. Replay stores sampled car poses; it is a visual playback, not a second physics solve.

## Validation and sources

- `npm run test:physics` exercises closure and scale, finite state, throttle/gear/brakes, wet grip, manual shifting, barrier/recovery, deterministic replay inputs, lap/classification, and complete AI race laps (including sourced circuits, rain, and mixed classes).
- Regression: rear-axle saturation produced yaw runaway and repeated barrier recovery. A failing training-track AI lap test was recorded before changing combined cap and bounded yaw stabilisation. The same test passed after the correction; all three circuits were completed by AI using solver physics.
- Equations informed by [CommonRoad Control dynamic bicycle model](https://optimal-control-ad-personal-repos-bb7de67c51e7f51ec3bda98b62f32.pages.gitlab.lrz.de/explanations/vehicle_dynamics/db/) (references and equations only) and [NASA drag coefficient and reference area](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/drag-coefficient/) (public technical explanation).
- `data/physics/parameters.json` records units and estimation status; `data/vehicles/catalog.json` contains original fictional endurance class concepts. All numerical performance values are synthetic; no measured torque curves, tire tests or real-vehicle validation data are claimed.

## Known limitations

This is **not a full 6DOF or professional calibrated solver**. Wheel rotation physics, independent suspension, pitch/roll dynamics, individual tire loads, slip-ratio dynamics, tire pressure/contact patches, tire damage, detailed ABS/TC, pit servicing, full dynamic surface/weather, and actual energy deployment remain future work. Rigidbody collision is approximate and barriers are synthetic offsets, not surveyed safety geometry. Performance and controls are tested in browser separately, not validated on real racing hardware.
