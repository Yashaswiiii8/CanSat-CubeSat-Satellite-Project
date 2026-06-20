/**
 * GCS Telemetry Real-Time Charts Controller
 * Manages Chart.js configuration, streaming, and visual customization.
 */

export class TelemetryCharts {
  constructor() {
    this.charts = {};
    this.maxPoints = 30; // Max points visible on the rolling window
    
    // Shared chart visual configurations
    this.gridColor = "#1b2230";
    this.titleFontColor = "#90a4ae";
    this.tickFontColor = "#78909c";
    this.fontFamily = "'IBM Plex Mono', 'Space Mono', monospace";
  }

  // Initialize all 4 charts
  init() {
    const commonScales = (yLabel, yUnit) => ({
      x: {
        grid: { color: this.gridColor, drawTicks: false },
        ticks: { color: this.tickFontColor, font: { family: this.fontFamily, size: 9 } }
      },
      y: {
        title: { display: true, text: `${yLabel} (${yUnit})`, color: this.titleFontColor, font: { family: this.fontFamily, size: 10 } },
        grid: { color: this.gridColor },
        ticks: { color: this.tickFontColor, font: { family: this.fontFamily, size: 9 } }
      }
    });

    const commonOptions = {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 250, easing: 'easeOutQuart' },
      plugins: {
        legend: {
          display: true,
          position: 'top',
          labels: { color: this.titleFontColor, font: { family: this.fontFamily, size: 9 } }
        },
        tooltip: {
          enabled: true,
          titleFont: { family: this.fontFamily },
          bodyFont: { family: this.fontFamily }
        }
      }
    };

    // 1. ALTITUDE & DESCENT RATE CHART (Dual y-axes)
    const ctxAlt = document.getElementById("chart-alt").getContext("2d");
    this.charts.alt = new Chart(ctxAlt, {
      type: "line",
      data: {
        labels: [],
        datasets: [
          {
            label: "ALTITUDE (m)",
            borderColor: "#00d0f6", // cyan
            backgroundColor: "rgba(0, 208, 246, 0.05)",
            borderWidth: 1.5,
            pointRadius: 1,
            pointHoverRadius: 4,
            data: [],
            yAxisID: "y"
          },
          {
            label: "DESCENT RATE (m/s)",
            borderColor: "#ff1744", // critical red / speed
            backgroundColor: "transparent",
            borderWidth: 1.2,
            borderDash: [4, 4],
            pointRadius: 0,
            data: [],
            yAxisID: "yRate"
          }
        ]
      },
      options: {
        ...commonOptions,
        scales: {
          x: commonScales("Time", "").x,
          y: {
            position: "left",
            title: { display: true, text: "ALTITUDE (m)", color: this.titleFontColor, font: { family: this.fontFamily, size: 10 } },
            grid: { color: this.gridColor },
            ticks: { color: this.tickFontColor, font: { family: this.fontFamily, size: 9 } }
          },
          yRate: {
            position: "right",
            title: { display: true, text: "DESCENT RATE (m/s)", color: this.titleFontColor, font: { family: this.fontFamily, size: 10 } },
            grid: { drawOnChartArea: false }, // avoid grid overlap
            ticks: { color: this.tickFontColor, font: { family: this.fontFamily, size: 9 } }
          }
        }
      }
    });

    // 2. PRESSURE CHART
    const ctxPress = document.getElementById("chart-press").getContext("2d");
    this.charts.press = new Chart(ctxPress, {
      type: "line",
      data: {
        labels: [],
        datasets: [{
          label: "BAROMETRIC PRESSURE (Pa)",
          borderColor: "#00e676", // success green
          backgroundColor: "rgba(0, 230, 118, 0.02)",
          borderWidth: 1.5,
          pointRadius: 1,
          data: []
        }]
      },
      options: {
        ...commonOptions,
        scales: commonScales("Pressure", "Pa")
      }
    });

    // 3. TEMPERATURE CHART
    const ctxTemp = document.getElementById("chart-temp").getContext("2d");
    this.charts.temp = new Chart(ctxTemp, {
      type: "line",
      data: {
        labels: [],
        datasets: [{
          label: "TEMPERATURE (°C)",
          borderColor: "#ffd600", // warning amber
          backgroundColor: "transparent",
          borderWidth: 1.5,
          pointRadius: 1,
          data: []
        }]
      },
      options: {
        ...commonOptions,
        scales: commonScales("Temperature", "°C")
      }
    });

    // 4. BATTERY VOLTAGE CHART
    const ctxVolt = document.getElementById("chart-volt").getContext("2d");
    this.charts.volt = new Chart(ctxVolt, {
      type: "line",
      data: {
        labels: [],
        datasets: [{
          label: "BATTERY VOLTAGE (V)",
          borderColor: "#00d0f6", // cyan
          backgroundColor: "rgba(0, 208, 246, 0.03)",
          borderWidth: 1.5,
          pointRadius: 1,
          data: []
        }]
      },
      options: {
        ...commonOptions,
        scales: {
          x: commonScales("Time", "").x,
          y: {
            title: { display: true, text: "VOLTAGE (V)", color: this.titleFontColor, font: { family: this.fontFamily, size: 10 } },
            grid: { color: this.gridColor },
            ticks: { color: this.tickFontColor, font: { family: this.fontFamily, size: 9 } },
            min: 3.0, // zoom on battery levels
            max: 4.5
          }
        }
      }
    });

    this.initTabControls();
  }

  // Push new packet variables and shift historical datasets
  updateCharts(p) {
    const timeLabel = p.missionTime.split(".")[0]; // extract seconds segment HH:MM:SS

    // Helper to push and shift datasets
    const pushData = (chartKey, datasetIdx, value) => {
      const chart = this.charts[chartKey];
      if (!chart) return;

      const labels = chart.data.labels;
      const data = chart.data.datasets[datasetIdx].data;

      data.push(value);
      if (datasetIdx === 0) {
        labels.push(timeLabel);
      }

      if (data.length > this.maxPoints) {
        data.shift();
        if (datasetIdx === 0) {
          labels.shift();
        }
      }
    };

    // Update datasets
    pushData("alt", 0, p.cAlt);
    pushData("alt", 1, p.cRate);
    this.charts.alt.update("none"); // "none" disables heavy layout re-draw animations

    pushData("press", 0, p.cPress);
    this.charts.press.update("none");

    pushData("temp", 0, p.cTemp);
    this.charts.temp.update("none");

    pushData("volt", 0, p.cVolt);
    this.charts.volt.update("none");
  }

  // Reset charts on ground buffer reset
  clearCharts() {
    Object.values(this.charts).forEach(chart => {
      chart.data.labels = [];
      chart.data.datasets.forEach(set => set.data = []);
      chart.update();
    });
  }

  // Handle Tab Switch Actions
  initTabControls() {
    const tabs = ["alt", "press", "temp", "volt"];
    
    tabs.forEach(t => {
      const tabBtn = document.getElementById(`tab-${t}`);
      const chartContainer = document.getElementById(`chart-container-${t}`);
      
      if (!tabBtn || !chartContainer) return;

      tabBtn.addEventListener("click", () => {
        // Toggle Active style on buttons
        tabs.forEach(otherT => {
          document.getElementById(`tab-${otherT}`).classList.remove("active-tab");
          document.getElementById(`chart-container-${otherT}`).classList.add("display-none");
        });

        tabBtn.classList.add("active-tab");
        chartContainer.classList.remove("display-none");
      });
    });
  }
}
