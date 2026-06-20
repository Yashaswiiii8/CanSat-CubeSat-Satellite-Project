/**
 * Ground Control Station (GCS) Main Orchestrator
 * Integrates simulation, telemetry, charts, Leaflet mapping, WebGL, and UI interactions.
 */

import { CanSatSimulator } from './simulator.js';
import { TelemetryManager } from './telemetryManager.js';
import { TelemetryCharts } from './charts.js';
import { TelemetryMap } from './map.js';
import { TelemetryOrientation } from './orientation.js';
import { VideoFeed } from './video.js';

class GroundControlApp {
  constructor() {
    this.simulator = new CanSatSimulator();
    this.telemetry = new TelemetryManager();
    this.charts = new TelemetryCharts();
    this.map = new TelemetryMap();
    this.orientation = new TelemetryOrientation();
    this.video = new VideoFeed();
    
    this.rxIntervalId = null;
    this.isRxActive = false;
  }

  // Boot Ground Control Software
  init() {
    this.telemetry.addConsoleLog("SYSTEM BOOT: Booting Ground Control GCS systems...", "text-success");

    // 1. Initialize Visualizations
    this.charts.init();
    this.telemetry.addConsoleLog("GRID DIAGNOSTIC: Charting system metrics calibrated.", "text-secondary");

    this.map.init();
    this.telemetry.addConsoleLog("GPS DIAGNOSTIC: Dark Matter mapping servers locked.", "text-secondary");

    this.orientation.init();
    this.telemetry.addConsoleLog("WEBGL DIAGNOSTIC: 3D hardware orientation unit listening.", "text-secondary");

    this.video.init();
    this.telemetry.addConsoleLog("CAM DIAGNOSTIC: Enumerable Media Capture devices mapped.", "text-secondary");

    // 2. Setup GCS top bar telemetry toggle events
    document.getElementById("btn-start-telemetry").addEventListener("click", () => this.startTelemetryRX());
    document.getElementById("btn-stop-telemetry").addEventListener("click", () => this.stopTelemetryRX());
    
    document.getElementById("btn-sync-time").addEventListener("click", () => this.syncTimeCalibration());
    document.getElementById("btn-reset-packets").addEventListener("click", () => this.resetGCSBuffer());

    document.getElementById("btn-export-csv").addEventListener("click", (e) => {
      e.preventDefault();
      this.telemetry.exportCSV();
    });
    
    document.getElementById("btn-export-charts").addEventListener("click", (e) => {
      e.preventDefault();
      this.telemetry.exportChartSnapshots();
    });

    document.getElementById("clear-console-btn").addEventListener("click", () => {
      const term = document.getElementById("terminal-output");
      if (term) term.innerHTML = "";
      this.telemetry.addConsoleLog("GCS console feed cleared.", "text-secondary");
    });

    // 3. Setup Calibration / Fault Injection Toggle buttons
    this.setupFaultInjectionControls();

    // 4. Setup Draggable Safety Locks (Separation / Parachute Sliders)
    this.setupSafetySliderLock("slider-sep-thumb", "slider-sep-track", () => {
      this.triggerSeparationCommand();
    });

    this.setupSafetySliderLock("slider-para-thumb", "slider-para-track", () => {
      this.triggerParachuteCommand();
    });

    // 5. Setup Redundant double-click button
    this.setupRedundantUHFButton();

    // 6. Setup GPS Map Fullscreen Toggle
    const btnFullscreen = document.getElementById("btn-map-fullscreen");
    if (btnFullscreen) {
      btnFullscreen.addEventListener("click", () => {
        const footer = document.getElementById("gcs-footer");
        if (!document.fullscreenElement) {
          footer.requestFullscreen().catch(err => {
            console.error(`Error attempting to enable fullscreen mode: ${err.message}`);
          });
        } else {
          document.exitFullscreen();
        }
      });
    }

    document.addEventListener("fullscreenchange", () => {
      const isFullscreen = !!document.fullscreenElement;
      const btn = document.getElementById("btn-map-fullscreen");
      if (btn) {
        if (isFullscreen) {
          btn.innerHTML = '<i class="fa-solid fa-compress"></i> CLOSE FULLSCREEN';
        } else {
          btn.innerHTML = '<i class="fa-solid fa-expand"></i> FULLSCREEN';
        }
      }
      
      // Resize Leaflet Map layout
      if (this.map && this.map.map) {
        setTimeout(() => {
          this.map.map.invalidateSize();
        }, 200);
      }
    });

    this.telemetry.addConsoleLog("GCS STATE: Systems Nominal. Ground station awaiting downlink...", "text-success");
  }

