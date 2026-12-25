// Blocky Obby — Roblox-style 3D Parkour Game using Three.js

const stageEl = document.getElementById("stage-val");
const coinsEl = document.getElementById("coins-val");
const timeEl = document.getElementById("time-val");
const toastEl = document.getElementById("toast");
const winModal = document.getElementById("win-modal");
const winStatsEl = document.getElementById("win-stats");
const playAgainBtn = document.getElementById("play-again-btn");

const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playBeep(freq, duration, type = "sine", vol = 0.08) {
  if (audioCtx.state === "suspended") audioCtx.resume();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  gain.gain.setValueAtTime(vol, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x7ec8f8);
scene.fog = new THREE.Fog(0x7ec8f8, 60, 190);

const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 300);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const hemiLight = new THREE.HemisphereLight(0xffffff, 0x446688, 0.75);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 0.9);
dirLight.position.set(30, 50, 25);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(2048, 2048);
dirLight.shadow.camera.near = 5;
dirLight.shadow.camera.far = 160;
const d = 60;
dirLight.shadow.camera.left = -d;
dirLight.shadow.camera.right = d;
dirLight.shadow.camera.top = d;
dirLight.shadow.camera.bottom = -d;
scene.add(dirLight);

function createClouds() {
  const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 16; i++) {
    const cloud = new THREE.Mesh(
      new THREE.BoxGeometry(8 + Math.random() * 10, 2.2, 5 + Math.random() * 6),
      cloudMat
    );
    cloud.position.set((Math.random() - 0.5) * 140, 22 + Math.random() * 18, -Math.random() * 140 + 20);
    scene.add(cloud);
  }
}
createClouds();

function createPlayerMesh() {
  const group = new THREE.Group();
  const yellowMat = new THREE.MeshLambertMaterial({ color: 0xfacc15 });
  const blueMat = new THREE.MeshLambertMaterial({ color: 0x2563eb });
  const greenMat = new THREE.MeshLambertMaterial({ color: 0x16a34a });

  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.9, 0.45), greenMat);
  leftLeg.position.set(-0.26, 0.45, 0);
  leftLeg.castShadow = true;

  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.9, 0.45), greenMat);
  rightLeg.position.set(0.26, 0.45, 0);
  rightLeg.castShadow = true;

  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.0, 0.5), blueMat);
  torso.position.set(0, 1.4, 0);
  torso.castShadow = true;

  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.95, 0.42), yellowMat);
  leftArm.position.set(-0.74, 1.4, 0);
  leftArm.castShadow = true;

  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.95, 0.42), yellowMat);
  rightArm.position.set(0.74, 1.4, 0);
  rightArm.castShadow = true;

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.72, 0.72), yellowMat);
  head.position.set(0, 2.3, 0);
  head.castShadow = true;

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111827 });
  const leftEye = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.05), eyeMat);
  leftEye.position.set(-0.15, 2.36, -0.37);
  const rightEye = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.05), eyeMat);
  rightEye.position.set(0.15, 2.36, -0.37);

  group.add(leftLeg, rightLeg, torso, leftArm, rightArm, head, leftEye, rightEye);
  group.userData = { leftLeg, rightLeg, leftArm, rightArm };
  return group;
}

const playerMesh = createPlayerMesh();
scene.add(playerMesh);

const platforms = [];
const hazards = [];
const checkpoints = [];
const coins = [];
let finishPad = null;

function addPlatform(x, y, z, w, h, d, color = 0x64748b, move = null) {
  const mat = new THREE.MeshLambertMaterial({ color });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  scene.add(mesh);
  const plat = { mesh, basePos: new THREE.Vector3(x, y, z), size: new THREE.Vector3(w, h, d), move, delta: new THREE.Vector3() };
  platforms.push(plat);
  return plat;
}

function addLava(x, y, z, w, h, d) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.6 });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  scene.add(mesh);
  hazards.push({ mesh, size: new THREE.Vector3(w, h, d) });
}

