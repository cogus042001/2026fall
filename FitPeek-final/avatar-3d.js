function makeAvatarViewer(canvas, onRotate = () => {}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  } catch {
    const message = document.createElement("p");
    fitPeekLanguage.message(message, "webglError");
    canvas.replaceWith(message);
    return { update() {}, turn() {}, showGarment() {} };
  }
  const T = THREE;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, .01, 20);
  scene.add(new T.HemisphereLight(0xf4f6ff, 0xb2b5be, 1.95));
  const key = new T.DirectionalLight(0xfffcfa, 1.55);
  key.position.set(-3, 4, 4);
  const rim = new T.DirectionalLight(0xf3f6ff, .85);
  rim.position.set(3, 2, -2);
  scene.add(key, rim);
  const platform = new T.Mesh(new T.CircleGeometry(.39, 64),
    new T.MeshStandardMaterial({ color: 0x5f6064, roughness: 1 }));
  platform.rotation.x = -Math.PI / 2;
  scene.add(platform);
  let model;
  let angle = 0;
  let drag;
  let garmentVisible=true;
  function draw() {
    const { width, height } = canvas.getBoundingClientRect();
    if (!model || width < 1 || height < 1) return;
    renderer.setSize(width, height, false);
    const center = model.userData.centerHeight * model.scale.y;
    const half = Math.max(center + .065, .41 * height / width * model.scale.y);
    camera.left = -half * width / height;
    camera.right = half * width / height;
    camera.top = half;
    camera.bottom = -half;
    camera.position.set(0, center + .08, 4);
    camera.lookAt(0, center, 0);
    camera.updateProjectionMatrix();
    model.rotation.y = angle * Math.PI / 180;
    renderer.render(scene, camera);
  }
  function turn(value) {
    angle = ((value % 360) + 360) % 360;
    canvas.dataset.angle = String(Math.round(angle));
    onRotate(Math.round(angle));
    draw();
  }
  canvas.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, angle };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (drag?.id === event.pointerId) turn(drag.angle + (event.clientX - drag.x) * 1.3);
  });
  canvas.addEventListener("lostpointercapture", () => { drag = undefined; });
  canvas.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    turn(angle + (event.key === "ArrowRight" ? 15 : -15));
  });
  new ResizeObserver(draw).observe(canvas);
  return {
    turn,
    showGarment(visible) {
      garmentVisible=visible;
      model?.userData.showGarment(visible);
      draw();
    },
    update(body, garment, profile) {
      if (model) {
        scene.remove(model);
        const materials = new Set();
        model.traverse((object) => {
          if (!object.isMesh) return;
          object.geometry.dispose();
          for(const material of [].concat(object.material)) materials.add(material);
        });
        const textures=new Set();
        materials.forEach(surface=>{
          if(surface.map)textures.add(surface.map);
          if(surface.bumpMap)textures.add(surface.bumpMap);
          surface.dispose();
        });
        textures.forEach(texture=>texture.dispose());
      }
      model = buildAvatarModel(body, garment, profile);
      model.userData.centerHeight = profile.displayHead ? .85 : .74;
      model.userData.showGarment(garmentVisible);
      scene.add(model);
      canvas.dataset.geometry = "3d";
      draw();
      return model.userData.measurements;
    },
  };
}
