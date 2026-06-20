/**
 * CanSat Physics-Based Flight Simulation Engine
 * Simulates realistic physical parameters and flight trajectories.
 */

export class CanSatSimulator {
  constructor() {
    this.reset();
  }

  reset() {
    this.packetNumber = 0;
    this.missionTime = 0; // seconds
    this.phase = 0; // 0: PAD, 1: ASCENT, 2: DEPLOYMENT/APOGEE, 3: DESCENT, 4: LANDED
    
    // Physics variables
    this.altitude = 100.0; // meters (ground station is at 100m)
    this.pressure = 101325.0; // Pascals
    this.temperature = 24.6; // °C
    this.voltage = 4.20; // Volts (starts fully charged)
    
    this.gpsLat = 17.5932; // degrees N (Base Station Latitude)
    this.gpsLng = 78.1235; // degrees E (Base Station Longitude)
    
    this.roll = 0.0;  // degrees
    this.pitch = 0.0; // degrees
    this.yaw = 0.0;   // degrees
    
    this.descentRate = 0.0; // m/s
    this.rssi = -45; // dBm (signal strength)
    
    // Flight control states
    this.payloadSeparated = false;
    this.parachuteDeployed = false;
    this.redundantUhfActive = false;
    
    // Fault override flags (injected by user)
    this.faultDescentSpeed = false;
    this.faultGpsLoss = false;
    
    // Physics reference parameters
    this.basePressure = 101325.0;
    this.lapseRate = 0.0065; // standard temperature lapse rate per meter (°C/m)
    
    // Track flight milestones
    this.ascentDuration = 15.0; // seconds to reach apogee
    this.apogeeAlt = 1200.0; // meters
    this.descentStartTime = 0;
  }

  // Update simulator state by 1 step (simulated interval of 1 second or variable delta)
  step(deltaTime = 1.0) {
    this.packetNumber++;
    this.missionTime += deltaTime;

    // Apply slow battery voltage discharge
    this.voltage -= (0.002 * deltaTime) + (Math.random() * 0.0005);
    if (this.voltage < 3.3) this.voltage = 3.3;

    // Standard temperature fluctuations
    const thermalNoise = (Math.random() - 0.5) * 0.2;

    switch (this.phase) {
      case 0: // PRE-LAUNCH (PAD)
        this.altitude = 100.0 + (Math.random() - 0.5) * 0.2;
        this.descentRate = 0.0;
        this.temperature = 24.6 + thermalNoise;
        this.rssi = -45 + Math.floor((Math.random() - 0.5) * 4);
        
        // Minor GPS jitter
        this.gpsLat = 17.5932 + (Math.random() - 0.5) * 0.00002;
        this.gpsLng = 78.1235 + (Math.random() - 0.5) * 0.00002;
        
        // Minor pad jitter
        this.roll = (Math.random() - 0.5) * 2;
        this.pitch = (Math.random() - 0.5) * 2;
        this.yaw = 180 + (Math.random() - 0.5) * 2;
        break;

      case 1: // POWERED ASCENT
        {
          const t = this.missionTime;
          // Sinusoidal ascent curve to apogee
          const progress = Math.min(t / this.ascentDuration, 1.0);
          const lastAlt = this.altitude;
          
          this.altitude = 100.0 + (this.apogeeAlt - 100.0) * Math.sin((Math.PI / 2) * progress);
          this.descentRate = -(this.altitude - lastAlt) / deltaTime; // negative means climbing
          
          // Temperature decreases as we climb
          this.temperature = 24.6 - (this.altitude - 100.0) * this.lapseRate + thermalNoise;
          
          // RSSI degrades with distance
          this.rssi = -45 - Math.floor(25 * progress) + Math.floor((Math.random() - 0.5) * 4);
          
          // GPS wind drift (North-East drift)
          this.gpsLat = 17.5932 + 0.0005 * progress + (Math.random() - 0.5) * 0.00005;
          this.gpsLng = 78.1235 + 0.0008 * progress + (Math.random() - 0.5) * 0.00005;
          
          // Spinning on ascent
          this.roll = (this.roll + 45 * deltaTime) % 360;
          this.pitch = 5 * Math.sin(t) + (Math.random() - 0.5) * 2;
          this.yaw = (this.yaw + 30 * deltaTime) % 360;

          if (t >= this.ascentDuration) {
            this.phase = 2; // Apogee deployment phase reached
            this.descentStartTime = this.missionTime;
          }
        }
        break;

      case 2: // DEPLOYMENT / APOGEE
        // Moments of high spinning and separation trigger check
        this.altitude = this.apogeeAlt + (Math.random() - 0.5) * 0.5;
        this.descentRate = 0.0;
        this.temperature = 24.6 - (this.altitude - 100.0) * this.lapseRate + thermalNoise;
        
        this.roll = (this.roll + 90 * deltaTime) % 360;
        this.pitch = (this.pitch + 45 * deltaTime) % 360;
        this.yaw = (this.yaw + 60 * deltaTime) % 360;

        // Auto transition to descent if user takes no action or 3 seconds pass
        if (this.missionTime - this.descentStartTime > 3.0 || this.payloadSeparated) {
          this.phase = 3;
          this.descentStartTime = this.missionTime;
        }
        break;

      case 3: // DESCENT PHASE
        {
          const tDescent = this.missionTime - this.descentStartTime;
          
          // Determine descent speed based on parachute deployment or injected fault
          let targetDescentRate = 8.0; // Nominal 8 m/s descent under parachute
          
          if (this.faultDescentSpeed) {
            targetDescentRate = 22.0; // Unsafe descent rate (Parachute tear or structural failure)
          } else if (!this.parachuteDeployed && tDescent < 15.0) {
            // Free fall before parachute deploy
            targetDescentRate = 18.0;
          }

          // Apply natural fluctuation
          this.descentRate = targetDescentRate + (Math.random() - 0.5) * 0.8;
          
          // Decrement altitude
          this.altitude = Math.max(100.0, this.altitude - this.descentRate * deltaTime);
          
          // Temperature increases back to ground temperature
          this.temperature = 24.6 - (this.altitude - 100.0) * this.lapseRate + thermalNoise;
          
          // RSSI stays dim
          this.rssi = -70 - Math.floor(Math.random() * 5);
          
          // GPS wind drift continues further East and South
          const driftFactor = this.missionTime / 120.0;
          this.gpsLat = 17.5932 + 0.0005 + 0.0002 * Math.sin(driftFactor) + (Math.random() - 0.5) * 0.00005;
          this.gpsLng = 78.1235 + 0.0008 + 0.0012 * driftFactor + (Math.random() - 0.5) * 0.00005;
          
          // Parachute stabilization
          if (this.parachuteDeployed && !this.faultDescentSpeed) {
            this.roll = 10 * Math.sin(this.missionTime) + (Math.random() - 0.5) * 2;
            this.pitch = 8 * Math.cos(this.missionTime) + (Math.random() - 0.5) * 2;
            this.yaw = (this.yaw + 5 * deltaTime) % 360;
          } else {
            // High tumble speed under free-fall or descent failure
            this.roll = (this.roll + 75 * deltaTime) % 360;
            this.pitch = (this.pitch + 85 * deltaTime) % 360;
            this.yaw = (this.yaw + 95 * deltaTime) % 360;
          }

          // Check for landing
          if (this.altitude <= 100.2) {
            this.altitude = 100.0;
            this.descentRate = 0.0;
            this.phase = 4; // Landed
          }
        }
        break;

      case 4: // LANDED
        this.altitude = 100.0 + (Math.random() - 0.5) * 0.05;
        this.descentRate = 0.0;
        this.temperature = 24.6 + thermalNoise;
        this.rssi = -80 + Math.floor((Math.random() - 0.5) * 2);
        
        // Stabilize orientation on landing
        this.roll = (Math.random() - 0.5) * 0.5;
        this.pitch = (Math.random() - 0.5) * 0.5;
        this.yaw = this.yaw; // static orientation
        break;
    }

    // Direct physical relationship: Barometric Pressure decreases as Altitude increases
    // Standard atmosphere model pressure formula
    const h = Math.max(0, this.altitude);
    this.pressure = this.basePressure * Math.pow(1 - 2.25577e-5 * h, 5.25588);
    // Add pressure sensor noise
    this.pressure += (Math.random() - 0.5) * 15;

    // Apply absolute fault: Loss of GPS Signal
    if (this.faultGpsLoss) {
      this.rssi = -115 - Math.floor(Math.random() * 5); // RSSI drops below threshold
    }

    return this.getTelemetryPacket();
  }