function addCheckpoint(x, y, z, stageNum) {
  const mat = new THREE.MeshLambertMaterial({ color: 0x38bdf8 });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.25, 2.8), mat);
  mesh.position.set(x, y + 0.12, z);
  mesh.receiveShadow = true;
  scene.add(mesh);
  checkpoints.push({ mesh, stageNum, spawnPos: new THREE.Vector3(x, y + 1.0, z), activated: stageNum === 1 });
  if (stageNum === 1) mat.color.setHex(0x22c55e);
}

function addCoin(x, y, z) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.35 });
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.15, 16), mat);
  mesh.rotation.x = Math.PI / 2;
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  scene.add(mesh);
  coins.push({ mesh, collected: false });
}

function buildObby() {
  addPlatform(0, 0, 0, 8, 1, 8, 0x475569);
  addCheckpoint(0, 0.5, 0, 1);
  addPlatform(0, 0.5, -8, 4, 1, 4, 0x3b82f6);
  addCoin(0, 2.0, -8);
  addPlatform(0, 1.0, -15, 4, 1, 4, 0x3b82f6);
  addCoin(0, 2.5, -15);
  addPlatform(0, 1.5, -22, 6, 1, 6, 0x475569);
  addCheckpoint(0, 2.0, -22, 2);

  addPlatform(0, 1.5, -31, 6, 1, 8, 0x64748b);
  addLava(0, 2.1, -29.5, 6, 0.35, 1.4);
  addCoin(0, 3.2, -31);
  addLava(0, 2.1, -33.0, 6, 0.35, 1.4);
  addPlatform(-4, 2.2, -40, 3.5, 1, 3.5, 0x8b5cf6);
  addCoin(-4, 3.6, -40);
  addPlatform(4, 2.7, -46, 3.5, 1, 3.5, 0x8b5cf6);
  addCoin(4, 4.1, -46);
  addPlatform(0, 3.0, -54, 6, 1, 6, 0x475569);
  addCheckpoint(0, 3.5, -54, 3);

  addPlatform(0, 3.0, -64, 4.2, 1, 4.2, 0xf59e0b, { axis: "x", range: 4.5, speed: 1.6, phase: 0 });
  addCoin(0, 4.6, -64);
  addPlatform(0, 3.4, -73, 4.2, 1, 4.2, 0xf59e0b, { axis: "x", range: 4.5, speed: 1.8, phase: Math.PI });
  addCoin(0, 5.0, -73);
  addPlatform(0, 3.8, -82, 6, 1, 6, 0x475569);
  addCheckpoint(0, 4.3, -82, 4);

  addPlatform(-2.2, 4.0, -91, 1.6, 1, 8, 0x10b981);
  addCoin(-2.2, 5.4, -91);
  addPlatform(2.2, 4.0, -91, 1.6, 1, 8, 0x10b981);
  addCoin(2.2, 5.4, -91);
  addPlatform(0, 5.0, -101, 4, 1, 4, 0xec4899, { axis: "y", range: 2.0, speed: 1.7, phase: 0 });
  addCoin(0, 7.6, -101);
  addPlatform(0, 6.5, -110, 6, 1, 6, 0x475569);
  addCheckpoint(0, 7.0, -110, 5);

  addPlatform(0, 7.0, -119, 3.2, 1, 3.2, 0x3b82f6);
  addCoin(0, 8.4, -119);
  addPlatform(0, 7.6, -127, 3.2, 1, 3.2, 0x3b82f6);
  addCoin(0, 9.0, -127);

  addPlatform(0, 8.0, -138, 10, 1, 10, 0xfacc15);
  const finishMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xeab308, emissiveIntensity: 0.45 });
  finishPad = new THREE.Mesh(new THREE.BoxGeometry(4, 0.35, 4), finishMat);
  finishPad.position.set(0, 8.68, -138);
  scene.add(finishPad);
}
buildObby();

const keys = {};
window.addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (e.code === "KeyR") respawnPlayer();
});
window.addEventListener("keyup", (e) => { keys[e.code] = false; });

let camYaw = 0;
let camPitch = 0.38;
let camDist = 9.5;
let isDragging = false;
let prevMouse = { x: 0, y: 0 };