  // Start Telemetry Downlink Loop
  startTelemetryRX() {
    if (this.isRxActive) return;

    this.isRxActive = true;
    
    document.getElementById("btn-start-telemetry").disabled = true;
    document.getElementById("btn-stop-telemetry").disabled = false;
    
    this.telemetry.addConsoleLog("DOWNLINK LOCK: ground receiver listening on UHF 433.50 MHz.", "text-success");

    // Clear online/offline metrics initially
    const commsText = document.getElementById("comms-status-text");
    if (commsText) {
      commsText.innerHTML = '<i class="fa-solid fa-satellite-dish active-pulse"></i> DOWNLINK ACTIVE';
      commsText.className = "value text-success font-mono";
    }

    // Lock GCS flight loop at steady 1-second packet generation matching hardware downlink rate
    this.rxIntervalId = setInterval(() => {
      // Transition simulation phase based on physical duration limits automatically
      // Prelaunch (5s) -> Ascent (15s) -> Deployment (3s) -> Descent
      if (this.simulator.phase === 0 && this.simulator.packetNumber > 4) {
        this.simulator.phase = 1; // Ignite
        this.telemetry.addConsoleLog("SIM EVENT: Ignition sequence nominal. Launch vehicle powered ascent.", "text-warning");
      }

      const packet = this.simulator.step(1.0);
      
      // Send telemetry packet to managers and visual charts
      this.telemetry.addPacket(packet);
      this.charts.updateCharts(packet);
      this.map.updateMap(packet.gpsLat, packet.gpsLng);
      this.orientation.updateOrientation(packet.roll, packet.pitch, packet.yaw);
    }, 1000);
  }

  // Halt Downlink Loop
  stopTelemetryRX() {
    if (!this.isRxActive) return;

    this.isRxActive = false;
    document.getElementById("btn-start-telemetry").disabled = false;
    document.getElementById("btn-stop-telemetry").disabled = true;

    if (this.rxIntervalId) {
      clearInterval(this.rxIntervalId);
      this.rxIntervalId = null;
    }

    this.telemetry.addConsoleLog("DOWNLINK HALT: ground receiver channel deactivated.", "text-warning");
    
    const commsText = document.getElementById("comms-status-text");
    if (commsText) {
      commsText.innerHTML = '<i class="fa-solid fa-circle-nodes"></i> OFFLINE';
      commsText.className = "value text-critical font-mono";
    }
  }

  // Wipes ground station buffers
  resetGCSBuffer() {
    this.stopTelemetryRX();
    this.simulator.reset();
    this.telemetry.clearBuffer();
    this.charts.clearCharts();
    this.map.clearMap();
    this.orientation.updateOrientation(0, 0, 0);

    // Reset safety slider styles
    this.resetSliderUI("slider-sep-thumb", "SLIDE TO DEPLOY SEPARATION");
    this.resetSliderUI("slider-para-thumb", "SLIDE TO TRIGGER PARACHUTE");
    
    const cmdCardSep = document.getElementById("slider-sep-thumb").closest(".command-card");
    if (cmdCardSep) cmdCardSep.classList.remove("triggered");

    const cmdCardPara = document.getElementById("slider-para-thumb").closest(".command-card");
    if (cmdCardPara) cmdCardPara.classList.remove("triggered");

    // Reset redundant UHF button styling
    const redBtn = document.getElementById("btn-trigger-redundant");
    if (redBtn) {
      redBtn.className = "btn btn-critical btn-full";
      redBtn.innerHTML = '<i class="fa-solid fa-radio"></i> DOUBLE-CLICK TO INITIATE REDUNDANT UHF';
    }
  }

  // Clock Sync
  syncTimeCalibration() {
    const pcTime = new Date().toISOString().split('T')[1].slice(0, -1);
    this.telemetry.addConsoleLog(`TIME CALIBRATION: Synchronized ground computer epoch. Offset calibrated to 0.00ms. Epoch reference: ${pcTime} UTC`, "text-success");
  }

  // Setup safety lock slider dragging interactions
  setupSafetySliderLock(thumbId, trackId, onTriggerCallback) {
    const thumb = document.getElementById(thumbId);
    const track = document.getElementById(trackId);
    if (!thumb || !track) return;

    let isDragging = false;
    let startX = 0;
    let currentLeft = 2;

    const onStart = (e) => {
      if (thumb.closest(".command-card").classList.contains("triggered")) return; // already fired

      isDragging = true;
      startX = e.clientX || e.touches[0].clientX;
      thumb.style.transition = "none";
      document.body.style.userSelect = "none";
    };

    const onMove = (e) => {
      if (!isDragging) return;

      const clientX = e.clientX || (e.touches && e.touches[0] && e.touches[0].clientX);
      if (!clientX) return;

      const deltaX = clientX - startX;
      const trackWidth = track.clientWidth;
      const thumbWidth = thumb.clientWidth;
      const maxLeft = trackWidth - thumbWidth - 4;

      let newLeft = 2 + deltaX;
      if (newLeft < 2) newLeft = 2;
      if (newLeft > maxLeft) newLeft = maxLeft;

      thumb.style.left = `${newLeft}px`;
      currentLeft = newLeft;

      // Trigger condition
      if (newLeft >= maxLeft - 1) {
        isDragging = false;
        thumb.style.left = `${maxLeft}px`;
        thumb.closest(".command-card").classList.add("triggered");
        document.body.style.userSelect = "";
        onTriggerCallback();
      }
    };

    const onEnd = () => {
      if (!isDragging) return;
      isDragging = false;
      document.body.style.userSelect = "";

      // snap back if not fully armed
      thumb.style.transition = "left 0.2s ease-out";
      thumb.style.left = "2px";
      currentLeft = 2;
    };

    thumb.addEventListener("mousedown", onStart);
    thumb.addEventListener("touchstart", onStart);

    window.addEventListener("mousemove", onMove);
    window.addEventListener("touchmove", onMove);

    window.addEventListener("mouseup", onEnd);
    window.addEventListener("touchend", onEnd);
  }

