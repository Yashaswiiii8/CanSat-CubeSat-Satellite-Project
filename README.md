# CanSat / CubeSat Ground Control Software (GCS) Dashboard
### Aerospace-Grade Mission Control Dashboard (NASA / ESA / ISRO Standard)

Welcome to the CanSat Ground Control Software (GCS) Operations Manual. This application is an aerospace-grade, high-density, real-time telemetry monitoring dashboard designed for suborbital CubeSat or CanSat mission simulations. It utilizes a **pure vanilla ES6+ module architecture** styled with high-performance CSS Grid layouts, maintaining a **fluid 60 FPS update rate** under heavy real-time data streaming.

---

## 🛰️ Architecture Overview

The system is separated into decoupled modular layers:
1. **Simulation Layer (`src/simulator.js`)**: A physics-based flight simulator representing a 5-phase flight:
   - *Phase 0 (Pre-Launch)*: Rest on pad, baseline sensor fluctuations, minor GPS signal noise.
   - *Phase 1 (Ascent)*: High thrust acceleration rising to 1200m apogee over 15s. Standard barometric pressure and adiabatic temperature lapse rates apply.
   - *Phase 2 (Apogee)*: High spinning deployment checks. Ready for separation payload triggers.
   - *Phase 3 (Descent)*: Slow parachute glide descent (~8 m/s) with wind drift and telemetry stabilization.
   - *Phase 4 (Landed)*: Touchdown detection, descent speed lock at 0 m/s, telemetry hold, nominal recovery indicators.
2. **Attitude Orientation Module (`src/orientation.js`)**: Renders a mechanical wireframe CanSat geometry inside a **WebGL scene using Three.js**, translating dynamic Pitch, Roll, and Yaw angles to radians and displaying local axes alongside a static artificial horizon polar grid.
3. **Telemetry & Charting system (`src/charts.js`)**: Configures optimized Chart.js rolling datasets tracking Altitude, Pressure, Temperature, Battery Voltage, and Descent Rate on 4 clean high-density tabs.
4. **GPS Tracking Map (`src/map.js`)**: Mounts a custom dark-matter styled Leaflet.js layout, tracing flight paths, auto-centering dynamic payloads, and calculating great-circle distance offsets from Ground Station Alpha.
5. **Video Downlink Feed (`src/video.js`)**: Integrates HTML5 MediaDevices camera tracking with absolute FPS diagnostics and a fallback static calibration pattern simulation.
6. **State Manager & UI Orchestration (`src/telemetryManager.js` & `src/main.js`)**: Binds events, manages scrolling console terminal logs, handles CSV/PNG downloads, and calculates GCS error registers.

---

## ⚠️ 4-Digit Hexadecimal Fault Matrix

The ground station evaluates incoming sensor bounds to display a real-time **4-Digit Diagnostic Error Code** indicating flight safety:

| Digit | System Flag | Nominal (`0`) | Fault (`1`) |
| :--- | :--- | :--- | :--- |
| **Digit 1** | Descent Rate | Speed is $\le 15$ m/s | Descent speed exceeds $15$ m/s (Chute failure) |
| **Digit 2** | GPS Signal | Active satellite locks | Coordinates missing ($0.0$) or Comms RSSI $< -100$ dBm |
| **Digit 3** | Separator Lock | Separated or Altitude $> 500$m | Descent phase active below $500$m but separation failed |
| **Digit 4** | Emergency Parachute | Parachute is locked/standby | Emergency parachute deployment sequence active |

*Example Fault Codes:*
- `0000`: All systems nominal.
- `1000`: Unsafe descent rate detected (parachute structural failure).
- `0100`: absolute loss of satellite GPS carrier reception.
- `0001`: Emergency parachute activated by GCS crew.
- `1111`: Multiple critical failures triggered during descent.

---

## 🛠️ Installation & Setup Commands

To boot the ground control station locally, perform the following commands in the workspace root:

### 1. Install Vite Bundler
```bash
npm install
```

### 2. Launch Local Development Server
```bash
npm run dev
```
Once booted, GCS will automatically launch your local web browser and open the dashboard on:
**`http://localhost:3000`**

### 3. Compile Production Assets
```bash
npm run build
```

---

## 🎛️ Operations Instructions

1. **Ignite Downlink**: Click **START RX** in the top bar to calibrate receivers. The simulation will boot, start syncing packet streams, and auto-transition from pad to launch after 5 seconds.
2. **Slide-to-Unlock Controls**: During powered ascent or apogee, click and drag the **MANUAL SEPARATION** and **EMERGENCY PARACHUTE DEPLOY** safety lock thumbs fully to the right to arm and fire the payload pyrotechnics. 
3. **Calibrate/Inject Faults**: Use the calibration tools in the right panel to inject custom parachute and GPS failures, then verify that the GCS warning digit lights turn red and flash.
4. **Wipe Session logs**: Click **STOP RX** followed by **RESET BUFFER** to wipe all packet histories, reset the map trail, and return the CanSat to the pad.