window.addEventListener("mousedown", (e) => { isDragging = true; prevMouse = { x: e.clientX, y: e.clientY }; });
window.addEventListener("mouseup", () => { isDragging = false; });
window.addEventListener("mousemove", (e) => {
  if (!isDragging) return;
  const dx = e.clientX - prevMouse.x;
  const dy = e.clientY - prevMouse.y;
  prevMouse = { x: e.clientX, y: e.clientY };
  camYaw -= dx * 0.006;
  camPitch = Math.max(0.1, Math.min(1.15, camPitch + dy * 0.005));
});
window.addEventListener("wheel", (e) => { camDist = Math.max(5, Math.min(18, camDist + e.deltaY * 0.005)); });

const playerHalf = new THREE.Vector3(0.45, 0, 0.45);
const playerHeight = 2.6;
let playerPos = new THREE.Vector3(0, 1.5, 0);
let playerVel = new THREE.Vector3(0, 0, 0);
let spawnPos = new THREE.Vector3(0, 1.5, 0);
let currentStage = 1;
let coinCount = 0;
let onGround = false;
let coyoteTimer = 0;
let startTime = performance.now();
let finished = false;
let toastTimer = null;

function showToast(msg, color = "#22c55e") {
  toastEl.textContent = msg;
  toastEl.style.background = color;
  toastEl.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add("hidden"), 1800);
}

function respawnPlayer() {
  playerPos.copy(spawnPos);
  playerVel.set(0, 0, 0);
  onGround = false;
  playBeep(220, 0.16, "sawtooth", 0.07);
}

function resetGame() {
  finished = false;
  winModal.classList.add("hidden");
  currentStage = 1;
  spawnPos.set(0, 1.5, 0);
  coinCount = 0;
  coinsEl.textContent = `0 / ${coins.length}`;
  stageEl.textContent = `1 / ${checkpoints.length}`;
  for (const cp of checkpoints) {
    cp.activated = cp.stageNum === 1;
    cp.mesh.material.color.setHex(cp.activated ? 0x22c55e : 0x38bdf8);
  }
  for (const c of coins) { c.collected = false; c.mesh.visible = true; }
  startTime = performance.now();
  respawnPlayer();
}
playAgainBtn.addEventListener("click", resetGame);

