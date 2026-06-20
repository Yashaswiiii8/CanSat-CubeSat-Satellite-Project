/**
 * GPS Tracking Map Component using Leaflet.js
 * Renders the ground track flight path trail and computes distance from GCS.
 */

export class TelemetryMap {
  constructor() {
    this.map = null;
    this.pathLine = null;
    
    // Base station location (Ground Station)
    this.baseLatLng = [17.5932, 78.1235];
    this.currentLatLng = null;
    
    // Map markers
    this.baseMarker = null;
    this.payloadMarker = null;
    this.radioLinkLine = null; // dashed line from ground station to payload
    
    // Path coordinates buffer
    this.pathCoordinates = [];
  }

  // Initialize Map
  init() {
    // Mount leaflet map inside div
    this.map = L.map("live-map", {
      center: this.baseLatLng,
      zoom: 15,
      zoomControl: true,
      attributionControl: false
    });

    // High-readability standard color map tiles (similar to Google Maps style)
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(this.map);

    // Create a custom pulsing div icon for the Ground Station base
    const baseIcon = L.divIcon({
      className: 'custom-gs-marker',
      html: '<div style="width:12px; height:12px; border-radius:50%; background-color:#34a853; border:2px solid #fff; box-shadow:0 1px 4px rgba(0,0,0,0.4);"></div>',
      iconSize: [12, 12],
      iconAnchor: [6, 6]
    });

    // Place Base Station Marker
    this.baseMarker = L.marker(this.baseLatLng, { icon: baseIcon })
      .addTo(this.map)
      .bindPopup("GCS GROUND STATION Alpha");

    // Flight path trail line (Google Blue)
    this.pathLine = L.polyline([], {
      color: "#1a73e8",
      weight: 4,
      opacity: 0.9,
      dashArray: "1"
    }).addTo(this.map);

    // Wireless RF Link vector (Google Red)
    this.radioLinkLine = L.polyline([], {
      color: "#ea4335",
      weight: 2,
      opacity: 0.7,
      dashArray: "6, 8"
    }).addTo(this.map);
  }

  // Update tracking location and draw vectors
  updateMap(lat, lng) {
    if (!this.map) return;

    // Treat invalid or zero coordinate states (e.g. GPS loss faults) as offline
    if (lat === 0.0 || lng === 0.0) {
      if (this.payloadMarker) {
        this.map.removeLayer(this.payloadMarker);
        this.payloadMarker = null;
      }
      this.radioLinkLine.setLatLngs([]);
      document.getElementById("map-dist-gs").innerText = "NO LINK";
      document.getElementById("map-dist-gs").className = "text-critical";
      return;
    }

    const newPos = [lat, lng];
    this.currentLatLng = newPos;

    // Create pulsing Cyan circle icon for the dynamic CanSat marker
    if (!this.payloadMarker) {
      const payloadIcon = L.divIcon({
        className: 'custom-payload-marker',
        html: '<div class="active-pulse" style="width:14px; height:14px; border-radius:50%; background-color:#1a73e8; border:2px solid #fff; box-shadow:0 2px 6px rgba(0,0,0,0.4);"></div>',
        iconSize: [14, 14],
        iconAnchor: [7, 7]
      });

      this.payloadMarker = L.marker(newPos, { icon: payloadIcon }).addTo(this.map);
    } else {
      this.payloadMarker.setLatLng(newPos);
    }

    // Append to flight track trail
    this.pathCoordinates.push(newPos);
    this.pathLine.setLatLngs(this.pathCoordinates);

    // Redundant radio link vector updates
    this.radioLinkLine.setLatLngs([this.baseLatLng, newPos]);

    // Calculate Ground Station absolute distance using Leaflet's geodesic formula
    const distanceMeters = this.map.distance(this.baseLatLng, newPos);
    
    const distEl = document.getElementById("map-dist-gs");
    distEl.innerText = `${distanceMeters.toFixed(1)} m`;
    distEl.className = "text-cyan";

    // Auto-center map on payload position
    this.map.panTo(newPos);
  }

  // Clear track maps during wipes
  clearMap() {
    this.pathCoordinates = [];
    if (this.pathLine) this.pathLine.setLatLngs([]);
    if (this.radioLinkLine) this.radioLinkLine.setLatLngs([]);
    
    if (this.payloadMarker) {
      this.map.removeLayer(this.payloadMarker);
      this.payloadMarker = null;
    }

    if (this.map) {
      this.map.setView(this.baseLatLng, 15);
    }

    document.getElementById("map-dist-gs").innerText = "0.0 m";
    document.getElementById("map-dist-gs").className = "text-cyan";
  }
}
