/* Plot to Home 3D preview: 58 Shirley St, Byron Bay (Kahale Beach House).
   Needs THREE (r128) and THREE.OrbitControls loaded first. Usage: mountPlot3D(el) */
(function () {
  var BASE = (document.currentScript && document.currentScript.src) ? document.currentScript.src.replace(/[^/]*$/, '') : 'media/plot3d/';
  var PXM = 60;                 // floor-plan pixels per metre
  var OX = 1242, OY = 752;      // plan point placed at the house centre
  var FF_DX = 740, FF_DY = 80;  // first-floor drawing offset onto the ground floor
  var GH = 2.7, SLAB = 0.2, FH = GH + SLAB; // wall height, slab, first floor level
  var GSCALE = 0.135;           // aerial metres per source pixel
  var ROT = -0.294;             // house/lot rotation on the aerial

  // [x0,y0,x1,y1, label, photo, tint]   (plan pixels)
  var GROUND = [
    [1000, 365, 1105, 580, 'Reception', null, '#e8d9bf'],
    [1105, 365, 1215, 580, 'Hall and stairs', 'entry', '#e8d9bf'],
    [1215, 365, 1465, 585, 'Living', 'living', '#e3c9a0'],
    [1075, 585, 1170, 845, 'Kitchen', 'kitchen', '#cfe0cf'],
    [1170, 585, 1490, 845, 'Dining', 'dining', '#e3c9a0'],
    [995, 845, 1210, 1085, 'Bedroom 4', 'bed4', '#cfc6e6'],
    [1210, 850, 1265, 920, '', null, '#ece8e0'],
    [1265, 850, 1385, 925, '', null, '#cfdde3'],
    [1210, 925, 1355, 1080, 'Ensuite', null, '#bfdbe6'],
    [1355, 850, 1470, 1140, 'Laundry', null, '#e2e2dc']
  ];
  var FIRST = [
    [245, 345, 360, 580, 'Bathroom', 'bath', '#bfdbe6'],
    [360, 345, 470, 610, 'Upstairs hall', null, '#e8d9bf'],
    [470, 345, 745, 610, 'Bedroom 1', 'bed1', '#cfc6e6'],
    [245, 585, 395, 615, '', null, '#ece8e0'],
    [245, 615, 460, 830, 'Bedroom 2', 'bed2', '#cfc6e6'],
    [460, 615, 700, 830, 'Master bedroom', 'master', '#e6c3cf'],
    [455, 830, 535, 950, '', null, '#ece8e0'],
    [535, 830, 790, 950, 'Master ensuite', 'ensuite', '#bfdbe6']
  ];
  var OUT_G = [[925, 370, 1000, 780], [1000, 580, 1075, 780], [1490, 590, 1590, 920], [1395, 1140, 1470, 1200]];
  var OUT_F = [[705, 565, 820, 825]]; // balcony
  var POOL = [1675, 150, 1840, 500], POOL_EDGE = [1605, 130, 1885, 510];

  function m(x, y) { return [(y - OY) / PXM, -(x - OX) / PXM]; } // plan px -> group (x,z); plan right = north
  function rectXZ(r, dx, dy) {
    var a = m(r[0] + (dx || 0), r[1] + (dy || 0)), b = m(r[2] + (dx || 0), r[3] + (dy || 0));
    return { x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), z0: Math.min(a[1], b[1]), z1: Math.max(a[1], b[1]) };
  }
  function ease(t) { t = Math.max(0, Math.min(1, t)); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function clamp01(t) { return Math.max(0, Math.min(1, t)); }

  function hipRoof(R, base, pitchDeg, over, mat) {
    var x0 = R.x0 - over, x1 = R.x1 + over, z0 = R.z0 - over, z1 = R.z1 + over;
    var w = x1 - x0, d = z1 - z0, h = Math.min(w, d) / 2 * Math.tan(pitchDeg * Math.PI / 180), v;
    if (w >= d) {
      var zc = (z0 + z1) / 2, rx0 = x0 + d / 2, rx1 = x1 - d / 2;
      v = [x0, 0, z0, x1, 0, z0, rx1, h, zc, x0, 0, z0, rx1, h, zc, rx0, h, zc,
           x1, 0, z1, x0, 0, z1, rx0, h, zc, x1, 0, z1, rx0, h, zc, rx1, h, zc,
           x0, 0, z1, x0, 0, z0, rx0, h, zc, x1, 0, z0, x1, 0, z1, rx1, h, zc];
    } else {
      var xc = (x0 + x1) / 2, rz0 = z0 + w / 2, rz1 = z1 - w / 2;
      v = [x0, 0, z1, x0, 0, z0, xc, h, rz0, x0, 0, z1, xc, h, rz0, xc, h, rz1,
           x1, 0, z0, x1, 0, z1, xc, h, rz1, x1, 0, z0, xc, h, rz1, xc, h, rz0,
           x0, 0, z0, x1, 0, z0, xc, h, rz0, x1, 0, z1, x0, 0, z1, xc, h, rz1];
    }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
    var mesh = new THREE.Mesh(g, mat); mesh.position.y = base; mesh.castShadow = true; return mesh;
  }

  window.mountPlot3D = function (el) {
    if (!window.THREE) { el.textContent = '3D preview could not load.'; return; }
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.innerHTML = '';
    var wrap = document.createElement('div');
    wrap.className = 'p3d';
    wrap.innerHTML = '<style>' +
      '.p3d{position:relative;width:100%;max-width:100%;aspect-ratio:16/10;min-height:260px;overflow:hidden;border-radius:14px;background:#dfe6e3;font-family:Inter,system-ui,sans-serif;color:#1d1b18;touch-action:none;user-select:none}' +
      '.p3d canvas{display:block;width:100%!important;height:100%!important;cursor:grab}' +
      '.p3d .lb{position:absolute;left:0;top:0;transform:translate(-50%,-50%);font-size:12px;font-weight:600;white-space:nowrap;pointer-events:none;background:rgba(255,255,255,.82);padding:2px 7px;border-radius:6px;transition:opacity .3s}' +
      '.p3d .lb.ph::after{content:" ●";color:#1f6f5c;font-size:9px}' +
      '.p3d .bar{position:absolute;top:10px;right:10px;left:10px;display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end;pointer-events:none}' +
      '.p3d .bar button{pointer-events:auto;font:600 12.5px Inter,system-ui,sans-serif;padding:7px 11px;border-radius:8px;border:0;background:rgba(255,255,255,.92);color:#1d1b18;cursor:pointer;box-shadow:0 1px 3px rgba(0,0,0,.15)}' +
      '.p3d .bar button.on{background:#1d1b18;color:#fff}' +
      '.p3d .cap{position:absolute;left:10px;top:10px;font-size:12px;font-weight:600;background:rgba(255,255,255,.9);padding:5px 9px;border-radius:8px;max-width:60%}' +
      '.p3d .hint{position:absolute;left:10px;bottom:10px;font-size:12px;background:rgba(255,255,255,.85);padding:4px 9px;border-radius:7px;transition:opacity .4s}' +
      '.p3d .card{position:absolute;right:10px;bottom:10px;width:min(240px,55%);background:#fff;border-radius:11px;overflow:hidden;box-shadow:0 6px 24px rgba(0,0,0,.25);transform:translateY(12px);opacity:0;pointer-events:none;transition:.25s}' +
      '.p3d .card.show{transform:none;opacity:1;pointer-events:auto}' +
      '.p3d .card img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;background:#eee}' +
      '.p3d .card div{padding:8px 11px;font-size:13px;font-weight:600;display:flex;justify-content:space-between;gap:8px;align-items:center}' +
      '.p3d .card small{display:block;font-weight:400;color:#6f6a62;font-size:11.5px}' +
      '.p3d .card button{border:0;background:#eee;border-radius:6px;font-size:12px;padding:3px 7px;cursor:pointer}' +
      '.p3d .card .np{padding:18px 11px;font-weight:400;color:#6f6a62;font-size:12.5px;display:block}' +
      '.p3d [hidden]{display:none!important}' +
      '.p3d .card,.p3d .bar{z-index:3}.p3d .lb{z-index:1}' +
      '@media (max-width:480px){.p3d .lb{font-size:10.5px;padding:1px 5px}.p3d .bar button{padding:6px 9px;font-size:11.5px}.p3d .cap{display:none}}' +
      '</style><div class="cap">58 Shirley St, Byron Bay: the real block</div>' +
      '<div class="bar"><button data-f="g">Ground floor</button><button data-f="f">Upstairs</button><button data-r>Replay build</button></div>' +
      '<div class="hint">Building the house on its block…</div>' +
      '<div class="card"><img alt=""><span class="np" hidden>No listing photo of this room yet.</span><div><span class="nm"></span><button>Close</button></div></div>';
    el.appendChild(wrap);
    var hint = wrap.querySelector('.hint'), card = wrap.querySelector('.card'), cimg = card.querySelector('img'), cnp = card.querySelector('.np'), cnm = card.querySelector('.nm');
    var fBtns = wrap.querySelectorAll('[data-f]');

    var renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    wrap.insertBefore(renderer.domElement, wrap.firstChild);

    var scene = new THREE.Scene(); scene.background = new THREE.Color('#dfe6e3');
    var cam = new THREE.PerspectiveCamera(40, 1.6, 0.5, 400);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xb9ae98, 0.75));
    var sun = new THREE.DirectionalLight(0xffffff, 0.7); sun.position.set(-18, 34, 14); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); var sc = sun.shadow.camera; sc.left = sc.bottom = -16; sc.right = sc.top = 16; sc.near = 1; sc.far = 90; sun.shadow.bias = -0.0008;
    scene.add(sun);

    // ground: real aerial, block cleared, lot outlined
    var tex = new THREE.TextureLoader().load(BASE + 'ground.jpg'); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 4;
    var gw = 480 * GSCALE, gd = 600 * GSCALE;
    var ground = new THREE.Mesh(new THREE.PlaneGeometry(gw, gd), new THREE.MeshLambertMaterial({ map: tex }));
    ground.rotation.x = -Math.PI / 2; ground.position.set((660 - 690) * GSCALE, 0, (540 - 470) * GSCALE); ground.receiveShadow = true;
    scene.add(ground);

    var house = new THREE.Group(); house.rotation.y = ROT; scene.add(house);
    var gGroup = new THREE.Group(), fGroup = new THREE.Group(); house.add(gGroup); house.add(fGroup);
    var wallMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 });
    var slabMat = new THREE.MeshStandardMaterial({ color: 0xd9d6cf, roughness: 1 });
    var deckMat = new THREE.MeshStandardMaterial({ color: 0xb99b74, roughness: 1 });
    var roofMat = new THREE.MeshStandardMaterial({ color: 0xa9b1b3, roughness: 0.7, transparent: true, side: THREE.DoubleSide });
    var waterMat = new THREE.MeshStandardMaterial({ color: 0x7cc3d6, roughness: 0.3 });
    var pick = [], labels = [], anim = [];

    function box(x0, x1, y0, y1, z0, z1, mat) {
      var b = new THREE.Mesh(new THREE.BoxGeometry(Math.max(x1 - x0, .01), Math.max(y1 - y0, .01), Math.max(z1 - z0, .01)), mat);
      b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); b.castShadow = true; b.receiveShadow = true; return b;
    }
    function bounds(list, dx, dy) {
      var B = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 };
      list.forEach(function (r) { var R = rectXZ(r, dx, dy); B.x0 = Math.min(B.x0, R.x0); B.x1 = Math.max(B.x1, R.x1); B.z0 = Math.min(B.z0, R.z0); B.z1 = Math.max(B.z1, R.z1); });
      return B;
    }
    function floor(list, dx, dy, grp, floorName, wallStart, wallMat, slabMat) {
      var slabB = bounds(list, dx, dy);
      var slab = box(slabB.x0 - .1, slabB.x1 + .1, -SLAB, 0, slabB.z0 - .1, slabB.z1 + .1, slabMat); grp.add(slab);
      anim.push({ o: slab, kind: 'slab', t0: wallStart - 1.1, t1: wallStart - 0.2 });
      list.forEach(function (r, i) {
        var R = rectXZ(r, dx, dy), T = 0.12, y = GH;
        var f = box(R.x0, R.x1, 0.005, 0.03, R.z0, R.z1, new THREE.MeshStandardMaterial({ color: r[6], roughness: 1 }));
        f.castShadow = false; grp.add(f);
        if (r[4]) { f.userData = { name: r[4], photo: r[5], floor: floorName, base: new THREE.Color(r[6]) }; pick.push(f); }
        var walls = new THREE.Group();
        walls.add(box(R.x0, R.x1, 0, y, R.z0, R.z0 + T, wallMat)); walls.add(box(R.x0, R.x1, 0, y, R.z1 - T, R.z1, wallMat));
        walls.add(box(R.x0, R.x0 + T, 0, y, R.z0, R.z1, wallMat)); walls.add(box(R.x1 - T, R.x1, 0, y, R.z0, R.z1, wallMat));
        grp.add(walls);
        var t0 = wallStart + i * 0.12; anim.push({ o: walls, kind: 'rise', t0: t0, t1: t0 + 1.0 });
        if (r[4]) {
          var lb = document.createElement('div'); lb.className = 'lb' + (r[5] ? ' ph' : ''); lb.textContent = r[4]; wrap.appendChild(lb);
          labels.push({ el: lb, p: new THREE.Vector3((R.x0 + R.x1) / 2, 0.4, (R.z0 + R.z1) / 2), grp: grp, floor: floorName });
        }
      });
      return slabB;
    }
    var gB = floor(GROUND, 0, 0, gGroup, 'g', 2.2, wallMat, slabMat);
    OUT_G.forEach(function (r) { var R = rectXZ(r); var d = box(R.x0, R.x1, -0.15, 0.0, R.z0, R.z1, deckMat); gGroup.add(d); anim.push({ o: d, kind: 'slab', t0: 1.4, t1: 2.2 }); });
    var pe = rectXZ(POOL_EDGE), pw = rectXZ(POOL);
    var pav = box(pe.x0, pe.x1, -0.18, 0.0, pe.z0, pe.z1, slabMat); gGroup.add(pav); anim.push({ o: pav, kind: 'slab', t0: 1.2, t1: 2.0 });
    var wat = box(pw.x0, pw.x1, -0.17, 0.02, pw.z0, pw.z1, waterMat); wat.castShadow = false; gGroup.add(wat); anim.push({ o: wat, kind: 'slab', t0: 1.6, t1: 2.4 });
    fGroup.position.y = FH;
    var wallMatF = wallMat.clone(), slabMatF = slabMat.clone(), deckMatF = deckMat.clone();
    var fB = floor(FIRST, FF_DX, FF_DY, fGroup, 'f', 5.0, wallMatF, slabMatF);
    OUT_F.forEach(function (r) { var R = rectXZ(r, FF_DX, FF_DY); var d = box(R.x0, R.x1, -0.15, 0, R.z0, R.z1, deckMatF); fGroup.add(d); anim.push({ o: d, kind: 'slab', t0: 4.4, t1: 5.0 }); });
    var roofG = hipRoof(gB, GH, 5, 0.45, roofMat); gGroup.add(roofG);
    var roofF = hipRoof(fB, GH, 22, 0.5, roofMat); fGroup.add(roofF);
    anim.push({ o: roofG, kind: 'drop', t0: 6.3, t1: 7.2 }); anim.push({ o: roofF, kind: 'drop', t0: 6.7, t1: 7.6 });

    var controls = new THREE.OrbitControls(cam, renderer.domElement);
    controls.enableDamping = true; controls.maxPolarAngle = 1.35; controls.minDistance = 8; controls.maxDistance = 70; controls.enablePan = false; controls.enabled = false;

    var CAM_A = new THREE.Vector3(0.01, 78, 6), CAM_B0 = new THREE.Vector3(-14, 20, 21), CAM_B = CAM_B0.clone(), moved = false, TGT = new THREE.Vector3(0, 1.5, 0);
    var END = 9.4, t = 0, last = performance.now(), mode = 'build', floorSel = 'f', fLift = 0, fTarget = 0, sel = null;

    function apply(tt) {
      anim.forEach(function (a) {
        var k = ease((tt - a.t0) / (a.t1 - a.t0));
        if (a.kind === 'rise') { a.o.scale.y = Math.max(k * (1 - 0.5 * ease((tt - 8.0) / 1.2)), 0.0001); a.o.visible = k > 0; }
        else if (a.kind === 'slab') { a.o.visible = k > 0; a.o.scale.set(1, Math.max(k, .0001), 1); }
        else if (a.kind === 'drop') { a.o.visible = k > 0; a.o.position.y = GH + (1 - k) * 4; }
      });
      var off = ease((tt - 8.0) / 1.2);              // roof lifts away into the model view
      roofMat.opacity = 1 - off; roofG.position.y += off * 3; roofF.position.y += off * 3;
      if (off >= 1) { roofG.visible = roofF.visible = false; }
      if (mode === 'build') { cam.position.lerpVectors(CAM_A, CAM_B, ease(tt / 8.2)); cam.lookAt(TGT); }
    }
    function setFloor(f) {
      floorSel = f; fTarget = f === 'g' ? 1 : 0;
      fBtns.forEach(function (b) { b.classList.toggle('on', b.dataset.f === f); });
      closeCard();
    }
    function toModel() {
      mode = 'model'; controls.target.copy(TGT); controls.enabled = true; controls.update();
      hint.textContent = 'Drag to turn · tap a room'; setFloor('g');
    }
    function replay() { moved = false; mode = 'build'; t = 0; controls.enabled = false; fTarget = 0; fLift = 0; closeCard(); hint.textContent = 'Building the house on its block…'; hint.style.opacity = 1; fBtns.forEach(function (b) { b.classList.remove('on'); }); }
    function closeCard() { card.classList.remove('show'); if (sel) { sel.material.color.copy(sel.userData.base); sel = null; } }
    function openCard(o) {
      closeCard(); sel = o; o.material.color.set('#9fd3c2');
      cnm.innerHTML = ''; cnm.appendChild(document.createTextNode(o.userData.name));
      var s = document.createElement('small'); s.textContent = o.userData.floor === 'g' ? 'Ground floor' : 'Upstairs'; cnm.appendChild(s);
      if (o.userData.photo) { cimg.hidden = false; cnp.hidden = true; cimg.src = BASE + o.userData.photo + '.jpg'; cimg.alt = o.userData.name + ', listing photo'; }
      else { cimg.hidden = true; cnp.hidden = false; }
      card.classList.add('show');
    }
    fBtns.forEach(function (b) { b.onclick = function () { if (mode !== 'model') { t = END; apply(t); toModel(); } setFloor(b.dataset.f); }; });
    wrap.querySelector('[data-r]').onclick = replay;
    card.querySelector('button').onclick = closeCard;

    var ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), down = null;
    renderer.domElement.addEventListener('pointerdown', function (e) { down = [e.clientX, e.clientY]; if (mode === 'model') moved = true; });
    renderer.domElement.addEventListener('pointerup', function (e) {
      if (!down || Math.abs(e.clientX - down[0]) + Math.abs(e.clientY - down[1]) > 6) return;
      if (mode !== 'model') { t = END; apply(t); toModel(); return; }
      var r = renderer.domElement.getBoundingClientRect();
      ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, cam);
      var vis = pick.filter(function (p) { return floorSel === 'g' ? p.userData.floor === 'g' : true; });
      var hit = ray.intersectObjects(vis, false)[0];
      if (hit) openCard(hit.object); else closeCard();
    });

    function size() {
      var w = wrap.clientWidth, h = wrap.clientHeight || Math.round(w / 1.6);
      renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = 40; cam.updateProjectionMatrix();
      CAM_B.copy(CAM_B0).multiplyScalar(w < 520 ? 0.62 : 1);
      if (mode === 'model' && !moved) { cam.position.copy(CAM_B); controls.update(); }
    }
    size(); if (window.ResizeObserver) new ResizeObserver(size).observe(wrap); else addEventListener('resize', size);

    var v = new THREE.Vector3();
    function frame(now) {
      var dt = Math.min((now - last) / 1000, 0.25); last = now;
      if (mode === 'build') { t += dt; apply(t); if (t >= END) toModel(); }
      fLift += (fTarget - fLift) * Math.min(1, dt * 6);
      fGroup.position.y = FH + fLift * 7; fGroup.visible = fLift < 0.97;
      fGroup.traverse(function (o) { if (o.material && o.material !== roofMat) { o.material.transparent = fLift > 0.01; o.material.opacity = 1 - fLift; } });
      if (mode === 'model') controls.update();
      renderer.render(scene, cam);
      var w = wrap.clientWidth, h = wrap.clientHeight, show = mode === 'model';
      labels.forEach(function (L) {
        var on = show && (L.floor === 'f' ? floorSel === 'f' : floorSel === 'g');
        if (!on) { L.el.style.opacity = 0; return; }
        v.copy(L.p); L.grp.localToWorld(v); v.project(cam);
        L.el.style.opacity = v.z < 1 ? 1 : 0;
        L.el.style.transform = 'translate(' + ((v.x + 1) / 2 * w) + 'px,' + ((1 - v.y) / 2 * h) + 'px) translate(-50%,-50%)';
      });
      raf = requestAnimationFrame(frame);
    }
    if (reduce) { t = END; apply(t); toModel(); }
    var raf = requestAnimationFrame(frame);
    return { seek: function (x) { mode = 'build'; t = x; apply(t); if (t >= END) toModel(); }, replay: replay, destroy: function () { cancelAnimationFrame(raf); renderer.dispose(); el.innerHTML = ''; } };
  };
})();
