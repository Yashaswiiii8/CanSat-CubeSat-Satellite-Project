/**
 * Telemetry Manager & Ground Station State Controller
 * Handles packet logging, CSV exports, error monitoring, and DOM updating.
 */

export class TelemetryManager {
  constructor() {
    this.packetLog = [];
    this.logsBuffer = [];
    this.maxLogs = 80;
    
    // Safety status
    this.faultCode = "0000";
  }

  // Record a new packet and sync with logs and UI
  addPacket(packet) {
    this.packetLog.push(packet);
    
    // Calculate current fault code
    const newFaultCode = this.calculateFaultCode(packet);
    const codeChanged = newFaultCode !== this.faultCode;
    this.faultCode = newFaultCode;

    // Log to session storage (optionally)
    try {
      sessionStorage.setItem("last_packet", JSON.stringify(packet));
    } catch(e) {}

    // Add log entries based on status updates
    if (packet.packetNumber % 5 === 0) {
      this.addConsoleLog(`SYNC: Packet #${packet.packetNumber} synced successfully. RSSI: ${packet.rssi} dBm.`, "text-secondary");
    }

    if (codeChanged) {
      this.addConsoleLog(`SYSTEM WARNING: Fault matrix changed to [${newFaultCode}]`, newFaultCode === "0000" ? "text-success" : "text-critical");
    }

    this.updateDOM(packet);
  }

  // Wipes GCS cache
  clearBuffer() {
    this.packetLog = [];
    this.faultCode = "0000";
    sessionStorage.removeItem("last_packet");
    this.addConsoleLog("SESSION RESET: Packet buffer wiped. Waiting for new downlink sequence...", "text-warning");
  }

  // 4-Digit Flight Fault Logic
  calculateFaultCode(packet) {
    // Digit 1: Descent Rate Fault (unsafe drop rate > 15 m/s during descent or launch deployment)
    const dig1 = (packet.phase === 3 && (packet.cRate > 15 || packet.pRate > 15)) ? "1" : "0";
    
    // Digit 2: GPS Loss Fault (coordinates are 0 or RSSI drops below -105 dBm)
    const dig2 = (packet.gpsLat === 0.0 || packet.gpsLng === 0.0 || packet.rssi < -100) ? "1" : "0";
    
    // Digit 3: Payload Separation Failure (altitude falls below 500m during descent but separation hasn't triggered)
    const dig3 = (packet.phase === 3 && packet.cAlt < 500 && !packet.payloadSeparated) ? "1" : "0";
    
    // Digit 4: Emergency Parachute Active (Deployed system indicator)
    const dig4 = packet.parachuteDeployed ? "1" : "0";

    return `${dig1}${dig2}${dig3}${dig4}`;
  }

  // Stream GCS event logs directly into scrolling console
  addConsoleLog(message, cssClass = "") {
    const term = document.getElementById("terminal-output");
    if (!term) return;

    const timeStr = new Date().toISOString().split('T')[1].slice(0, -1); // HH:MM:SS.ms
    const line = document.createElement("div");
    line.className = `log-line ${cssClass}`;
    line.innerHTML = `<span class="text-dim">[${timeStr}]</span> ${message}`;

    term.insertBefore(line, term.firstChild);

    // Prune excessive logs to avoid DOM memory leakage
    while (term.children.length > this.maxLogs) {
      term.removeChild(term.lastChild);
    }
  }

