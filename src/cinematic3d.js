import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import chessPiecesUrl from "./assets/chess_pieces.glb?url";
import sorcerers from "./data/sorcerers.json";
import specialMoveEffects from "./data/specialMoveEffects.json";

const PIECE_NAMES = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };

function squarePosition(square, height = 0.08) {
  return new THREE.Vector3(square.charCodeAt(0) - 97 - 3.5, height, 4.5 - Number(square[1]));
}

function makeMaterial(color, options = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.08, ...options });
}

function addBoard(scene, quality) {
  const detail = quality === "high" ? 16 : quality === "balanced" ? 10 : 6;
  const base = new THREE.Mesh(new THREE.BoxGeometry(8.25, 0.18, 8.25), makeMaterial("#17192a"));
  base.position.y = -0.12;
  scene.add(base);

  const light = makeMaterial("#969bb2", { roughness: 0.78 });
  const dark = makeMaterial("#30364e", { roughness: 0.78 });
  for (let rank = 1; rank <= 8; rank += 1) {
    for (let file = 0; file < 8; file += 1) {
      const square = new THREE.Mesh(
        new THREE.PlaneGeometry(0.98, 0.98, detail, detail),
        (file + rank) % 2 === 0 ? light : dark,
      );
      square.rotation.x = -Math.PI / 2;
      square.position.set(file - 3.5, -0.018, 4.5 - rank);
      scene.add(square);
    }
  }
}

function addPieces(scene, position, gltf, quality) {
  const models = new Map();
  scene.userData.pieces = [];
  for (const color of ["white", "black"]) {
    for (const [pieceCode, type] of Object.entries(PIECE_NAMES)) {
      const original = gltf.scene.getObjectByName(`${color}_${type}`);
      if (!original) throw new Error(`The prepared chess set is missing ${color}_${type}.`);
      const model = original.clone(true);
      model.position.set(0, 0, 0);
      model.traverse((object) => {
        if (!object.isMesh) return;
        object.castShadow = quality !== "low";
        object.receiveShadow = false;
        const tint = color === "white" ? "#f5efd7" : "#8f79c8";
        object.material = Array.isArray(object.material)
          ? object.material.map((material) => makeMaterial(tint, {
            map: material.map,
            emissive: color === "black" ? "#38245f" : "#38301c",
            emissiveIntensity: color === "black" ? 0.55 : 0.12,
          }))
          : makeMaterial(tint, {
            map: object.material.map,
            emissive: color === "black" ? "#38245f" : "#38301c",
            emissiveIntensity: color === "black" ? 0.55 : 0.12,
          });
      });
      models.set(`${color === "white" ? "w" : "b"}-${pieceCode}`, model);
    }
  }

  position.board.forEach((rank, row) => rank.forEach((piece, file) => {
    if (!piece) return;
    const model = models.get(`${piece.color}-${piece.type}`).clone(true);
    const square = `${String.fromCharCode(97 + file)}${8 - row}`;
    model.position.set(file - 3.5, 0, row - 3.5);
    model.rotation.y = piece.color === "w" ? 0 : Math.PI;
    scene.add(model);
    scene.userData.pieces.push({ color: piece.color, type: piece.type, square });
  }));

  for (const [square, host] of Object.entries(position.hosts)) {
    const sorcerer = sorcerers.find((item) => item.id === host.id);
    if (!sorcerer) continue;
    const aura = new THREE.Mesh(
      new THREE.TorusGeometry(0.38, 0.035, 8, quality === "high" ? 48 : 24),
      new THREE.MeshBasicMaterial({ color: sorcerer.color, transparent: true, opacity: 0.82 }),
    );
    aura.position.copy(squarePosition(square, 0.045));
    aura.rotation.x = Math.PI / 2;
    scene.add(aura);
  }

  for (const zone of position.zones) {
    for (let row = 1; row <= 8; row += 1) {
      for (let file = 0; file < 8; file += 1) {
        const square = `${String.fromCharCode(97 + file)}${row}`;
        if (square === zone.center
          || Math.abs(square.charCodeAt(0) - zone.center.charCodeAt(0)) > 1
          || Math.abs(Number(square[1]) - Number(zone.center[1])) > 1) continue;
        const glow = new THREE.Mesh(
          new THREE.PlaneGeometry(0.96, 0.96),
          new THREE.MeshBasicMaterial({ color: zone.color, transparent: true, opacity: 0.2, side: THREE.DoubleSide }),
        );
        glow.rotation.x = -Math.PI / 2;
        glow.position.copy(squarePosition(square, 0.012));
        scene.add(glow);
      }
    }
  }
}