  // Construct structured telemetry data matching active sensors
  getTelemetryPacket() {
    // Round data to clean engineering metrics
    return {
      packetNumber: this.packetNumber,
      missionTime: this.formatMissionTime(this.missionTime),
      phase: this.phase,
      
      // Container sensors
      cAlt: parseFloat(this.altitude.toFixed(2)),
      cPress: Math.round(this.pressure),
      cTemp: parseFloat(this.temperature.toFixed(1)),
      cVolt: parseFloat(this.voltage.toFixed(2)),
      cRate: parseFloat(this.descentRate.toFixed(1)),
      
      // Payload sensors (simulated slight delta from container for separation realism)
      pAlt: parseFloat((this.payloadSeparated ? this.altitude * 0.98 : this.altitude).toFixed(2)),
      pPress: Math.round(this.payloadSeparated ? this.pressure * 1.015 : this.pressure),
      pTemp: parseFloat((this.payloadSeparated ? this.temperature + 1.2 : this.temperature).toFixed(1)),
      pVolt: parseFloat((this.voltage * 0.95).toFixed(2)),
      pRate: parseFloat((this.payloadSeparated ? this.descentRate * 1.05 : this.descentRate).toFixed(1)),
      
      // Location & attitude
      gpsLat: this.faultGpsLoss ? 0.0 : parseFloat(this.gpsLat.toFixed(6)),
      gpsLng: this.faultGpsLoss ? 0.0 : parseFloat(this.gpsLng.toFixed(6)),
      roll: Math.round(this.roll),
      pitch: Math.round(this.pitch),
      yaw: Math.round(this.yaw),
      
      // Systems
      rssi: this.rssi,
      payloadSeparated: this.payloadSeparated,
      parachuteDeployed: this.parachuteDeployed,
      redundantUhfActive: this.redundantUhfActive
    };
  }

  // Format decimal seconds into professional MET string HH:MM:SS.hh
  formatMissionTime(seconds) {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    const hundredths = Math.floor((seconds % 1) * 100);
    
    const hh = String(hrs).padStart(2, '0');
    const mm = String(mins).padStart(2, '0');
    const ss = String(secs).padStart(2, '0');
    const ms = String(hundredths).padStart(2, '0');
    
    return `${hh}:${mm}:${ss}.${ms}`;
  }

  // State command triggers
  triggerSeparation() {
    this.payloadSeparated = true;
  }

  triggerParachute() {
    this.parachuteDeployed = true;
    this.faultDescentSpeed = false; // Reset descent speed fault if emergency parachute successfully triggers
  }

  triggerRedundantUhf() {
    this.redundantUhfActive = true;
  }

  toggleDescentFault(active) {
    this.faultDescentSpeed = active;
  }

  toggleGpsFault(active) {
    this.faultGpsLoss = active;
  }
}