  // Update GCS DOM fields dynamically
  updateDOM(p) {
    // Top Bar readouts
    document.getElementById("packet-count-text").innerText = String(p.packetNumber).padStart(6, '0');
    document.getElementById("mission-time-text").innerText = p.missionTime;
    document.getElementById("rssi-text").innerText = `${p.rssi} dBm`;
    
    const rssiText = document.getElementById("rssi-text");
    if (p.rssi < -100) {
      rssiText.className = "value text-critical font-mono";
    } else if (p.rssi < -75) {
      rssiText.className = "value text-warning font-mono";
    } else {
      rssiText.className = "value text-success font-mono";
    }

    // Comms status
    const commsText = document.getElementById("comms-status-text");
    if (commsText) {
      commsText.innerHTML = '<i class="fa-solid fa-satellite-dish"></i> DOWNLINK ACTIVE';
      commsText.className = "value text-success font-mono";
    }

    // Left Column Container Readouts
    document.getElementById("c-alt").innerText = p.cAlt.toFixed(2);
    document.getElementById("c-press").innerText = p.cPress;
    document.getElementById("c-temp").innerText = p.cTemp.toFixed(1);
    document.getElementById("c-volt").innerText = p.cVolt.toFixed(2);
    document.getElementById("c-rate").innerText = p.cRate.toFixed(1);

    // Left Column Payload Readouts
    document.getElementById("p-alt").innerText = p.pAlt.toFixed(2);
    document.getElementById("p-press").innerText = p.pPress;
    document.getElementById("p-temp").innerText = p.pTemp.toFixed(1);
    document.getElementById("p-volt").innerText = p.pVolt.toFixed(2);
    document.getElementById("p-rate").innerText = p.pRate.toFixed(1);

    // Highlight Payload block on Separation
    const payloadBlock = document.querySelector(".block-payload");
    const payloadDot = document.getElementById("payload-status-dot");
    if (p.payloadSeparated) {
      payloadBlock.classList.add("payload-linked");
      payloadDot.classList.remove("dot-inactive");
      payloadDot.classList.add("active-pulse");
    } else {
      payloadBlock.classList.remove("payload-linked");
      payloadDot.classList.add("dot-inactive");
      payloadDot.classList.remove("active-pulse");
    }

    // Latitude / Longitude
    document.getElementById("gps-lat-val").innerText = p.gpsLat !== 0.0 ? `${p.gpsLat.toFixed(6)}° N` : "NO DATA (0.000000)";
    document.getElementById("gps-lng-val").innerText = p.gpsLng !== 0.0 ? `${p.gpsLng.toFixed(6)}° E` : "NO DATA (0.000000)";

    // Update Phase Visualizer step highlights
    const stages = ["PAD", "ASCENT", "SEP", "DESCENT", "LANDED"];
    document.getElementById("current-phase-badge").innerText = stages[p.phase];

    for (let i = 1; i <= 5; i++) {
      const stepEl = document.getElementById(`phase-${i}`);
      if (!stepEl) continue;
      
      stepEl.className = "phase-step"; // clear
      
      if (p.phase === i - 1) {
        stepEl.classList.add("active-step");
      } else if (p.phase > i - 1) {
        stepEl.classList.add("passed-step");
      }
    }

    // Update 3D Euler attitude overlay angles
    document.getElementById("r-val").innerText = `${p.roll}°`;
    document.getElementById("p-val").innerText = `${p.pitch}°`;
    document.getElementById("y-val").innerText = `${p.yaw}°`;

    // Map stats telemetry labels
    document.getElementById("map-speed").innerText = `${Math.abs(p.cRate).toFixed(1)} m/s`;
    document.getElementById("map-heading").innerText = `${p.yaw.toFixed(1)}°`;
    document.getElementById("map-sats-count").innerText = p.gpsLat !== 0.0 ? "08" : "00";

    // 4-Digit Code Visualizer
    const digits = this.faultCode.split("");
    let hasAlert = false;

    digits.forEach((val, idx) => {
      const el = document.getElementById(`digit-${idx + 1}`);
      const lbl = document.getElementById(`lbl-fault-${idx + 1}`);
      if (!el) return;

      el.innerText = val;
      if (val === "1") {
        el.classList.add("fault-active");
        if (lbl) lbl.classList.add("fault-label-active");
        hasAlert = true;
      } else {
        el.classList.remove("fault-active");
        if (lbl) lbl.classList.remove("fault-label-active");
      }
    });

    // Health Banner status
    const banner = document.getElementById("health-banner");
    const healthText = document.getElementById("health-pct-text");
    if (banner) {
      if (this.faultCode === "0000") {
        banner.className = "badge badge-success";
        banner.innerText = "NOMINAL STATE";
        if (healthText) {
          healthText.innerText = "100%";
          healthText.className = "value text-success font-mono";
        }
      } else {
        banner.className = "badge badge-warning active-pulse";
        banner.innerText = "SYSTEM FAULTS DETECTED";
        if (healthText) {
          // Compute simple weighted index
          const activeCount = digits.filter(d => d === "1").length;
          const health = Math.max(0, 100 - activeCount * 25);
          healthText.innerText = `${health}%`;
          healthText.className = health > 50 ? "value text-warning font-mono" : "value text-critical font-mono";
        }
      }
    }

    // Critical Command locked labels updates
    document.getElementById("separation-state-badge").innerText = p.payloadSeparated ? "SEPARATED" : "LOCKED";
    document.getElementById("separation-state-badge").className = p.payloadSeparated ? "cmd-status text-success" : "cmd-status text-cyan";

    document.getElementById("parachute-state-badge").innerText = p.parachuteDeployed ? "DEPLOYED" : "ARMED";
    document.getElementById("parachute-state-badge").className = p.parachuteDeployed ? "cmd-status text-success" : "cmd-status text-cyan";

    document.getElementById("redundant-state-badge").innerText = p.redundantUhfActive ? "UHF ACTIVE" : "STANDBY";
    document.getElementById("redundant-state-badge").className = p.redundantUhfActive ? "cmd-status text-success" : "cmd-status text-secondary";
  }