function formatTime(ms) {
  const sec = Math.floor(ms / 1000);
  return `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
}

let lastTime = performance.now();
let animWalk = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  const elapsed = (now - startTime) / 1000;

  for (const p of platforms) {
    if (!p.move) continue;
    const oldPos = p.mesh.position.clone();
    const offset = Math.sin(elapsed * p.move.speed + p.move.phase) * p.move.range;
    p.mesh.position.copy(p.basePos);
    p.mesh.position[p.move.axis] += offset;
    p.delta.subVectors(p.mesh.position, oldPos);
  }

  for (const c of coins) { if (!c.collected) c.mesh.rotation.z += dt * 3; }

  if (!finished) {
    timeEl.textContent = formatTime(now - startTime);
    let moveX = 0, moveZ = 0;
    if (keys["KeyW"] || keys["ArrowUp"]) moveZ -= 1;
    if (keys["KeyS"] || keys["ArrowDown"]) moveZ += 1;
    if (keys["KeyA"] || keys["ArrowLeft"]) moveX -= 1;
    if (keys["KeyD"] || keys["ArrowRight"]) moveX += 1;

    const speed = (keys["ShiftLeft"] || keys["ShiftRight"]) ? 12.5 : 8.5;
    const inputVec = new THREE.Vector3(moveX, 0, moveZ);
    if (inputVec.lengthSq() > 0) {
      inputVec.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), camYaw);
      playerVel.x = inputVec.x * speed;
      playerVel.z = inputVec.z * speed;
      playerMesh.rotation.y = Math.atan2(-inputVec.x, -inputVec.z);
      animWalk += dt * (speed * 1.4);
    } else {
      playerVel.x *= 0.78;
      playerVel.z *= 0.78;
    }

    if (onGround) coyoteTimer = 0.12;
    else coyoteTimer = Math.max(0, coyoteTimer - dt);

    if (keys["Space"] && coyoteTimer > 0) {
      playerVel.y = 13.5;
      onGround = false;
      coyoteTimer = 0;
      playBeep(520, 0.1, "triangle", 0.06);
    }

    playerVel.y -= 32 * dt;
    const prevY = playerPos.y;
    playerPos.x += playerVel.x * dt;
    playerPos.z += playerVel.z * dt;
    playerPos.y += playerVel.y * dt;

    onGround = false;
    for (const p of platforms) {
      const pos = p.mesh.position;
      const hx = p.size.x / 2 + playerHalf.x;
      const hz = p.size.z / 2 + playerHalf.z;
      const top = pos.y + p.size.y / 2;
      const bottom = pos.y - p.size.y / 2;

      if (Math.abs(playerPos.x - pos.x) <= hx && Math.abs(playerPos.z - pos.z) <= hz) {
        if (playerVel.y <= 0 && prevY >= top - 0.35 && playerPos.y <= top) {
          playerPos.y = top;
          playerVel.y = 0;
          onGround = true;
          if (p.move) playerPos.add(p.delta);
        } else if (playerPos.y + playerHeight > bottom && playerPos.y < top - 0.2) {
          const overlapX = hx - Math.abs(playerPos.x - pos.x);
          const overlapZ = hz - Math.abs(playerPos.z - pos.z);
          if (overlapX < overlapZ) playerPos.x += playerPos.x > pos.x ? overlapX : -overlapX;
          else playerPos.z += playerPos.z > pos.z ? overlapZ : -overlapZ;
        }
      }
    }

    for (const h of hazards) {
      const pos = h.mesh.position;
      const hx = h.size.x / 2 + 0.35, hy = h.size.y / 2 + 0.2, hz = h.size.z / 2 + 0.35;
      if (Math.abs(playerPos.x - pos.x) <= hx && Math.abs(playerPos.z - pos.z) <= hz && playerPos.y <= pos.y + hy && playerPos.y + 1.0 >= pos.y - hy) {
        showToast("Ouch! Lava!", "#ef4444");
        respawnPlayer();
      }
    }

    if (playerPos.y < -14) respawnPlayer();

    for (const cp of checkpoints) {
      if (!cp.activated && playerPos.distanceTo(cp.mesh.position) < 2.2) {
        cp.activated = true;
        cp.mesh.material.color.setHex(0x22c55e);
        if (cp.stageNum > currentStage) {
          currentStage = cp.stageNum;
          spawnPos.copy(cp.spawnPos);
          stageEl.textContent = `${currentStage} / ${checkpoints.length}`;
          showToast(`Checkpoint ${currentStage} Reached!`);
          playBeep(660, 0.14, "sine", 0.08);
        }
      }
    }

    for (const c of coins) {
      if (!c.collected && playerPos.distanceTo(c.mesh.position) < 1.8) {
        c.collected = true;
        c.mesh.visible = false;
        coinCount++;
        coinsEl.textContent = `${coinCount} / ${coins.length}`;
        playBeep(880, 0.09, "sine", 0.07);
      }
    }

    if (finishPad && playerPos.distanceTo(finishPad.position) < 2.8) {
      finished = true;
      playBeep(784, 0.12, "triangle", 0.09);
      setTimeout(() => playBeep(1046, 0.25, "triangle", 0.09), 130);
      winStatsEl.textContent = `Time: ${formatTime(now - startTime)} | Coins: ${coinCount} / ${coins.length}`;
      winModal.classList.remove("hidden");
    }
  }

  playerMesh.position.copy(playerPos);
  const { leftLeg, rightLeg, leftArm, rightArm } = playerMesh.userData;
  const moving = Math.hypot(playerVel.x, playerVel.z) > 0.8 && onGround;
  const swing = moving ? Math.sin(animWalk) * 0.6 : 0;
  leftLeg.rotation.x = swing;
  rightLeg.rotation.x = -swing;
  leftArm.rotation.x = -swing * 0.8;
  rightArm.rotation.x = swing * 0.8;

  const target = new THREE.Vector3(playerPos.x, playerPos.y + 1.8, playerPos.z);
  camera.position.set(
    target.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist,
    target.y + Math.sin(camPitch) * camDist,
    target.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist
  );
  camera.lookAt(target);
  renderer.render(scene, camera);
}

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

requestAnimationFrame(animate);