function addRing(scene, square, color, size = 0.7, opacity = 0.9) {
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(size, 0.045, 8, 48),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity }),
  );
  ring.position.copy(squarePosition(square, 0.055));
  ring.rotation.x = Math.PI / 2;
  scene.add(ring);
  return ring;
}

function addEventEffect(scene, event, quality) {
  const resolution = quality === "high" ? 20 : quality === "balanced" ? 12 : 8;
  let color = "#c9a7ff";
  let accent = "#70d8ff";
  let animation = event.kind;
  let params = {};

  if (event.kind === "domain" || event.kind === "summon") {
    const sorcerer = sorcerers.find((item) => item.id === event.sorcererId);
    color = sorcerer?.color || color;
    accent = "#f4eaff";
  } else if (event.kind === "special-move") {
    const definition = specialMoveEffects[event.key];
    if (!definition) throw new Error(`No visual design is configured for ${event.key}.`);
    animation = definition.animation;
    params = definition.params;
    color = params.color || params.colors?.[0] || color;
    accent = params.accentColor || params.colors?.[1] || accent;
  } else if (event.kind === "victory") {
    color = event.winnerColor === "b" ? "#bd7dff" : "#e4d7ff";
    accent = "#ffca70";
  } else if (event.kind === "rct") {
    color = "#66e2c4";
    accent = "#e9fff8";
  }

  const casterSquare = event.from || event.center || event.to || positionKingSquare(event, scene) || "e4";
  const affectedSquare = event.to || event.center || casterSquare;
  const originSquare = params.origin === "target" ? affectedSquare
    : params.origin === "board" ? "e4"
      : casterSquare;
  const targetSquare = params.destination === "caster" ? casterSquare
    : params.destination === "board" ? "e4"
      : affectedSquare;
  const origin = squarePosition(originSquare, params.origin === "above-board" ? 4.2 : 0.7);
  const target = squarePosition(targetSquare, 0.7);
  const rings = [];
  const particles = [];
  const palette = params.colors?.length ? params.colors : [color, accent];
  const originRing = addRing(scene, originSquare, color, 0.44);
  rings.push(originRing);
  if (targetSquare !== originSquare) rings.push(addRing(scene, targetSquare, accent, 0.64, 0.78));
  if (event.secondTarget) rings.push(addRing(scene, event.secondTarget, accent, 0.64, 0.78));
  if (animation === "technique-copy") {
    rings.push(addRing(scene, originSquare, accent, 0.78, 0.72));
    rings.push(addRing(scene, targetSquare, color, 0.86, 0.72));
  }
  if (event.kind === "domain") {
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(2.1, resolution, resolution),
      new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: 0.12 }),
    );
    shell.position.copy(squarePosition(event.center, 0.9));
    scene.add(shell);
    rings.push(shell);
  } else if (event.kind === "victory") {
    const king = positionKingSquare(event, scene);
    if (event.winnerColor && king) rings.push(addRing(scene, king, accent, 0.9));
  }

  const counts = Math.min(
    quality === "low" ? 10 : quality === "balanced" ? 20 : 32,
    params.particleCount || params.projectileCount || params.summonCount || 18,
  );
  const burstAnimations = new Set(["environment-crack", "field-bloom", "multi-point-burst", "chance-burst"]);
  const isStationary = new Set([
    "protective-domain",
    "stance-shift",
    "swap-burst",
    "sound-wave",
    "field-bloom",
    "slash-field",
    "environment-crack",
    "multi-point-burst",
    "chance-burst",
    "weak-point-mark",
    "judgment-seal",
    "soul-distortion",
  ]).has(animation);
  if (isStationary) {
    if (animation === "slash-field") {
      for (let index = 0; index < Math.min(params.slashCount || 4, quality === "low" ? 4 : 8); index += 1) {
        const slash = new THREE.Mesh(
          new THREE.BoxGeometry(1.45, 0.035, 0.055),
          new THREE.MeshBasicMaterial({ color: palette[index % palette.length], transparent: true, opacity: 0.85 }),
        );
        slash.position.set(target.x, 0.45 + index * 0.11, target.z);
        slash.rotation.y = (index % 2 ? -1 : 1) * (0.25 + index * 0.12);
        scene.add(slash);
        rings.push(slash);
      }
    } else if (animation === "sound-wave" || animation === "swap-burst") {
      const centers = animation === "swap-burst" && event.secondTarget
        ? [target, squarePosition(event.secondTarget, 0.1)]
        : [target];
      centers.forEach((center, centerIndex) => {
        const waveCount = animation === "sound-wave" ? Math.min(params.waveCount || 3, 5) : 2;
        for (let index = 0; index < waveCount; index += 1) {
          const wave = new THREE.Mesh(
            new THREE.TorusGeometry(0.42 + index * 0.18, 0.025, 6, 32),
            new THREE.MeshBasicMaterial({ color: palette[(centerIndex + index) % palette.length], transparent: true, opacity: 0.78 }),
          );
          wave.position.copy(center);
          wave.rotation.x = Math.PI / 2;
          scene.add(wave);
          rings.push(wave);
        }
      });
    } else if (animation === "judgment-seal") {
      const seal = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.055, 8, 40),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }),
      );
      seal.position.copy(squarePosition(targetSquare, 0.32));
      seal.rotation.x = Math.PI / 2;
      scene.add(seal);
      rings.push(seal);
    } else if (animation === "soul-distortion") {
      const distortion = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.42, 1),
        new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: 0.8 }),
      );
      distortion.position.copy(squarePosition(targetSquare, 0.75));
      scene.add(distortion);
      rings.push(distortion);
    } else if (animation === "environment-crack") {
      for (let index = 0; index < 5; index += 1) {
        const crack = new THREE.Mesh(
          new THREE.BoxGeometry(0.85 + (index % 2) * 0.35, 0.025, 0.035),
          new THREE.MeshBasicMaterial({ color: palette[index % palette.length], transparent: true, opacity: 0.82 }),
        );
        crack.position.set(target.x + (index - 2) * 0.12, 0.06, target.z + (index % 2 ? 0.16 : -0.16));
        crack.rotation.y = (index - 2) * 0.28;
        scene.add(crack);
        rings.push(crack);
      }
    } else if (animation === "weak-point-mark") {
      for (const [index, angle] of [0.35, -0.6].entries()) {
        const mark = new THREE.Mesh(
          new THREE.BoxGeometry(index ? 0.8 : 0.42, 0.035, 0.04),
          new THREE.MeshBasicMaterial({ color: palette[index % palette.length], transparent: true, opacity: 0.9 }),
        );
        mark.position.copy(squarePosition(targetSquare, 0.78 + index * 0.08));
        mark.rotation.y = angle;
        scene.add(mark);
        rings.push(mark);
      }
    } else if (animation === "protective-domain") {
      const barrier = new THREE.Mesh(
        new THREE.SphereGeometry(0.9, resolution, resolution),
        new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: 0.22 }),
      );
      barrier.position.copy(squarePosition(originSquare, 0.75));
      scene.add(barrier);
      rings.push(barrier);
    } else if (animation === "stance-shift") {
      rings.push(addRing(scene, originSquare, accent, 0.78, 0.65));
    } else if (animation === "technique-copy") {
      rings.push(addRing(scene, originSquare, accent, 0.78, 0.72));
    }
    for (let index = 0; index < Math.min(counts, quality === "low" ? 8 : counts); index += 1) {
      const particle = new THREE.Mesh(
        burstAnimations.has(animation)
          ? new THREE.TetrahedronGeometry(0.12, 0)
          : new THREE.SphereGeometry(0.11, resolution, Math.max(6, resolution - 2)),
        new THREE.MeshBasicMaterial({ color: palette[index % palette.length], transparent: true }),
      );
      const angle = (index / Math.max(1, counts)) * Math.PI * 2;
      particle.position.set(target.x + Math.cos(angle) * 0.5, 0.65 + (index % 3) * 0.16, target.z + Math.sin(angle) * 0.5);
      scene.add(particle);
      particles.push(particle);
    }
  } else if (["beam", "weapon-arc", "weapon-combo", "vine-strike", "shadow-lash", "linked-impact", "physical-dash"].includes(animation)) {
    const midpoint = origin.clone().lerp(target, 0.5);
    if (animation !== "beam") midpoint.y += 0.65;
    const curve = new THREE.CatmullRomCurve3([origin, midpoint, target]);
    const arc = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 24, animation === "beam" ? 0.075 : 0.045, 8, false),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.88 }),
    );
    scene.add(arc);
    rings.push(arc);
  } else if (["projection-blitz", "frame-freeze", "mach-3-charge"].includes(animation)) {
    const streakCount = animation === "frame-freeze" ? 3 : animation === "mach-3-charge" ? 5 : 4;
    for (let index = 0; index < streakCount; index += 1) {
      const streak = new THREE.Mesh(
        animation === "frame-freeze"
          ? new THREE.BoxGeometry(0.62, 0.035, 0.035)
          : new THREE.BoxGeometry(animation === "mach-3-charge" ? 0.9 : 0.68, 0.045, 0.045),
        new THREE.MeshBasicMaterial({ color: index % 2 ? accent : color, transparent: true, opacity: 0.88 }),
      );
      streak.position.copy(origin);
      streak.rotation.y = (index - streakCount / 2) * 0.13;
      scene.add(streak);
      particles.push(streak);
    }
    if (animation === "frame-freeze") {
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(0.78, 0.08, 0.78),
        new THREE.MeshBasicMaterial({ color: accent, wireframe: true, transparent: true, opacity: 0.9 }),
      );
      frame.position.copy(target);
      scene.add(frame);
      rings.push(frame);
    } else if (animation === "mach-3-charge") {
      for (let index = 0; index < 3; index += 1) {
        const shockRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.28 + index * 0.16, 0.025, 6, 28),
          new THREE.MeshBasicMaterial({ color: index % 2 ? accent : color, transparent: true, opacity: 0.85 }),
        );
        shockRing.position.copy(origin);
        shockRing.rotation.x = Math.PI / 2;
        scene.add(shockRing);
        rings.push(shockRing);
      }
    }
  } else if (["swarm", "projectile-burst", "materialize", "weapon-manifest", "shikigami-rush", "technique-copy"].includes(animation)) {
    const count = animation === "shikigami-rush"
      ? Math.min(params.summonCount || 2, quality === "low" ? 2 : 4)
      : animation === "technique-copy" ? Math.min(counts, 8) : counts;
    for (let index = 0; index < count; index += 1) {
      const geometry = animation === "weapon-manifest"
        ? new THREE.BoxGeometry(0.07, 0.58, 0.09)
        : animation === "shikigami-rush"
          ? new THREE.IcosahedronGeometry(0.16, quality === "high" ? 1 : 0)
          : new THREE.SphereGeometry(animation === "swarm" ? 0.075 : 0.11, 8, 6);
      const particle = new THREE.Mesh(
        geometry,
        new THREE.MeshBasicMaterial({ color: animation === "shikigami-rush" ? color : palette[index % palette.length], transparent: true, opacity: 0.9 }),
      );
      particle.position.copy(origin);
      scene.add(particle);
      particles.push(particle);
    }
  } else {
    const shape = params.shape;
    const geometry = shape === "flame-arrow"
      ? new THREE.ConeGeometry(0.18, 0.52, resolution)
      : shape === "void-orb" || shape === "singularity" || shape === "perfect-sphere"
        ? new THREE.IcosahedronGeometry(0.3, quality === "high" ? 2 : 1)
        : new THREE.SphereGeometry(0.22, resolution, Math.max(6, resolution - 2));
    const projectile = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 }));
    projectile.position.copy(origin);
    scene.add(projectile);
    particles.push(projectile);
    for (let index = 0; index < Math.min(counts, quality === "low" ? 6 : 12); index += 1) {
      const spark = new THREE.Mesh(
        new THREE.SphereGeometry(0.045, 6, 6),
        new THREE.MeshBasicMaterial({ color: index % 2 ? accent : color, transparent: true }),
      );
      spark.position.copy(origin);
      scene.add(spark);
      particles.push(spark);
    }
  }

  return { origin, target, rings, particles, color, accent, animation, params };
}

