/**
 * 3D CanSat Attitude Orientation Module (Three.js / WebGL)
 * Renders a high-precision aerospace instrumentation attitude indicator.
 */

export class TelemetryOrientation {
  constructor() {
    this.container = null;
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    
    // 3D Objects
    this.instrumentGroup = null; // Contains CanSat model + local axes
    this.cansatModel = null;
    this.axesHelper = null;
    this.horizonDisk = null;
    
    this.animationFrameId = null;
  }

  // Initialize WebGL Scene
  init() {
    this.container = document.getElementById("canvas-3d-container");
    if (!this.container) return;

    const width = this.container.clientWidth;
    const height = this.container.clientHeight;

    // 1. Create Scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0e121a); // match GCS panel background

    // 2. Set up Camera (Orthographic or Perspective)
    // Perspective provides great depth feel
    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    this.camera.position.set(4, 3, 5);
    this.camera.lookAt(0, 0, 0);

    // 3. Create WebGL Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.container.appendChild(this.renderer.domElement);

    // 4. Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
    this.scene.add(ambientLight);

    const dirLight1 = new THREE.DirectionalLight(0x00d0f6, 0.8); // Cyan tint directional
    dirLight1.position.set(5, 10, 5);
    this.scene.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0xffffff, 0.3);
    dirLight2.position.set(-5, -5, -5);
    this.scene.add(dirLight2);

    // 5. Build Group Elements
    this.instrumentGroup = new THREE.Group();
    this.scene.add(this.instrumentGroup);

    // Create stable GCS Artificial Horizon Disk (static reference frame)
    this.buildHorizonReference();

    // Create 3D wireframe CanSat assembly
    this.buildCanSatModel();

    // Render loop
    this.animate();

    // Handle responsive resize
    window.addEventListener("resize", this.handleResize.bind(this));
  }

  // Builds a flat reference grid overlay
  buildHorizonReference() {
    const horizonGeo = new THREE.RingGeometry(1.6, 1.7, 64);
    const horizonMat = new THREE.MeshBasicMaterial({
      color: 0x2f3c55,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.5
    });
    const horizonRing = new THREE.Mesh(horizonGeo, horizonMat);
    horizonRing.rotation.x = Math.PI / 2; // Flat on ground XZ plane
    this.scene.add(horizonRing);

    // Add clean polar grid guidelines
    const gridHelper = new THREE.GridHelper(3.2, 8, 0x2f3c55, 0x1b2230);
    gridHelper.position.y = -0.01; // offset slightly down
    this.scene.add(gridHelper);
  }

  // Renders a multi-ringed mechanical CanSat structure
  buildCanSatModel() {
    const group = new THREE.Group();

    // Structural cylinder skeleton
    const cylGeo = new THREE.CylinderGeometry(0.6, 0.6, 1.4, 16, 4, true);
    const wireframe = new THREE.WireframeGeometry(cylGeo);
    const cylLine = new THREE.LineSegments(
      wireframe,
      new THREE.LineBasicMaterial({ color: 0x00d0f6, linewidth: 1.5 }) // Neon Cyan wiring
    );
    group.add(cylLine);

    // Upper structural ring plate
    const plateGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.05, 16);
    const plateMat = new THREE.MeshStandardMaterial({
      color: 0x1c2536,
      roughness: 0.4,
      metalness: 0.8
    });
    
    const topPlate = new THREE.Mesh(plateGeo, plateMat);
    topPlate.position.y = 0.7;
    group.add(topPlate);

    // Bottom plate
    const bottomPlate = topPlate.clone();
    bottomPlate.position.y = -0.7;
    group.add(bottomPlate);

    // Internal payload battery tray wireframe (visual realism)
    const trayGeo = new THREE.BoxGeometry(0.3, 1.1, 0.3);
    const trayWire = new THREE.WireframeGeometry(trayGeo);
    const tray = new THREE.LineSegments(
      trayWire,
      new THREE.LineBasicMaterial({ color: 0x00e676, opacity: 0.6, transparent: true }) // Green payload tray
    );
    group.add(tray);

    // Add local coordinate axes helper centered on CanSat
    // Red: X (Pitch), Green: Y (Yaw), Blue: Z (Roll)
    const localAxes = new THREE.AxesHelper(1.2);
    group.add(localAxes);

    this.cansatModel = group;
    this.instrumentGroup.add(this.cansatModel);
  }

  // Update roll/pitch/yaw angles dynamically (Euler rotations)
  updateOrientation(roll, pitch, yaw) {
    if (!this.cansatModel) return;

    // Convert GCS degrees to WebGL radians
    const radRoll = THREE.MathUtils.degToRad(roll);
    const radPitch = THREE.MathUtils.degToRad(pitch);
    const radYaw = THREE.MathUtils.degToRad(yaw);

    // Apply aerospace standard Z-X-Y intrinsic rotation
    const euler = new THREE.Euler(radPitch, radYaw, radRoll, "YXZ");
    this.cansatModel.setRotationFromEuler(euler);
  }

  // Render Loop
  animate() {
    this.animationFrameId = requestAnimationFrame(this.animate.bind(this));
    
    // Slow ambient rotation of static environment grids for visual depth
    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  handleResize() {
    if (!this.container || !this.renderer || !this.camera) return;
    
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(width, height);
  }

  // Shutdown WebGL context to avoid GPU memory leaks
  destroy() {
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
    }
    
    if (this.renderer) {
      this.renderer.dispose();
      const dom = this.renderer.domElement;
      if (dom && dom.parentNode) {
        dom.parentNode.removeChild(dom);
      }
    }
    
    window.removeEventListener("resize", this.handleResize);
  }
}
