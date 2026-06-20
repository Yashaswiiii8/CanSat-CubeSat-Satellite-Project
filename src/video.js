/**
 * Payload Camera Video RX Feed Controller
 * Handles navigator.mediaDevices streaming and diagnostic HUD stats.
 */

export class VideoFeed {
  constructor() {
    this.videoElement = document.getElementById("webcam-feed");
    this.selectElement = document.getElementById("camera-select");
    this.toggleButton = document.getElementById("btn-toggle-video");
    this.healthBadge = document.getElementById("cam-health-badge");
    this.feedLossScreen = document.getElementById("feed-loss-screen");
    this.staticOverlay = document.getElementById("static-overlay");
    this.hudFps = document.querySelector(".hud-tr");
    this.hudTimestamp = document.getElementById("cam-timestamp");
    
    this.stream = null;
    this.isActive = false;
    
    // FPS diagnostics
    this.lastFrameTime = performance.now();
    this.frameCount = 0;
    this.fpsIntervalId = null;
    this.timestampIntervalId = null;
  }

  // Enumerate cameras and configure interface
  async init() {
    if (!this.selectElement || !this.toggleButton) return;

    try {
      // Prompt permissions initially to list devices properly
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = devices.filter(device => device.kind === "videoinput");

      this.selectElement.innerHTML = ""; // clear placeholders

      if (videoDevices.length === 0) {
        // Mock virtual simulation feed
        const opt = document.createElement("option");
        opt.value = "simulated";
        opt.innerText = "SIMULATED TELEMETRY HUD (ACTIVE)";
        this.selectElement.appendChild(opt);
        this.toggleButton.disabled = false;
        this.toggleButton.innerText = "START SIM CAM";
      } else {
        videoDevices.forEach((device, index) => {
          const opt = document.createElement("option");
          opt.value = device.deviceId;
          opt.innerText = device.label || `Payload Link Channel ${index + 1}`;
          this.selectElement.appendChild(opt);
        });
        this.toggleButton.disabled = false;
        this.toggleButton.innerText = "START RX FEED";
      }

      this.toggleButton.addEventListener("click", () => this.toggleStream());
      
      // Update HUD absolute telemetry timestamp
      this.timestampIntervalId = setInterval(() => {
        const timeStr = new Date().toISOString().split('T')[1].slice(0, -5);
        if (this.hudTimestamp) this.hudTimestamp.innerText = timeStr;
      }, 500);

    } catch (e) {
      console.warn("Media devices setup warning: ", e);
      // Fallback virtual simulation selection
      const opt = document.createElement("option");
      opt.value = "simulated";
      opt.innerText = "SIMULATED RX TELEMETRY LINK";
      this.selectElement.appendChild(opt);
      this.toggleButton.disabled = false;
      this.toggleButton.innerText = "START SIM CAM";
      this.toggleButton.addEventListener("click", () => this.toggleStream());
    }
  }

  // Activate or terminate webcam feeds
  async toggleStream() {
    if (this.isActive) {
      this.stopFeed();
    } else {
      await this.startFeed();
    }
  }

  // Start feed stream
  async startFeed() {
    const selectedSource = this.selectElement.value;
    
    if (selectedSource === "simulated") {
      // Simulate static overlay noise feed
      this.isActive = true;
      this.feedLossScreen.classList.add("display-none");
      this.staticOverlay.classList.remove("display-none");
      this.videoElement.classList.add("display-none");
      
      this.healthBadge.innerText = "CALIBRATING LINK";
      this.healthBadge.className = "badge badge-warning active-pulse";
      this.toggleButton.innerHTML = '<i class="fa-solid fa-stop"></i> CUT FEED';
      this.toggleButton.className = "btn btn-secondary";

      // Mock FPS diagnostic fluctuation
      this.fpsIntervalId = setInterval(() => {
        const fps = (55 + Math.random() * 5).toFixed(1);
        if (this.hudFps) this.hudFps.innerText = `${fps} FPS`;
      }, 1000);
      
      return;
    }

    try {
      const constraints = {
        video: { deviceId: selectedSource ? { exact: selectedSource } : undefined }
      };

      this.stream = await navigator.mediaDevices.getUserMedia(constraints);
      this.videoElement.srcObject = this.stream;
      this.videoElement.classList.remove("display-none");
      this.feedLossScreen.classList.add("display-none");
      this.staticOverlay.classList.add("display-none");
      
      this.isActive = true;
      this.healthBadge.innerText = "HD LINK LOCK";
      this.healthBadge.className = "badge badge-success";
      
      this.toggleButton.innerHTML = '<i class="fa-solid fa-stop"></i> CUT FEED';
      this.toggleButton.className = "btn btn-secondary";

      // Compute physical camera FPS
      this.lastFrameTime = performance.now();
      this.frameCount = 0;
      this.measureFps();

    } catch (e) {
      console.error("Camera acquisition failure: ", e);
      alert("Failed to acquire camera interface. Launching simulation calibration instead.");
      this.selectElement.value = "simulated";
      this.startFeed();
    }
  }

  // Stops video interface and clean locks
  stopFeed() {
    this.isActive = false;
    
    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
      this.stream = null;
    }
    
    if (this.videoElement) {
      this.videoElement.srcObject = null;
      this.videoElement.classList.add("display-none");
    }

    this.feedLossScreen.classList.remove("display-none");
    this.staticOverlay.classList.add("display-none");
    
    this.healthBadge.innerText = "FEED ABSENT";
    this.healthBadge.className = "badge badge-grey";
    
    this.toggleButton.innerHTML = '<i class="fa-solid fa-video"></i> START RX FEED';
    this.toggleButton.className = "btn btn-tool";
    
    if (this.fpsIntervalId) {
      clearInterval(this.fpsIntervalId);
      this.fpsIntervalId = null;
    }
    
    if (this.hudFps) {
      this.hudFps.innerText = "00 FPS";
    }
  }

  // RequestAnimationFrame measurement of webcam FPS
  measureFps() {
    if (!this.isActive || !this.stream) return;

    this.frameCount++;
    const now = performance.now();
    const elapsed = now - this.lastFrameTime;

    if (elapsed >= 1000) {
      const fps = ((this.frameCount * 1000) / elapsed).toFixed(1);
      if (this.hudFps) this.hudFps.innerText = `${fps} FPS`;
      this.frameCount = 0;
      this.lastFrameTime = now;
    }

    requestAnimationFrame(() => this.measureFps());
  }

  // Destroy intervals to avoid memory leaks
  destroy() {
    this.stopFeed();
    if (this.timestampIntervalId) clearInterval(this.timestampIntervalId);
  }
}