function positionKingSquare(event, scene) {
  const pieces = scene.userData.pieces || [];
  const losingColor = event.winnerColor === "w" ? "b" : "w";
  const king = pieces.find((piece) => piece.type === "k" && piece.color === losingColor);
  return king?.square || null;
}

export function createCinematic(canvas, position, event, quality = "balanced") {
  let stopped = false;
  let frame = 0;
  let renderer;
  let resizeObserver;
  let resolveFinished;
  let rejectFinished;
  const finished = new Promise((resolve, reject) => {
    resolveFinished = resolve;
    rejectFinished = reject;
  });

  const cleanup = () => {
    cancelAnimationFrame(frame);
    resizeObserver?.disconnect();
    renderer?.dispose();
  };
  const stop = () => {
    if (stopped) return;
    stopped = true;
    cleanup();
    resolveFinished();
  };
  const fail = (error) => {
    if (stopped) return;
    stopped = true;
    cleanup();
    rejectFinished(error);
  };

  try {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#080a13");
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    camera.position.set(0, 7.6, 10.6);
    camera.lookAt(0, 0.25, 0);
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: false,
      antialias: quality !== "low",
      powerPreference: quality === "high" ? "high-performance" : "low-power",
    });
    renderer.setPixelRatio(quality === "high"
      ? Math.min(window.devicePixelRatio || 1, 2)
      : quality === "balanced" ? Math.min(window.devicePixelRatio || 1, 1.5) : 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    scene.add(new THREE.HemisphereLight("#dce4ff", "#252036", 2.4));
    const keyLight = new THREE.DirectionalLight("#fff4d8", 3);
    keyLight.position.set(-4, 9, 6);
    scene.add(keyLight);
    const fillLight = new THREE.PointLight("#8e79ff", 14, 14);
    fillLight.position.set(3, 5, -4);
    scene.add(fillLight);
    addBoard(scene, quality);

    const loader = new GLTFLoader();
    loader.loadAsync(chessPiecesUrl).then((gltf) => {
      if (stopped) return;
      addPieces(scene, position, gltf, quality);
      const effect = addEventEffect(scene, event, quality);
      const duration = event.kind === "special-move"
        ? Math.min(2600, Math.max(800, effect.params.durationMs || 1300))
        : event.kind === "victory" ? 2300 : event.kind === "domain" ? 2200 : 1600;
      const start = performance.now();

      const resize = () => {
        const width = Math.max(1, canvas.clientWidth);
        const height = Math.max(1, canvas.clientHeight);
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      };
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(canvas);
      resize();

      const animate = (now) => {
        if (stopped) return;
        const elapsed = now - start;
        const progress = Math.min(1, elapsed / duration);
        const pulse = 0.72 + Math.sin(elapsed / 180) * 0.18;
        effect.rings.forEach((ring, index) => {
          if (ring.geometry.type === "SphereGeometry") {
            ring.scale.setScalar(0.88 + progress * 0.24);
          } else {
            ring.scale.setScalar((0.72 + progress * 0.42) * pulse * (index ? 1 : 0.9));
          }
          if (ring.material?.transparent) ring.material.opacity = Math.max(0, 0.85 * (1 - progress * 0.35));
        });
        const distance = effect.origin.distanceTo(effect.target);
        effect.particles.forEach((particle, index) => {
          const sparkIndex = Math.max(1, index);
          if (effect.animation === "swarm") {
            const angle = (index / Math.max(1, effect.particles.length)) * Math.PI * 2 + elapsed / 120;
            particle.position.lerpVectors(effect.origin, effect.target, progress);
            particle.position.x += Math.cos(angle) * (0.18 + (index % 3) * 0.08);
            particle.position.z += Math.sin(angle) * (0.18 + (index % 3) * 0.08);
            particle.position.y += Math.sin(angle * 2) * 0.22;
          } else if (effect.animation === "projectile-burst") {
            const angle = (index / Math.max(1, effect.particles.length)) * Math.PI * 2;
            if (progress < 0.58) {
              particle.position.lerpVectors(effect.origin, effect.target, progress / 0.58);
            } else {
              const burst = (progress - 0.58) / 0.42;
              particle.position.set(
                effect.target.x + Math.cos(angle) * burst * 1.15,
                effect.target.y + Math.sin(angle * 2) * burst * 0.45,
                effect.target.z + Math.sin(angle) * burst * 1.15,
              );
            }
          } else if (["materialize", "weapon-manifest"].includes(effect.animation)) {
            const angle = (index / Math.max(1, effect.particles.length)) * Math.PI * 2;
            const radius = 0.25 + (index % 4) * 0.12;
            const start = effect.target.clone().add(new THREE.Vector3(Math.cos(angle) * radius, 0.5 + (index % 3) * 0.16, Math.sin(angle) * radius));
            particle.position.lerpVectors(start, effect.target, progress);
            particle.scale.setScalar(Math.max(0.08, Math.min(1, progress * 1.8)));
            particle.rotation.y = elapsed / 180 + index;
          } else if (effect.animation === "shikigami-rush") {
            const side = index % 2 ? 1 : -1;
            particle.position.lerpVectors(effect.origin, effect.target, progress);
            particle.position.x += side * 0.18;
            particle.position.y += 0.18 + Math.sin(progress * Math.PI) * 0.2;
            particle.rotation.y = elapsed / 140;
          } else if (effect.animation === "technique-copy") {
            particle.position.lerpVectors(effect.origin, effect.target, progress);
            particle.position.y += Math.sin(progress * Math.PI * 2 + index) * 0.14;
            particle.rotation.y = elapsed / 160 + index;
          } else if (["projection-blitz", "frame-freeze", "mach-3-charge"].includes(effect.animation)) {
            const offset = effect.animation === "frame-freeze" ? 0.13 : 0.07;
            particle.position.lerpVectors(effect.origin, effect.target, Math.max(0, progress - index * offset));
            particle.position.y += effect.animation === "mach-3-charge" ? 0.08 + index * 0.035 : 0.11;
            particle.rotation.y = Math.atan2(effect.target.x - effect.origin.x, effect.target.z - effect.origin.z) + (index - 2) * 0.12;
            if (effect.animation === "frame-freeze") particle.scale.setScalar(0.35 + Math.sin(elapsed / 65 + index) * 0.16);
          } else if (effect.animation === "swap-burst") {
            particle.rotation.y += 0.04;
            particle.scale.setScalar(0.7 + Math.sin(elapsed / 90 + index) * 0.3);
          } else if (effect.animation === "sound-wave" || effect.animation === "protective-domain") {
            particle.scale.setScalar(0.55 + ((progress * 1.7 + index * 0.16) % 1.3));
          } else if (particle.position.distanceTo(effect.origin) < 0.1 || index === 0) {
            particle.position.lerpVectors(effect.origin, effect.target, Math.min(1, progress));
            if (effect.animation === "projectile" && effect.params.path?.includes("spiral")) {
              const phase = progress * Math.PI * 8;
              particle.position.x += Math.sin(phase) * 0.25 * (1 - progress);
              particle.position.z += Math.cos(phase) * 0.25 * (1 - progress);
            }
            if (effect.animation === "falling-projectile") particle.position.y += (1 - progress) * 2.4;
            if (index === 0 && distance > 0) particle.rotation.y = elapsed / 120;
          } else {
            const angle = (sparkIndex / Math.max(1, effect.particles.length)) * Math.PI * 2;
            particle.position.set(
              effect.target.x + Math.cos(angle + elapsed / 500) * (0.25 + progress * 0.45),
              0.45 + (index % 4) * 0.18,
              effect.target.z + Math.sin(angle + elapsed / 500) * (0.25 + progress * 0.45),
            );
            particle.scale.setScalar(Math.max(0.05, 0.5 * (1 - progress)));
          }
        });
        renderer.render(scene, camera);
        if (elapsed >= duration) {
          stop();
          return;
        }
        frame = requestAnimationFrame(animate);
      };
      frame = requestAnimationFrame(animate);
    }).catch(fail);
  } catch (error) {
    fail(error);
  }

  return { finished, stop };
}