  // Helper to reset thumb slider
  resetSliderUI(thumbId, defaultText) {
    const thumb = document.getElementById(thumbId);
    if (thumb) {
      thumb.style.left = "2px";
      const txt = thumb.parentNode.querySelector(".slider-text");
      if (txt) {
        txt.innerText = defaultText;
        txt.style.color = "var(--text-dim)";
      }
    }
  }

  // Redundant Double Click lock button action
  setupRedundantUHFButton() {
    const btn = document.getElementById("btn-trigger-redundant");
    if (!btn) return;

    btn.addEventListener("dblclick", () => {
      if (this.simulator.redundantUhfActive) return; // already active

      this.simulator.triggerRedundantUhf();
      btn.className = "btn btn-primary btn-full active-pulse";
      btn.innerHTML = '<i class="fa-solid fa-circle-check"></i> REDUNDANT UHF RADIO ACTIVE';
      
      this.telemetry.addConsoleLog("CRITICAL EXECUTION: Redundant secondary UHF receiver linked. Sub-grid bandwidth engaged.", "text-success");
      
      // Update DOM values immediately
      const currentPacket = this.simulator.getTelemetryPacket();
      this.telemetry.updateDOM(currentPacket);
    });
  }

  // Fire Manual Separation
  triggerSeparationCommand() {
    this.simulator.triggerSeparation();
    const track = document.getElementById("slider-sep-track");
    const txt = track.querySelector(".slider-text");
    txt.innerText = "DEPLOYMENT INITIATED";
    txt.style.color = "var(--nominal-green)";

    this.telemetry.addConsoleLog("CRITICAL COMMAND EXECUTION: Initiating manual payload separation pyrotechnics...", "text-critical");
    this.telemetry.addConsoleLog("TELEMETRY STATUS: Pyrotechnic separation latch open successfully.", "text-success");

    // Force DOM updates immediately
    const currentPacket = this.simulator.getTelemetryPacket();
    this.telemetry.updateDOM(currentPacket);
  }

  // Trigger Emergency parachute deployment
  triggerParachuteCommand() {
    this.simulator.triggerParachute();
    const track = document.getElementById("slider-para-track");
    const txt = track.querySelector(".slider-text");
    txt.innerText = "PARACHUTE DEPLOYED";
    txt.style.color = "var(--nominal-green)";

    this.telemetry.addConsoleLog("CRITICAL COMMAND EXECUTION: Deploying auxiliary emergency parachute latches...", "text-critical");
    this.telemetry.addConsoleLog("TELEMETRY STATUS: Parachute drag resistance verified. Stabilizing descent speeds.", "text-success");

    // Force DOM updates immediately
    const currentPacket = this.simulator.getTelemetryPacket();
    this.telemetry.updateDOM(currentPacket);
  }

  // Calibrating / Fault Injection panel events
  setupFaultInjectionControls() {
    const btnDescent = document.getElementById("btn-inject-descent");
    const btnGps = document.getElementById("btn-inject-gps");

    if (btnDescent) {
      btnDescent.addEventListener("click", () => {
        const isFault = !this.simulator.faultDescentSpeed;
        this.simulator.toggleDescentFault(isFault);
        
        if (isFault) {
          btnDescent.classList.add("calib-active");
          this.telemetry.addConsoleLog("CALIBRATION COMMAND: Injected descent rate anomaly (Simulating chute failure).", "text-warning");
        } else {
          btnDescent.classList.remove("calib-active");
          this.telemetry.addConsoleLog("CALIBRATION COMMAND: Cleared descent rate anomaly injection.", "text-success");
        }
      });
    }

    if (btnGps) {
      btnGps.addEventListener("click", () => {
        const isFault = !this.simulator.faultGpsLoss;
        this.simulator.toggleGpsFault(isFault);
        
        if (isFault) {
          btnGps.classList.add("calib-active");
          this.telemetry.addConsoleLog("CALIBRATION COMMAND: Simulating absolute loss of satellite GPS carrier reception.", "text-warning");
        } else {
          btnGps.classList.remove("calib-active");
          this.telemetry.addConsoleLog("CALIBRATION COMMAND: Restored simulation satellite locks.", "text-success");
        }
      });
    }
  }
}

// Instantiate application on DOM load
window.addEventListener("DOMContentLoaded", () => {
  const app = new GroundControlApp();
  app.init();
});