  // Generate CSV log and download link
  exportCSV() {
    if (this.packetLog.length === 0) {
      this.addConsoleLog("EXPORT ERROR: No telemetry packets in buffer to export.", "text-critical");
      alert("No telemetry records in buffer to export.");
      return;
    }

    const headers = [
      "PACKET_NUM", "MISSION_TIME", "FLIGHT_PHASE", 
      "CONTAINER_ALT(m)", "CONTAINER_PRESS(Pa)", "CONTAINER_TEMP(C)", "CONTAINER_VOLT(V)", "CONTAINER_RATE(m/s)",
      "PAYLOAD_ALT(m)", "PAYLOAD_PRESS(Pa)", "PAYLOAD_TEMP(C)", "PAYLOAD_VOLT(V)", "PAYLOAD_RATE(m/s)",
      "GPS_LAT", "GPS_LNG", "ROLL(deg)", "PITCH(deg)", "YAW(deg)", "RSSI(dBm)",
      "PAYLOAD_SEPARATED", "PARACHUTE_DEPLOYED", "REDUNDANT_UHF"
    ];

    const rows = this.packetLog.map(p => [
      p.packetNumber, p.missionTime, p.phase,
      p.cAlt, p.cPress, p.cTemp, p.cVolt, p.cRate,
      p.pAlt, p.pPress, p.pTemp, p.pVolt, p.pRate,
      p.gpsLat, p.gpsLng, p.roll, p.pitch, p.yaw, p.rssi,
      p.payloadSeparated ? 1 : 0, p.parachuteDeployed ? 1 : 0, p.redundantUhfActive ? 1 : 0
    ]);

    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += headers.join(",") + "\n";
    csvContent += rows.map(r => r.join(",")).join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `CANSAT_TELEMETRY_${timestamp}.csv`);
    document.body.appendChild(link); // Required for FF
    link.click();
    document.body.removeChild(link);

    this.addConsoleLog(`EXPORTED: Telemetry dataset containing ${this.packetLog.length} packets exported to CSV format.`, "text-success");
  }

  // Capture canvas element and download as PNG
  exportChartSnapshots() {
    // Collect whichever chart is currently visible
    const tabs = ["alt", "press", "temp", "volt"];
    let activeTabId = "alt";
    
    tabs.forEach(t => {
      const btn = document.getElementById(`tab-${t}`);
      if (btn && btn.classList.contains("active-tab")) {
        activeTabId = t;
      }
    });

    const canvas = document.getElementById(`chart-${activeTabId}`);
    if (!canvas) {
      alert("Chart element not found.");
      return;
    }

    const image = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    link.setAttribute("href", image);
    link.setAttribute("download", `CANSAT_CHART_${activeTabId.toUpperCase()}_${timestamp}.png`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    this.addConsoleLog(`SNAPSHOT: Active Chart (${activeTabId.toUpperCase()}) snapshot exported as PNG.`, "text-success");
  }
}
