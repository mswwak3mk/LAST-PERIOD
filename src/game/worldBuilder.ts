import * as THREE from 'three';
import { FLOOR_HEIGHT, StairRamp } from './rules';
import { SchoolTextureSet } from './textures';
import { AABB, BilingualText, DoorDef, Vec3 } from './types';

export interface InteractableObject {
  id: string;
  kind:
    | 'item'
    | 'document'
    | 'recording'
    | 'door'
    | 'puzzle'
    | 'hide'
    | 'save'
    | 'locker'
    | 'choice_exit'
    | 'choice_truth'
    | 'choice_secret'
    | 'phone'
    | 'chalkboard'
    | 'clock'
    | 'computer';
  refId: string;
  label: BilingualText;
  hint?: BilingualText;
  mesh: THREE.Object3D;
  position: Vec3;
  hideInsidePos?: Vec3;
  hideExitPos?: Vec3;
  doorId?: string;
}

export interface DynamicDoorMesh {
  def: DoorDef;
  pivot: THREE.Group;
  isOpen: boolean;
  currentAngle: number;
  targetAngle: number;
}

export interface BuiltWorld {
  colliders: AABB[];
  ramps: StairRamp[];
  interactables: InteractableObject[];
  doors: Map<string, DynamicDoorMesh>;
  ceilingFans: THREE.Object3D[];
  fluorescentLights: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; baseEmissive: number; floor: number }[];
  localLights: { light: THREE.PointLight; baseIntensity: number; floor: number }[];
  chalkboardMeshes: THREE.Mesh[];
  crtScreens: THREE.MeshStandardMaterial[];
  entityGroup: THREE.Group;
  entityArms: THREE.Object3D[];
  shadowFigure: THREE.Group;
  fallingBook: THREE.Mesh;
  slidingChair: THREE.Group;
  dustPoints: THREE.Points;
  patrolWaypoints: Vec3[];
  flagMesh: THREE.Mesh;
  dispose: () => void;
}

export function buildSaudiSchoolWorld(
  scene: THREE.Scene,
  textures: SchoolTextureSet,
  isSoftwareGl: boolean,
): BuiltWorld {
  const colliders: AABB[] = [];
  const ramps: StairRamp[] = [];
  const interactables: InteractableObject[] = [];
  const doors = new Map<string, DynamicDoorMesh>();
  const ceilingFans: THREE.Object3D[] = [];
  const fluorescentLights: BuiltWorld['fluorescentLights'] = [];
  const localLights: BuiltWorld['localLights'] = [];
  const chalkboardMeshes: THREE.Mesh[] = [];
  const crtScreens: THREE.MeshStandardMaterial[] = [];
  const disposableGeoms: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeoms.push(g);
    return g;
  };
  const trackM = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };

  // --- Shared PBR Materials (calibrated roughness/metalness contrast) ---
  const matFloor = trackM(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.terrazzo,
    bumpMap: textures.terrazzoBump,
    bumpScale: 0.02,
    roughness: 0.56,
    metalness: 0.05,
  }));
  const matWall = trackM(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.schoolWall,
    bumpMap: textures.schoolWallBump,
    bumpScale: 0.015,
    roughness: 0.88,
    metalness: 0.02,
  }));
  const matWallUpper = trackM(new THREE.MeshStandardMaterial({
    color: 0xc8bca2,
    bumpMap: textures.schoolWallBump,
    bumpScale: 0.01,
    roughness: 0.88,
    metalness: 0.02,
  }));
  const matBasementWall = trackM(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.basementWall,
    roughness: 0.94,
    metalness: 0.04,
  }));
  const matCeiling = trackM(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.ceiling,
    roughness: 0.92,
    metalness: 0.0,
  }));
  const matSand = trackM(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.courtyardSand,
    roughness: 0.95,
    metalness: 0.0,
  }));
  const matConcrete = trackM(new THREE.MeshStandardMaterial({
    color: 0xa49b87,
    roughness: 0.9,
    metalness: 0.02,
  }));
  const matWood = trackM(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodDesk,
    roughness: 0.72,
    metalness: 0.04,
  }));
  const matDarkMetal = trackM(new THREE.MeshStandardMaterial({
    color: 0x262d2c,
    roughness: 0.36,
    metalness: 0.78,
  }));
  const matTealDoor = trackM(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.tealDoor,
    roughness: 0.48,
    metalness: 0.32,
  }));
  const matRust = trackM(new THREE.MeshStandardMaterial({
    color: 0x5c3627,
    roughness: 0.72,
    metalness: 0.48,
  }));
  const matChalkNormal = trackM(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.chalkboardNormal,
    roughness: 0.88,
    metalness: 0.0,
  }));
  const matGlowPickup = trackM(new THREE.MeshStandardMaterial({
    color: 0xdec082,
    emissive: 0xc28a38,
    emissiveIntensity: 0.65,
    roughness: 0.38,
    metalness: 0.35,
  }));
  const matPaper = trackM(new THREE.MeshStandardMaterial({
    color: 0xe6dec9,
    roughness: 0.88,
    metalness: 0.0,
  }));
  const matContactShadow = trackM(new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  }));
  const matGlass = trackM(new THREE.MeshStandardMaterial({
    color: 0x8ea7aa,
    transparent: true,
    opacity: 0.34,
    roughness: 0.12,
    metalness: 0.1,
    depthWrite: false,
  }));
  const matGreenPitch = trackM(new THREE.MeshStandardMaterial({
    color: 0x3b5838,
    roughness: 0.96,
    metalness: 0.0,
  }));
  const matCourtBlue = trackM(new THREE.MeshStandardMaterial({
    color: 0x435763,
    roughness: 0.86,
    metalness: 0.0,
  }));
  const matFlagPole = trackM(new THREE.MeshStandardMaterial({
    color: 0xc8cdc9,
    roughness: 0.25,
    metalness: 0.85,
  }));
  const matSaudiFlag = trackM(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.saudiFlag,
    roughness: 0.78,
    side: THREE.DoubleSide,
  }));
  const matSaveGlow = trackM(new THREE.MeshStandardMaterial({
    color: 0x3a6f59,
    emissive: 0x2f8564,
    emissiveIntensity: 0.75,
    roughness: 0.35,
    metalness: 0.2,
  }));

  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const shadowDiscGeom = trackG(new THREE.CircleGeometry(0.65, 16));
  const addShadowDisc = (x: number, y: number, z: number, scale = 1) => {
    const disc = new THREE.Mesh(shadowDiscGeom, matContactShadow);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(x, y + 0.02, z);
    disc.scale.setScalar(scale);
    worldGroup.add(disc);
  };

  // Helper: add wall box + collider
  const addWall = (
    cx: number,
    yBase: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material = matWall,
    collide = true,
    doorId?: string,
  ) => {
    const geom = trackG(new THREE.BoxGeometry(w, h, d));
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.set(cx, yBase + h / 2, cz);
    mesh.receiveShadow = true;
    mesh.castShadow = !isSoftwareGl && h > 1.2 && d < 2;
    worldGroup.add(mesh);
    if (collide) {
      colliders.push({
        minX: cx - w / 2,
        maxX: cx + w / 2,
        minY: yBase,
        maxY: yBase + h,
        minZ: cz - d / 2,
        maxZ: cz + d / 2,
        doorId,
      });
    }
    return mesh;
  };

  const addFloorSlab = (cx: number, yTop: number, cz: number, w: number, d: number, mat: THREE.Material = matFloor) => {
    const geom = trackG(new THREE.BoxGeometry(w, 0.22, d));
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.set(cx, yTop - 0.11, cz);
    mesh.receiveShadow = true;
    worldGroup.add(mesh);
    return mesh;
  };

  // Helper: rectangular slab from bounds (x0..x1, z0..z1) for exact stairwell cutouts
  const addSlabRect = (x0: number, x1: number, z0: number, z1: number, yTop: number, mat: THREE.Material = matFloor) => {
    if (x1 - x0 < 0.05 || z1 - z0 < 0.05) return;
    addFloorSlab((x0 + x1) / 2, yTop, (z0 + z1) / 2, x1 - x0, z1 - z0, mat);
  };

  const addWallSign = (textAr: string, sub: string | undefined, x: number, y: number, z: number, rotY: number, w = 2.0, h = 0.5) => {
    const tex = textures.createRoomSign(textAr, sub);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    // Solid thin backing plaque mounted flush at rear z=-0.03 to eliminate floating and backface culling
    const back = new THREE.Mesh(trackG(new THREE.BoxGeometry(w + 0.06, h + 0.06, 0.03)), matDarkMetal);
    back.position.z = -0.015;
    g.add(back);
    const mat = trackM(new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex,
      roughness: 0.65,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }));
    const face = new THREE.Mesh(trackG(new THREE.PlaneGeometry(w, h)), mat);
    face.position.z = 0.008;
    g.add(face);
    worldGroup.add(g);
    return g;
  };

  const addDecorPlane = (tex: THREE.Texture, x: number, y: number, z: number, rotY: number, w: number, h: number) => {
    const mat = trackM(new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex,
      roughness: 0.78,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }));
    const mesh = new THREE.Mesh(trackG(new THREE.PlaneGeometry(w, h)), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    worldGroup.add(mesh);
    return mesh;
  };

  const addWallClock = (x: number, y: number, z: number, rotY: number, radius = 0.34) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const rim = new THREE.Mesh(trackG(new THREE.CylinderGeometry(radius + 0.03, radius + 0.03, 0.05, 24)), matDarkMetal);
    rim.rotation.x = Math.PI / 2;
    g.add(rim);
    const face = new THREE.Mesh(
      trackG(new THREE.CircleGeometry(radius, 24)),
      trackM(new THREE.MeshStandardMaterial({ color: 0xffffff, map: textures.clockFace, roughness: 0.55 })),
    );
    face.position.z = 0.028;
    g.add(face);
    worldGroup.add(g);
    return g;
  };

  // --- Composite Hero Props (3–12 parts each, bottom-center grounded) ---

  const addStudentDesk = (x: number, y: number, z: number, rotY = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;

    // Tabletop (wood)
    const top = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.1, 0.05, 0.56)), matWood);
    top.position.set(0, 0.72, 0);
    top.castShadow = !isSoftwareGl;
    top.receiveShadow = true;
    g.add(top);

    // Book shelf tray under top
    const tray = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.95, 0.03, 0.42)), matDarkMetal);
    tray.position.set(0, 0.56, 0);
    g.add(tray);

    // 4 metal legs
    const legGeo = trackG(new THREE.CylinderGeometry(0.022, 0.022, 0.72, 6));
    [[-0.48, -0.22], [0.48, -0.22], [-0.48, 0.22], [0.48, 0.22]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, matDarkMetal);
      leg.position.set(lx, 0.36, lz);
      g.add(leg);
    });

    // Chair tucked behind
    const seat = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.42, 0.04, 0.42)), matWood);
    seat.position.set(0, 0.44, 0.48);
    g.add(seat);
    const back = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.42, 0.34, 0.04)), matWood);
    back.position.set(0, 0.72, 0.67);
    g.add(back);
    const cLegGeo = trackG(new THREE.CylinderGeometry(0.018, 0.018, 0.44, 6));
    [[-0.17, 0.32], [0.17, 0.32], [-0.17, 0.64], [0.17, 0.64]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(cLegGeo, matDarkMetal);
      leg.position.set(lx, 0.22, lz);
      g.add(leg);
    });

    worldGroup.add(g);
    return g;
  };

  const addCeilingFan = (x: number, yCeil: number, z: number) => {
    const g = new THREE.Group();
    g.position.set(x, yCeil - 0.55, z);
    const rod = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 8)), matDarkMetal);
    rod.position.set(0, 0.275, 0);
    g.add(rod);
    const rotor = new THREE.Group();
    const hub = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.14, 0.16, 0.12, 12)), matConcrete);
    rotor.add(hub);
    const bladeGeo = trackG(new THREE.BoxGeometry(0.62, 0.02, 0.12));
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(bladeGeo, matConcrete);
      const a = (i / 3) * Math.PI * 2;
      b.position.set(Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42);
      b.rotation.y = -a;
      rotor.add(b);
    }
    g.add(rotor);
    worldGroup.add(g);
    ceilingFans.push(rotor);
  };

  const addFluorescentFixture = (x: number, yCeil: number, z: number, floor: number, rotY = 0) => {
    const g = new THREE.Group();
    g.position.set(x, yCeil - 0.06, z);
    g.rotation.y = rotY;
    const housing = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.5, 0.06, 0.24)), matConcrete);
    g.add(housing);
    const tubeMat = trackM(new THREE.MeshStandardMaterial({
      color: 0xddece6,
      emissive: 0xc2d8cf,
      emissiveIntensity: floor === -1 ? 0.25 : 0.85,
      roughness: 0.2,
    }));
    const tube = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.38, 0.04, 0.12)), tubeMat);
    tube.position.set(0, -0.04, 0);
    g.add(tube);
    worldGroup.add(g);
    fluorescentLights.push({ mesh: tube, mat: tubeMat, baseEmissive: floor === -1 ? 0.25 : 0.85, floor });
  };

  const addAcUnit = (x: number, y: number, z: number, rotY: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const box = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.92, 0.56, 0.52)), matConcrete);
    g.add(box);
    const face = new THREE.Mesh(
      trackG(new THREE.PlaneGeometry(0.86, 0.5)),
      trackM(new THREE.MeshStandardMaterial({ color: 0xffffff, map: textures.acUnit, roughness: 0.6 })),
    );
    face.position.set(0, 0, 0.265);
    g.add(face);
    worldGroup.add(g);
  };

  const addWaterCooler = (x: number, y: number, z: number, rotY = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const steelMat = trackM(new THREE.MeshStandardMaterial({ color: 0xb7c1c2, roughness: 0.26, metalness: 0.82 }));
    const body = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.9, 1.05, 0.52)), steelMat);
    body.position.set(0, 0.525, 0);
    g.add(body);
    const basin = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.82, 0.08, 0.44)), matDarkMetal);
    basin.position.set(0, 1.06, 0.02);
    g.add(basin);
    for (const tx of [-0.24, 0, 0.24]) {
      const tap = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.02, 0.02, 0.14, 8)), matFlagPole);
      tap.position.set(tx, 1.15, 0.1);
      g.add(tap);
    }
    worldGroup.add(g);
    addShadowDisc(x, y, z, 1.2);
  };

  const addBookshelf = (x: number, y: number, z: number, rotY = 0, height = 2.1) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const back = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.8, height, 0.06)), matWood);
    back.position.set(0, height / 2, -0.18);
    g.add(back);
    for (const sx of [-0.88, 0.88]) {
      const side = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.06, height, 0.42)), matWood);
      side.position.set(sx, height / 2, 0);
      g.add(side);
    }
    const bookColors = [0x3b5842, 0x7c3b2f, 0x3b4d68, 0x9b8247, 0x4b4a46];
    for (let s = 0; s < 4; s++) {
      const sy = 0.25 + s * 0.48;
      const plank = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.76, 0.04, 0.4)), matWood);
      plank.position.set(0, sy, 0);
      g.add(plank);
      // Book clusters
      for (let b = 0; b < 5; b++) {
        const bm = trackM(new THREE.MeshStandardMaterial({ color: bookColors[(s + b) % bookColors.length], roughness: 0.85 }));
        const book = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.18, 0.28 + ((b * 7) % 3) * 0.03, 0.24)), bm);
        book.position.set(-0.62 + b * 0.3, sy + 0.16, 0.02);
        g.add(book);
      }
    }
    worldGroup.add(g);
    addShadowDisc(x, y, z, 1.4);
  };

  const addHidingLocker = (id: string, x: number, y: number, z: number, rotY: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const body = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.88, 2.0, 0.7)), matTealDoor);
    body.position.set(0, 1.0, 0);
    g.add(body);
    const base = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.92, 0.08, 0.74)), matDarkMetal);
    base.position.set(0, 0.04, 0);
    g.add(base);
    const handle = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.04, 0.24, 0.06)), matFlagPole);
    handle.position.set(0.28, 1.1, 0.38);
    g.add(handle);
    // Vent slots
    for (let i = 0; i < 3; i++) {
      const vent = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.45, 0.03, 0.03)), matDarkMetal);
      vent.position.set(0, 1.65 - i * 0.08, 0.36);
      g.add(vent);
    }
    worldGroup.add(g);
    addShadowDisc(x, y, z, 1.0);

    const outOffset = new THREE.Vector3(0, 0, 1.15).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
    interactables.push({
      id: `hide_${id}`,
      kind: 'hide',
      refId: id,
      label: { ar: 'اختباء داخل الخزانة', en: 'Hide inside locker' },
      hint: { ar: 'اضغط E للدخول أو الخروج', en: 'Press E to enter or exit' },
      mesh: g,
      position: { x, y: y + 1.0, z },
      hideInsidePos: { x, y, z },
      hideExitPos: { x: x + outOffset.x, y, z: z + outOffset.z },
    });
  };

  const addCrtComputer = (x: number, y: number, z: number, rotY = 0, initiallyOff = false) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const desk = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.15, 0.05, 0.65)), matWood);
    desk.position.set(0, 0.72, 0);
    g.add(desk);
    const legGeo = trackG(new THREE.BoxGeometry(0.05, 0.72, 0.55));
    [-0.5, 0.5].forEach((lx) => {
      const l = new THREE.Mesh(legGeo, matDarkMetal);
      l.position.set(lx, 0.36, 0);
      g.add(l);
    });
    const beige = trackM(new THREE.MeshStandardMaterial({ color: 0xc9c2ae, roughness: 0.65 }));
    const monitor = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.46, 0.4, 0.42)), beige);
    monitor.position.set(0, 0.96, -0.05);
    g.add(monitor);
    const screenMat = trackM(new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.crtScreen,
      emissive: 0x226640,
      emissiveIntensity: initiallyOff ? 0.05 : 0.45,
      roughness: 0.2,
    }));
    crtScreens.push(screenMat);
    const screen = new THREE.Mesh(
      trackG(new THREE.PlaneGeometry(0.36, 0.28)),
      screenMat,
    );
    screen.position.set(0, 0.96, 0.165);
    g.add(screen);
    const tower = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.22, 0.44, 0.44)), beige);
    tower.position.set(0.4, 0.96, -0.04);
    g.add(tower);
    const kb = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.44, 0.03, 0.16)), beige);
    kb.position.set(0, 0.76, 0.22);
    g.add(kb);
    worldGroup.add(g);
    return g;
  };

  // --- Shared-Geometry Saudi Room Furnishing Helpers ---
  const boxGeoArchive = trackG(new THREE.BoxGeometry(0.48, 0.34, 0.38));
  const matArchiveBox = trackM(new THREE.MeshStandardMaterial({ color: 0x9b8059, roughness: 0.88 }));
  const matBrass = trackM(new THREE.MeshStandardMaterial({ color: 0xc8a148, roughness: 0.28, metalness: 0.82 }));
  const matLabTop = trackM(new THREE.MeshStandardMaterial({ color: 0x1e2221, roughness: 0.42, metalness: 0.12 }));
  const matCeramic = trackM(new THREE.MeshStandardMaterial({ color: 0xdedad0, roughness: 0.25, metalness: 0.08 }));
  const matPalmLeaf = trackM(new THREE.MeshStandardMaterial({ color: 0x2d4a2b, roughness: 0.85, side: THREE.DoubleSide }));
  const matPalmTrunk = trackM(new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.94 }));

  const addOfficeDesk = (x: number, y: number, z: number, rotY = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const top = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.45, 0.06, 0.76)), matWood);
    top.position.set(0, 0.74, 0);
    const ped = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.44, 0.72, 0.68)), matWood);
    ped.position.set(0.46, 0.36, 0);
    const legL = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.06, 0.72, 0.66)), matDarkMetal);
    legL.position.set(-0.64, 0.36, 0);
    // Saudi brass dallah thermos & teacup on corner
    const thermos = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.06, 0.075, 0.26, 10)), matBrass);
    thermos.position.set(-0.48, 0.9, -0.18);
    const chairSeat = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.48, 0.06, 0.48)), matDarkMetal);
    chairSeat.position.set(-0.1, 0.46, 0.56);
    const chairBack = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.48, 0.46, 0.06)), matDarkMetal);
    chairBack.position.set(-0.1, 0.72, 0.78);
    g.add(top, ped, legL, thermos, chairSeat, chairBack);
    worldGroup.add(g);
    addShadowDisc(x, y, z, 1.3);
    return g;
  };

  const addConferenceTable = (x: number, y: number, z: number, rotY = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const top = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.5, 0.06, 1.1)), matWood);
    top.position.set(0, 0.74, 0);
    g.add(top);
    const legGeo = trackG(new THREE.CylinderGeometry(0.035, 0.035, 0.72, 6));
    [[-1.1, -0.44], [1.1, -0.44], [-1.1, 0.44], [1.1, 0.44]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, matDarkMetal);
      leg.position.set(lx, 0.36, lz);
      g.add(leg);
    });
    const cGeo = trackG(new THREE.BoxGeometry(0.42, 0.42, 0.42));
    [[-0.7, -0.78], [0.7, -0.78], [-0.7, 0.78], [0.7, 0.78]].forEach(([cx, cz]) => {
      const ch = new THREE.Mesh(cGeo, matDarkMetal);
      ch.position.set(cx, 0.25, cz);
      g.add(ch);
    });
    worldGroup.add(g);
    addShadowDisc(x, y, z, 1.9);
  };

  const addLabBench = (x: number, y: number, z: number, rotY = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const base = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.2, 0.82, 0.76)), matWood);
    base.position.set(0, 0.41, 0);
    const slate = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.28, 0.06, 0.82)), matLabTop);
    slate.position.set(0, 0.85, 0);
    const flaskGeo = trackG(new THREE.CylinderGeometry(0.04, 0.075, 0.22, 8));
    [-0.55, 0.15, 0.65].forEach((fx, idx) => {
      const f = new THREE.Mesh(flaskGeo, matGlass);
      f.position.set(fx, 0.99, idx % 2 === 0 ? 0.12 : -0.1);
      g.add(f);
    });
    g.add(base, slate);
    worldGroup.add(g);
    addShadowDisc(x, y, z, 1.6);
  };

  const addCanteenCounter = (x: number, y: number, z: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const counter = new THREE.Mesh(trackG(new THREE.BoxGeometry(4.4, 1.0, 0.75)), matWood);
    counter.position.set(0, 0.5, 0);
    const steelTop = new THREE.Mesh(trackG(new THREE.BoxGeometry(4.5, 0.06, 0.82)), matFlagPole);
    steelTop.position.set(0, 1.03, 0);
    const fridge = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.1, 1.95, 0.78)), matCeramic);
    fridge.position.set(2.9, 0.975, -0.4);
    const fridgeDoor = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.92, 1.35, 0.06)), matGlass);
    fridgeDoor.position.set(2.9, 1.15, 0.01);
    g.add(counter, steelTop, fridge, fridgeDoor);
    worldGroup.add(g);
    addShadowDisc(x, y, z, 2.2);
  };

  const addRestroomFixtures = (x: number, y: number, z: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const sinkCounter = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.6, 0.85, 0.55)), matCeramic);
    sinkCounter.position.set(0, 0.425, -1.2);
    const mirror = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.2, 0.95, 0.04)), matGlass);
    mirror.position.set(0, 1.55, -1.45);
    g.add(sinkCounter, mirror);
    [-1.4, 0, 1.4].forEach((sx) => {
      const part = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.08, 1.95, 1.4)), matTealDoor);
      part.position.set(sx, 0.975, 0.6);
      g.add(part);
    });
    worldGroup.add(g);
  };

  const addArchiveBoxStack = (x: number, y: number, z: number, rotY = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const b1 = new THREE.Mesh(boxGeoArchive, matArchiveBox);
    b1.position.set(0, 0.17, 0);
    const b2 = new THREE.Mesh(boxGeoArchive, matArchiveBox);
    b2.position.set(0.54, 0.17, 0.04);
    b2.rotation.y = 0.18;
    const b3 = new THREE.Mesh(boxGeoArchive, matArchiveBox);
    b3.position.set(0.18, 0.51, 0.02);
    b3.rotation.y = -0.15;
    g.add(b1, b2, b3);
    worldGroup.add(g);
    addShadowDisc(x, y, z, 0.95);
  };

  const addCourtyardBench = (x: number, y: number, z: number, rotY = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const plank = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.7, 0.06, 0.44)), matWood);
    plank.position.set(0, 0.44, 0);
    const back = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.7, 0.36, 0.05)), matWood);
    back.position.set(0, 0.72, -0.2);
    const legGeo = trackG(new THREE.BoxGeometry(0.08, 0.44, 0.4));
    [-0.72, 0.72].forEach((lx) => {
      const l = new THREE.Mesh(legGeo, matDarkMetal);
      l.position.set(lx, 0.22, 0);
      g.add(l);
    });
    g.add(plank, back);
    worldGroup.add(g);
    addShadowDisc(x, y, z, 1.2);
  };

  const addPalmTree = (x: number, y: number, z: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const trunk = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.24, 0.36, 6.2, 8)), matPalmTrunk);
    trunk.position.y = 3.1;
    g.add(trunk);
    const frondGeo = trackG(new THREE.ConeGeometry(0.55, 2.8, 4));
    for (let i = 0; i < 6; i++) {
      const f = new THREE.Mesh(frondGeo, matPalmLeaf);
      const a = (i / 6) * Math.PI * 2;
      f.position.set(Math.cos(a) * 1.15, 6.1, Math.sin(a) * 1.15);
      f.rotation.z = -Math.cos(a) * 1.15;
      f.rotation.x = Math.sin(a) * 1.15;
      g.add(f);
    }
    worldGroup.add(g);
    addShadowDisc(x, y, z, 2.4);
  };

  // Recessed dusk windows on East/West outer walls (x = ±24) with solid sill + lintel + glass + frame
  const addOuterWallWithWindows = (
    x: number,
    yBase: number,
    z0: number,
    z1: number,
    windowZs: number[],
    winW = 2.2,
  ) => {
    const sorted = [...windowZs].sort((a, b) => a - b);
    let cursor = z0;
    for (const wz of sorted) {
      const wMin = wz - winW / 2;
      const wMax = wz + winW / 2;
      if (wMin > cursor + 0.05) {
        addWall((x), yBase, (cursor + wMin) / 2, 0.4, 4.0, wMin - cursor, matWall, true);
      }
      // Sill (0..1.15) & header (2.65..4.0)
      addWall(x, yBase, wz, 0.4, 1.15, winW, matWall, true);
      addWall(x, yBase + 2.65, wz, 0.4, 1.35, winW, matWallUpper, false);
      // Aluminum mullions + tinted dusk glass
      const fL = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.42, 1.5, 0.07)), matDarkMetal);
      fL.position.set(x, yBase + 1.9, wMin + 0.035);
      const fR = fL.clone();
      fR.position.set(x, yBase + 1.9, wMax - 0.035);
      const fMid = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.18, 1.5, 0.05)), matDarkMetal);
      fMid.position.set(x, yBase + 1.9, wz);
      const sillTrim = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.46, 0.06, winW)), matDarkMetal);
      sillTrim.position.set(x, yBase + 1.15, wz);
      const pane = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.06, 1.48, winW - 0.08)), matGlass);
      pane.position.set(x, yBase + 1.9, wz);
      worldGroup.add(fL, fR, fMid, sillTrim, pane);
      colliders.push({
        minX: x - 0.2,
        maxX: x + 0.2,
        minY: yBase + 1.15,
        maxY: yBase + 2.65,
        minZ: wMin,
        maxZ: wMax,
        transparentSight: true,
      });
      cursor = wMax;
    }
    if (z1 > cursor + 0.05) {
      addWall(x, yBase, (cursor + z1) / 2, 0.4, 4.0, z1 - cursor, matWall, true);
    }
  };

  const addDoor = (def: DoorDef) => {
    const pivot = new THREE.Group();
    pivot.position.set(def.x, def.y, def.z);
    if (def.axis === 'z') pivot.rotation.y = Math.PI / 2;

    const panel = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(def.width, def.height, 0.1)),
      def.isMainGate ? matRust : def.isSecretPanel ? matWood : matTealDoor,
    );
    panel.position.set(def.width / 2, def.height / 2, 0);
    panel.castShadow = !isSoftwareGl;
    pivot.add(panel);

    const handle = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(0.06, 0.18, 0.16)),
      matFlagPole,
    );
    handle.position.set(def.width - 0.18, 1.05, 0);
    pivot.add(handle);

    // Solid side jamb frame
    const frameMat = matDarkMetal;
    const j1 = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.12, def.height + 0.12, 0.24)), frameMat);
    j1.position.set(-0.04, def.height / 2, 0);
    const j2 = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.12, def.height + 0.12, 0.24)), frameMat);
    j2.position.set(def.width + 0.04, def.height / 2, 0);
    const topBar = new THREE.Mesh(trackG(new THREE.BoxGeometry(def.width + 0.2, 0.14, 0.24)), frameMat);
    topBar.position.set(def.width / 2, def.height + 0.05, 0);

    const frameGroup = new THREE.Group();
    frameGroup.position.set(def.x, def.y, def.z);
    if (def.axis === 'z') frameGroup.rotation.y = Math.PI / 2;
    frameGroup.add(j1, j2, topBar);
    worldGroup.add(frameGroup);
    worldGroup.add(pivot);

    // Collision box for closed door
    const halfW = def.axis === 'x' ? def.width / 2 : 0.15;
    const halfD = def.axis === 'z' ? def.width / 2 : 0.15;
    const cx = def.axis === 'x' ? def.x + def.width / 2 : def.x;
    const cz = def.axis === 'z' ? def.z - def.width / 2 : def.z;
    colliders.push({
      minX: cx - halfW,
      maxX: cx + halfW,
      minY: def.y,
      maxY: def.y + def.height,
      minZ: cz - halfD,
      maxZ: cz + halfD,
      doorId: def.id,
    });

    const startAngle = def.startsOpen ? (def.openAngle ?? -Math.PI * 0.48) : 0;
    pivot.rotation.y += startAngle;
    doors.set(def.id, {
      def,
      pivot,
      isOpen: !!def.startsOpen,
      currentAngle: startAngle,
      targetAngle: startAngle,
    });

    interactables.push({
      id: `door_int_${def.id}`,
      kind: 'door',
      refId: def.id,
      doorId: def.id,
      label: def.label,
      hint: def.locked ? { ar: 'مقفل', en: 'Locked' } : { ar: 'فتح / إغلاق', en: 'Open / Close' },
      mesh: panel,
      position: { x: cx, y: def.y + 1.25, z: cz },
    });
  };

  const addPickup = (
    id: string,
    kind: InteractableObject['kind'],
    refId: string,
    x: number,
    y: number,
    z: number,
    label: BilingualText,
    hint?: BilingualText,
    colorHex?: number,
    rotY = 0,
  ) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    if (kind === 'document') {
      const sheet = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.36, 0.025, 0.48)), matPaper);
      sheet.position.y = 0.015;
      sheet.rotation.y = 0.25;
      g.add(sheet);
    } else if (kind === 'recording') {
      const tape = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.28, 0.055, 0.18)), matDarkMetal);
      tape.position.y = 0.03;
      g.add(tape);
      const labelStrip = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.2, 0.01, 0.1)), matGlowPickup);
      labelStrip.position.y = 0.06;
      g.add(labelStrip);
    } else if (kind === 'save') {
      const desk = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.28, 0.34, 0.18, 12)), matSaveGlow);
      desk.position.y = 0.09;
      g.add(desk);
      const top = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.28, 0.08, 0.36)), matPaper);
      top.position.y = 0.22;
      g.add(top);
    } else if (kind === 'puzzle') {
      const panel = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.45, 0.48, 0.16)), matGlowPickup);
      panel.position.y = 0.24;
      g.add(panel);
    } else {
      const m = colorHex
        ? trackM(new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.25, roughness: 0.4 }))
        : matGlowPickup;
      const bagOrItem = new THREE.Mesh(
        refId === 'backpack'
          ? trackG(new THREE.BoxGeometry(0.46, 0.56, 0.26))
          : trackG(new THREE.BoxGeometry(0.26, 0.16, 0.26)),
        m,
      );
      bagOrItem.position.y = refId === 'backpack' ? 0.28 : 0.08;
      g.add(bagOrItem);
    }
    worldGroup.add(g);
    interactables.push({
      id,
      kind,
      refId,
      label,
      hint,
      mesh: g,
      position: { x, y: y + 0.25, z },
    });
  };

  // =========================================================================
  // 1. EXPANSIVE OUTDOOR DESERT TERRAIN & PERIMETER (no floating void!)
  // =========================================================================
  const addSandPatch = (x0: number, x1: number, z0: number, z1: number) => {
    const p = new THREE.Mesh(trackG(new THREE.PlaneGeometry(x1 - x0, z1 - z0)), matSand);
    p.rotation.x = -Math.PI / 2;
    p.position.set((x0 + x1) / 2, -0.06, (z0 + z1) / 2);
    p.receiveShadow = true;
    worldGroup.add(p);
  };
  addSandPatch(-120, -24.5, -120, 120);
  addSandPatch(24.5, 120, -120, 120);
  addSandPatch(-24.5, 24.5, -120, -24.5);
  addSandPatch(-24.5, 24.5, 24.5, 120);

  // School Yard concrete perimeter slab (cut cleanly around building footprint so no z-fighting or covered Basement stairwell!)
  addSlabRect(-48, -24.5, -46, 46, -0.01, matConcrete);
  addSlabRect(24.5, 48, -46, 46, -0.01, matConcrete);
  addSlabRect(-24.5, 24.5, -46, -24.5, -0.01, matConcrete);
  addSlabRect(-24.5, 24.5, 24.5, 46, -0.01, matConcrete);

  // Football Field (East outdoor)
  addFloorSlab(33, 0.01, 4, 16, 30, matGreenPitch);
  // Goal post (composite)
  const addGoal = (gx: number, gz: number) => {
    const g = new THREE.Group();
    g.position.set(gx, 0, gz);
    const p1 = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 8)), matFlagPole);
    p1.position.set(-2.5, 1.2, 0);
    const p2 = p1.clone();
    p2.position.set(2.5, 1.2, 0);
    const bar = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.06, 0.06, 5.1, 8)), matFlagPole);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 2.4, 0);
    g.add(p1, p2, bar);
    worldGroup.add(g);
  };
  addGoal(33, -10);
  addGoal(33, 18);

  // Basketball Court (West outdoor)
  addFloorSlab(-33, 0.01, 3, 16, 24, matCourtBlue);
  const hoopPole = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.09, 0.1, 3.6, 8)), matDarkMetal);
  hoopPole.position.set(-33, 1.8, 14);
  worldGroup.add(hoopPole);
  const backboard = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.8, 1.1, 0.08)), matPaper);
  backboard.position.set(-33, 3.25, 13.7);
  worldGroup.add(backboard);
  const rim = new THREE.Mesh(trackG(new THREE.TorusGeometry(0.28, 0.03, 8, 16)), matRust);
  rim.rotation.x = Math.PI / 2;
  rim.position.set(-33, 2.92, 13.3);
  worldGroup.add(rim);

  // Outer School Fence / Wall (سور المدرسة)
  addWall(0, 0, 42, 92, 3.4, 0.6, matConcrete, true);
  addWall(0, 0, -42, 92, 3.4, 0.6, matConcrete, true);
  addWall(-46, 0, 0, 0.6, 3.4, 84, matConcrete, true);
  addWall(46, 0, 0, 0.6, 3.4, 84, matConcrete, true);

  // Saudi Flag Pole in Courtyard (ساحة الطابور الصباحي / الساحة الداخلية)
  const pole = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.07, 0.11, 7.6, 10)), matFlagPole);
  pole.position.set(0, 3.8, 0);
  worldGroup.add(pole);
  const poleBase = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.5, 0.65, 0.35, 12)), matConcrete);
  poleBase.position.set(0, 0.17, 0);
  worldGroup.add(poleBase);
  const flagMesh = new THREE.Mesh(trackG(new THREE.PlaneGeometry(2.6, 1.6, 8, 2)), matSaudiFlag);
  flagMesh.position.set(1.3, 6.6, 0);
  worldGroup.add(flagMesh);

  // Courtyard Shade Canopy & Columns
  addWall(-6, 0, -6, 0.45, 4.2, 0.45, matConcrete);
  addWall(6, 0, -6, 0.45, 4.2, 0.45, matConcrete);
  addWall(-6, 0, 6, 0.45, 4.2, 0.45, matConcrete);
  addWall(6, 0, 6, 0.45, 4.2, 0.45, matConcrete);

  // Exterior Guard Booth, Abandoned Shed & Waste Area containers
  addWall(-18, 0, 33, 6, 3.0, 0.35, matWall);
  addWall(-18, 0, 29, 0.35, 3.0, 4, matWall);
  addWallSign('غرفة الحارس الخارجية', 'OUTER GUARD', -18, 2.4, 33.205, 0);
  addWall(-31, 0, -27, 8, 3.1, 0.4, matRust);
  addWallSign('المستودع المهجور', 'SHED', -31, 2.4, -26.77, 0);
  const dumpsterMat = trackM(new THREE.MeshStandardMaterial({ color: 0x384d3b, roughness: 0.72, metalness: 0.4 }));
  const dumpster = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.4, 1.35, 1.5)), dumpsterMat);
  dumpster.position.set(32, 0.68, -28);
  worldGroup.add(dumpster);
  // Parked old car silhouette in parking lot
  const carGroup = new THREE.Group();
  carGroup.position.set(22, 0, 32);
  const carBody = new THREE.Mesh(trackG(new THREE.BoxGeometry(4.2, 0.78, 1.75)), matConcrete);
  carBody.position.y = 0.68;
  const carCab = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.1, 0.68, 1.55)), matGlass);
  carCab.position.set(-0.2, 1.38, 0);
  carGroup.add(carBody, carCab);
  worldGroup.add(carGroup);
  addShadowDisc(22, 0, 32, 3.6);

  // =========================================================================
  // 2. GROUND FLOOR BUILDING SHELL (y = 0..4.0) with REAL STAIRWELL CUTOUT
  // =========================================================================
  const H = 4.0;
  // Ground floor slab (y = 0) cut around Basement stairwell (x: -20.5..-17.5, z: -21.5..-13.5)
  addSlabRect(-24.5, -20.5, -24.5, 24.5, 0, matFloor);
  addSlabRect(-17.5, 24.5, -24.5, 24.5, 0, matFloor);
  addSlabRect(-20.5, -17.5, -24.5, -21.5, 0, matFloor);
  addSlabRect(-20.5, -17.5, -13.5, 24.5, 0, matFloor);

  // Ground ceiling / 2nd Floor slab (y = FLOOR_HEIGHT) leaving BOTH Courtyard (-10..10, -10..10)
  // AND Ground->2nd stairwell cutout (x: 6.0..9.2, z: 10.0..16.0)!
  // South wing (z: 10..24.5) split cleanly around stairwell (x: 6.0..9.2, z: 10.0..16.0)
  addSlabRect(-24.5, 6.0, 10, 24.5, FLOOR_HEIGHT, matFloor);
  addSlabRect(9.2, 24.5, 10, 24.5, FLOOR_HEIGHT, matFloor);
  addSlabRect(6.0, 9.2, 16.0, 24.5, FLOOR_HEIGHT, matFloor);
  // North wing (z: -24.5..-10)
  addSlabRect(-24.5, 24.5, -24.5, -10, FLOOR_HEIGHT, matFloor);
  // West wing (x: -24.5..-10, z: -10..10)
  addSlabRect(-24.5, -10, -10, 10, FLOOR_HEIGHT, matFloor);
  // East wing (x: 10..24.5, z: -10..10)
  addSlabRect(10, 24.5, -10, 10, FLOOR_HEIGHT, matFloor);

  // Outer perimeter walls (with flush South Main Gate opening x: -2.2..2.2 + upper lintel + dusk exterior windows)
  addWall(-14.5, 0, 24, 20, H, 0.4);
  addWall(-3.35, 0, 24, 2.3, H, 0.4);
  addWall(0, 3.1, 24, 4.4, H - 3.1, 0.4, matWallUpper, false);
  addWall(3.35, 0, 24, 2.3, H, 0.4);
  addWall(14.5, 0, 24, 20, H, 0.4);
  addWall(0, 0, -24, 49, H, 0.4);
  addOuterWallWithWindows(-24, 0, -24, 24, [-13.0, 0.0, 6.0, 16.4], 1.8);
  addOuterWallWithWindows(24, 0, -24, 24, [-17.0, -7.0, 6.4, 21.0], 2.0);

  // Classroom 2-A (z: 8..18) - STARTING ROOM with flush 2.0m doorway (z: 12.8..14.8) & lintel header
  addWall(14, 0, 16.4, 0.35, H, 3.2);
  addWall(14, 0, 10.4, 0.35, H, 4.8);
  addWall(14, 2.5, 13.8, 0.35, H - 2.5, 2.0, matWallUpper, false);
  addWall(19, 0, 18, 10, H, 0.35);
  addWall(19, 0, 8, 10, H, 0.35);
  // Classroom 2-B (z: -2..8) - open 2.4m doorway (z: 1.8..4.2)
  addWall(14, 0, 6.1, 0.35, H, 3.8);
  addWall(14, 0, -0.1, 0.35, H, 3.8);
  addWall(14, 2.5, 3.0, 0.35, H - 2.5, 2.4, matWallUpper, false);
  addWall(19, 0, -2, 10, H, 0.35);
  // Science Lab (z: -12..-2) - open 2.4m doorway (z: -8.2..-5.8)
  addWall(14, 0, -3.9, 0.35, H, 3.8);
  addWall(14, 0, -10.1, 0.35, H, 3.8);
  addWall(14, 2.5, -7.0, 0.35, H - 2.5, 2.4, matWallUpper, false);
  addWall(19, 0, -12, 10, H, 0.35);
  // Computer Lab (z: -24..-12) - flush West wall to outer North wall (-24), open 2.4m doorway (z: -18.2..-15.8)
  addWall(14, 0, -13.9, 0.35, H, 3.8);
  addWall(14, 0, -21.1, 0.35, H, 5.8);
  addWall(14, 2.5, -17.0, 0.35, H - 2.5, 2.4, matWallUpper, false);

  // West wing room dividers (x = -14) with flush doorways & headers
  // Principal Office (z: 10..18) doorway z: 12.6..14.4
  addWall(-14, 0, 16.2, 0.35, H, 3.6);
  addWall(-14, 0, 11.3, 0.35, H, 2.6);
  addWall(-14, 2.5, 13.5, 0.35, H - 2.5, 1.8, matWallUpper, false);
  addWall(-19, 0, 18, 10, H, 0.35);
  addWall(-19, 0, 10, 10, H, 0.35);
  // Vice Principal (z: 2..10) - open 2.2m doorway (z: 4.8..7.0)
  addWall(-14, 0, 8.5, 0.35, H, 3.0);
  addWall(-14, 0, 3.4, 0.35, H, 2.8);
  addWall(-14, 2.5, 5.9, 0.35, H - 2.5, 2.2, matWallUpper, false);
  addWall(-19, 0, 2, 10, H, 0.35);
  // Teachers' Room (z: -8..2) - open 2.4m doorway (z: -4.2..-1.8)
  addWall(-14, 0, 0.1, 0.35, H, 3.8);
  addWall(-14, 0, -6.1, 0.35, H, 3.8);
  addWall(-14, 2.5, -3.0, 0.35, H - 2.5, 2.4, matWallUpper, false);
  addWall(-19, 0, -8, 10, H, 0.35);
  // Counselor (z: -18..-8) - open 2.4m doorway (z: -14.2..-11.8)
  addWall(-14, 0, -9.9, 0.35, H, 3.8);
  addWall(-14, 0, -16.1, 0.35, H, 3.8);
  addWall(-14, 2.5, -13.0, 0.35, H - 2.5, 2.4, matWallUpper, false);
  // Storage Room (z: -24..-18) - wide open entrance (z: -22.2..-19.8)
  addWall(-14, 0, -18.9, 0.35, H, 1.8);
  addWall(-14, 0, -23.1, 0.35, H, 1.8);
  addWall(-14, 2.5, -21.0, 0.35, H - 2.5, 2.4, matWallUpper, false);
  // Storage Room south wall split cleanly around Basement stairwell (x: -20.5..-17.5)
  addWall(-22.25, 0, -18, 3.5, H, 0.35);
  addWall(-15.75, 0, -18, 3.5, H, 0.35);

  // North Rooms (Library, Canteen, Restrooms) z = -16 with clear open doorways
  addWall(-11.8, 0, -16, 4.4, H, 0.35);
  addWall(-5.8, 0, -16, 3.6, H, 0.35);
  addWall(-8.6, 2.5, -16, 2.0, H - 2.5, 0.35, matWallUpper, false);
  addWall(-2.2, 0, -16, 3.6, H, 0.35);
  addWall(4.2, 0, -16, 3.6, H, 0.35);
  addWall(1.0, 2.5, -16, 2.8, H - 2.5, 0.35, matWallUpper, false);
  addWall(7.5, 0, -16, 3.0, H, 0.35);
  addWall(12.7, 0, -16, 2.6, H, 0.35);
  addWall(10.2, 2.5, -16, 2.4, H - 2.5, 0.35, matWallUpper, false);
  addWall(-4, 0, -20, 0.35, H, 8);
  addWall(6, 0, -20, 0.35, H, 8);

  // South Rooms (Guard Office & Electrical Room) WITH OPEN DOORWAYS CLEAR OF STAIR LANDING
  addWall(-12.2, 0, 18, 3.6, H, 0.35);
  addWall(-6.6, 0, 18, 3.2, H, 0.35);
  addWall(-9.3, 2.5, 18, 2.2, H - 2.5, 0.35, matWallUpper, false);
  // Electrical Room doorway at x: 10.2..12.6 (keeps x: 6.0..9.2 stair landing 100% unobstructed)
  addWall(7.6, 0, 18, 5.2, H, 0.35);
  addWall(13.3, 0, 18, 1.4, H, 0.35);
  addWall(11.4, 2.5, 18, 2.4, H - 2.5, 0.35, matWallUpper, false);
  // PA Room side dividers (x = -5, 5) + Guard/Electrical wing outer side walls (x = -14, 14)
  addWall(-5, 0, 21.0, 0.35, H, 6);
  addWall(5, 0, 21.0, 0.35, H, 6);
  addWall(-14, 0, 21.0, 0.35, H, 6);
  addWall(14, 0, 21.0, 0.35, H, 6);

  // --- Arabic Signage on Ground Floor (mounted flush against exact wall faces, zero floating/overlap) ---
  addWallSign('الفصل 2-أ', 'ROOM 2-A', 13.795, 2.95, 13.8, -Math.PI / 2);
  addWallSign('الفصل 2-ب', 'ROOM 2-B', 13.795, 2.95, 3.0, -Math.PI / 2);
  addWallSign('المختبر العلمي', 'SCIENCE LAB', 13.795, 2.95, -7.0, -Math.PI / 2);
  addWallSign('معمل الحاسب', 'COMPUTER LAB', 13.795, 2.95, -17.0, -Math.PI / 2);
  addWallSign('مكتب المدير', 'PRINCIPAL', -13.795, 2.95, 13.5, Math.PI / 2);
  addWallSign('مكتب الوكيل', 'VICE PRINCIPAL', -13.795, 2.95, 5.9, Math.PI / 2);
  addWallSign('غرفة المعلمين', 'TEACHERS', -13.795, 2.95, -3.0, Math.PI / 2);
  addWallSign('المرشد الطلابي', 'COUNSELOR', -13.795, 2.95, -13.0, Math.PI / 2);
  addWallSign('المستودع', 'STORAGE', -13.795, 2.95, -21.0, Math.PI / 2);
  addWallSign('المكتبة', 'LIBRARY', -8.6, 2.95, -15.795, 0);
  addWallSign('المقصف المدرسي', 'CANTEEN', 1.0, 2.95, -15.795, 0);
  addWallSign('دورات المياه', 'RESTROOMS', 10.2, 2.95, -15.795, 0);
  addWallSign('مكتب الحارس', 'GUARD', -9.3, 2.95, 17.795, Math.PI);
  addWallSign('غرفة الكهرباء', 'ELECTRICAL', 11.4, 2.95, 17.795, Math.PI);
  addWallSign('الإذاعة المدرسية', 'PA ROOM', -4.795, 2.75, 20.8, Math.PI / 2);
  addWallSign('متوسطة النور – 1428 هـ', 'LAST PERIOD', 0, 3.60, 23.77, Math.PI, 3.9, 0.60);

  // --- Authentic Saudi Details in Classroom 2-A (Starting Room!) ---
  const boardMesh = addDecorPlane(textures.chalkboardNormal, 23.782, 1.85, 13, -Math.PI / 2, 4.8, 1.65);
  chalkboardMeshes.push(boardMesh);
  addDecorPlane(textures.saudiFlag, 23.782, 2.95, 15.8, -Math.PI / 2, 1.1, 0.72);
  addDecorPlane(textures.calendar1428, 23.782, 2.15, 10.1, -Math.PI / 2, 0.7, 0.96);
  addDecorPlane(textures.scheduleBoard, 19.2, 2.0, 17.807, Math.PI, 1.85, 1.15);
  addDecorPlane(textures.honorRoll, 19.2, 2.0, 8.193, 0, 1.85, 1.15);
  addWallClock(14.20, 3.12, 13.8, Math.PI / 2, 0.34);
  addAcUnit(23.54, 2.2, 17.0, -Math.PI / 2);

  // Student desks in Classroom 2-A (open center aisle where Khalid wakes up!)
  addStudentDesk(16.8, 0, 10.2, Math.PI / 2);
  addStudentDesk(19.6, 0, 10.2, Math.PI / 2);
  addStudentDesk(16.8, 0, 15.6, Math.PI / 2);
  addStudentDesk(19.6, 0, 15.6, Math.PI / 2);
  addCeilingFan(19, H, 13);
  addFluorescentFixture(19, H, 11, 0, Math.PI / 2);
  addFluorescentFixture(19, H, 15, 0, Math.PI / 2);

  // Classroom 2-B, Labs, Library, Offices & Outdoor Saudi Furnishings
  addStudentDesk(18.5, 0, 2.2, Math.PI / 2);
  addStudentDesk(21.2, 0, 2.2, Math.PI / 2);
  addDecorPlane(textures.chalkboardNormal, 23.782, 1.85, 3, -Math.PI / 2, 4.4, 1.5);
  addCeilingFan(19, H, 3);
  addFluorescentFixture(19, H, 3, 0);

  // Science lab & Computer Lab
  addLabBench(19.0, 0, -7.0, 0);
  addLabBench(21.6, 0, -4.4, Math.PI / 2);
  addLabBench(21.6, 0, -9.6, Math.PI / 2);
  addCrtComputer(20.5, 0, -15, -Math.PI / 2, true);
  addCrtComputer(20.5, 0, -18.5, -Math.PI / 2, true);
  addCrtComputer(17.4, 0, -21.2, 0, true);
  addArchiveBoxStack(22.4, 0, -22.5, 0.2);
  addFluorescentFixture(19, H, -7, 0);
  addFluorescentFixture(19, H, -17, 0);

  // Principal, Vice Principal, Teachers' Room, Counselor, Storage
  addOfficeDesk(-19.5, 0, 14, -Math.PI / 2);
  addCourtyardBench(-17.0, 0, 11.4, 0);
  addWallClock(-19.0, 2.75, 17.78, Math.PI, 0.3);
  addDecorPlane(textures.saudiFlag, -23.782, 2.4, 14, Math.PI / 2, 1.4, 0.88);
  addBookshelf(-22.5, 0, 11.4, Math.PI / 2);
  addOfficeDesk(-19, 0, 6, -Math.PI / 2);
  addArchiveBoxStack(-22.4, 0, 3.2, 0.2);
  addConferenceTable(-19, 0, -3, 0);
  addBookshelf(-23.2, 0, -6.5, Math.PI / 2);
  addWallClock(-19.0, 2.75, 1.78, Math.PI, 0.3);
  addOfficeDesk(-21.6, 0, -10.5, 0);
  addCourtyardBench(-16.2, 0, -10.0, Math.PI);
  addArchiveBoxStack(-22.2, 0, -22.2, 0.3);
  addBookshelf(-22.8, 0, -19.6, Math.PI / 2, 1.9);
  addFluorescentFixture(-19, H, 14, 0);
  addFluorescentFixture(-19, H, -3, 0);
  addFluorescentFixture(-19, H, -13, 0);

  // Library, Canteen, Restrooms & Courtyard / Outdoor Palms
  addBookshelf(-11.5, 0, -21, 0);
  addBookshelf(-7.5, 0, -21, 0);
  addBookshelf(-5.4, 0, -18.2, -Math.PI / 2);
  addCanteenCounter(0.8, 0, -21.2);
  addArchiveBoxStack(-2.5, 0, -22.4, 0.1);
  addRestroomFixtures(10.0, 0, -21.8);
  addWaterCooler(0, 0, -14.8, 0);
  addWaterCooler(-11.2, 0, 6, Math.PI / 2);
  addCourtyardBench(-4.2, 0, -5.8, Math.PI / 4);
  addCourtyardBench(4.2, 0, -5.8, -Math.PI / 4);
  addCourtyardBench(-4.2, 0, 5.8, (3 * Math.PI) / 4);
  addCourtyardBench(4.2, 0, 5.8, (-3 * Math.PI) / 4);
  addPalmTree(-28, 0, 22);
  addPalmTree(28, 0, 22);
  addPalmTree(-28, 0, -22);
  addPalmTree(28, 0, -22);

  // Electrical room panel & PA room consoles
  addDecorPlane(textures.breakerTex, 10.5, 1.65, 23.782, Math.PI, 0.85, 1.15);
  addArchiveBoxStack(7.0, 0, 22.4, 0);
  addOfficeDesk(-11.4, 0, 21.8, 0);
  addWallClock(-9.5, 2.75, 23.78, Math.PI, 0.3);

  // Corridor Fluorescent fixtures + fans + clocks
  for (const cz of [-10, -2, 6, 14]) {
    addFluorescentFixture(11.6, H, cz, 0, Math.PI / 2);
    addFluorescentFixture(-11.6, H, cz, 0, Math.PI / 2);
  }
  addWallClock(-2.2, 2.85, -15.80, 0, 0.34);
  addAcUnit(-12, 2.4, 23.54, Math.PI);

  // --- Hiding Lockers ---
  addHidingLocker('ground_east', 12.6, 0, 4.0, -Math.PI / 2);
  addHidingLocker('ground_west', -12.6, 0, -6.5, Math.PI / 2);
  addHidingLocker('teachers', -15.5, 0, -7.2, 0);
  addHidingLocker('basement_1', -10.5, -FLOOR_HEIGHT, -4.0, Math.PI / 2);
  addHidingLocker('second_1', 12.6, FLOOR_HEIGHT, -2.0, -Math.PI / 2);

  // =========================================================================
  // 3. SECOND FLOOR (y = 4.2) & ROOFTOP (y = 8.4) WITH REAL STAIRWELL CUTOUT
  // =========================================================================
  // Rooftop slab (y = FLOOR_HEIGHT * 2) cut cleanly around 2nd->Roof stairwell (x: -13.6..-10.6, z: 13.5..21.5)
  addSlabRect(-24.5, -13.6, -24.5, 24.5, FLOOR_HEIGHT * 2, matConcrete);
  addSlabRect(-10.6, 24.5, -24.5, 24.5, FLOOR_HEIGHT * 2, matConcrete);
  addSlabRect(-13.6, -10.6, -24.5, 13.5, FLOOR_HEIGHT * 2, matConcrete);
  addSlabRect(-13.6, -10.6, 21.5, 24.5, FLOOR_HEIGHT * 2, matConcrete);

  // Outer 2nd floor walls with Dusk Windows
  addWall(0, FLOOR_HEIGHT, 24, 49, H, 0.4);
  addWall(0, FLOOR_HEIGHT, -24, 49, H, 0.4);
  addOuterWallWithWindows(-24, FLOOR_HEIGHT, -24, 24, [-10.0, 1.0, 11.0, 20.0], 2.2);
  addOuterWallWithWindows(24, FLOOR_HEIGHT, -24, 24, [-21.2, -4.0, 8.2, 19.0], 2.0);
  // Courtyard guardrail (completely closed on all 4 sides — ZERO void drop-offs!)
  addWall(0, FLOOR_HEIGHT, 10, 20.25, 1.15, 0.25, matConcrete);
  addWall(0, FLOOR_HEIGHT, -10, 20.25, 1.15, 0.25, matConcrete);
  addWall(10, FLOOR_HEIGHT, 0, 0.25, 1.15, 20.25, matConcrete);
  addWall(-10, FLOOR_HEIGHT, 0, 0.25, 1.15, 20.25, matConcrete);
  // Solid waist-high guardrails around the 2nd-floor Ground->2nd stairwell opening (x: 6.0..9.2, z: 10.0..16.0)
  // Leaves ONLY z = 16.0 open as the safe top landing exit onto the South corridor slab!
  addWall(6.0, FLOOR_HEIGHT, 13.0, 0.22, 1.15, 6.12, matConcrete);
  addWall(9.2, FLOOR_HEIGHT, 13.0, 0.22, 1.15, 6.12, matConcrete);

  // Second floor COMPLETE enclosed room dividers with framed doorways (zero missing walls!)
  // East Wing:
  // 1) Room 12 (الفصل رقم 12) (z: -24..-10) doorway z: -16..-14
  addWall(14, FLOOR_HEIGHT, -12, 0.35, H, 4.0);
  addWall(14, FLOOR_HEIGHT, -20.0, 0.35, H, 8.0);
  addWall(14, FLOOR_HEIGHT + 2.5, -15.0, 0.35, H - 2.5, 2.0, matWallUpper, false);
  addWall(19, FLOOR_HEIGHT, -10, 10, H, 0.35);
  // 2) Extra Science Lab (المختبر الإضافي) (z: -10..2) doorway z: -5.2..-2.8
  addWall(14, FLOOR_HEIGHT, -7.6, 0.35, H, 4.8);
  addWall(14, FLOOR_HEIGHT, -0.4, 0.35, H, 4.8);
  addWall(14, FLOOR_HEIGHT + 2.5, -4.0, 0.35, H - 2.5, 2.4, matWallUpper, false);
  addWall(19, FLOOR_HEIGHT, 2, 10, H, 0.35);
  // 3) 2nd Floor Classrooms (فصول الدور الثاني) (z: 2..14) doorway z: 7.0..9.4
  addWall(14, FLOOR_HEIGHT, 11.7, 0.35, H, 4.6);
  addWall(14, FLOOR_HEIGHT, 4.5, 0.35, H, 5.0);
  addWall(14, FLOOR_HEIGHT + 2.5, 8.2, 0.35, H - 2.5, 2.4, matWallUpper, false);
  addWall(19, FLOOR_HEIGHT, 14, 10, H, 0.35);
  // 4) Teachers' Meeting Room (غرفة اجتماعات المعلمين) (z: 14..24) doorway z: 17.8..20.2
  addWall(14, FLOOR_HEIGHT, 15.9, 0.35, H, 3.8);
  addWall(14, FLOOR_HEIGHT, 22.1, 0.35, H, 3.8);
  addWall(14, FLOOR_HEIGHT + 2.5, 19.0, 0.35, H - 2.5, 2.4, matWallUpper, false);

  // West Wing:
  // 1) South-West Paper Storage (z: 16..24) — doorway moved past stair end (z: 21.6..23.6, clear of Rooftop stairs at z: 13.5..21.5)
  addWall(-14, FLOOR_HEIGHT, 18.8, 0.35, H, 5.6);
  addWall(-14, FLOOR_HEIGHT, 23.8, 0.35, H, 0.4);
  addWall(-14, FLOOR_HEIGHT + 2.5, 22.6, 0.35, H - 2.5, 2.0, matWallUpper, false);
  addWall(-19, FLOOR_HEIGHT, 16, 10, H, 0.35);
  // 2) Learning Resources (مصادر التعلم) (z: 6..16) doorway z: 10.0..12.0
  addWall(-14, FLOOR_HEIGHT, 14.0, 0.35, H, 4.0);
  addWall(-14, FLOOR_HEIGHT, 8.0, 0.35, H, 4.0);
  addWall(-14, FLOOR_HEIGHT + 2.5, 11.0, 0.35, H - 2.5, 2.0, matWallUpper, false);
  addWall(-19, FLOOR_HEIGHT, 6, 10, H, 0.35);
  // 3) Old Computer Lab (معمل الحاسب القديم) (z: -4..6) doorway z: 0.0..2.0
  addWall(-14, FLOOR_HEIGHT, 4.0, 0.35, H, 4.0);
  addWall(-14, FLOOR_HEIGHT, -2.0, 0.35, H, 4.0);
  addWall(-14, FLOOR_HEIGHT + 2.5, 1.0, 0.35, H - 2.5, 2.0, matWallUpper, false);
  addWall(-19, FLOOR_HEIGHT, -4, 10, H, 0.35);
  // 4) Activities Room (غرفة النشاط) (z: -16..-4) doorway z: -11.2..-8.8 — far away from all staircases!
  addWall(-14, FLOOR_HEIGHT, -6.4, 0.35, H, 4.8);
  addWall(-14, FLOOR_HEIGHT, -13.6, 0.35, H, 4.8);
  addWall(-14, FLOOR_HEIGHT + 2.5, -10.0, 0.35, H - 2.5, 2.4, matWallUpper, false);

  // North Wing:
  // Book Storage (x: -14..-4, z: -24..-16) & Old Files (x: -4..14, z: -24..-16) + West Annex divider (-19, -16)
  addWall(-19, FLOOR_HEIGHT, -16, 10, H, 0.35);
  addWall(-14, FLOOR_HEIGHT, -20, 0.35, H, 8);
  addWall(-11.8, FLOOR_HEIGHT, -16, 4.4, H, 0.35);
  addWall(-5.8, FLOOR_HEIGHT, -16, 3.6, H, 0.35);
  addWall(-8.6, FLOOR_HEIGHT + 2.5, -16, 2.0, H - 2.5, 0.35, matWallUpper, false);
  addWall(-0.5, FLOOR_HEIGHT, -16, 7.0, H, 0.35);
  addWall(9.8, FLOOR_HEIGHT, -16, 8.4, H, 0.35);
  addWall(4.3, FLOOR_HEIGHT + 2.5, -16, 2.6, H - 2.5, 0.35, matWallUpper, false);
  addWall(-4, FLOOR_HEIGHT, -20, 0.35, H, 8);

  // Second Floor signage (all mounted flush against exact wall faces above real doorways)
  addWallSign('الفصل رقم 12', 'ROOM 12 – SEALED', 13.795, FLOOR_HEIGHT + 2.95, -15.0, -Math.PI / 2);
  addWallSign('المختبر الإضافي', 'EXTRA LAB', 13.795, FLOOR_HEIGHT + 2.95, -4.0, -Math.PI / 2);
  addWallSign('فصول الدور الثاني', '2ND CLASSROOMS', 13.795, FLOOR_HEIGHT + 2.95, 8.2, -Math.PI / 2);
  addWallSign('اجتماعات المعلمين', 'MEETING ROOM', 13.795, FLOOR_HEIGHT + 2.95, 19.0, -Math.PI / 2);
  addWallSign('غرفة الملفات القديمة', 'OLD FILES', 4.3, FLOOR_HEIGHT + 2.95, -15.795, 0);
  addWallSign('مستودع الكتب', 'BOOK STORAGE', -8.6, FLOOR_HEIGHT + 2.95, -15.795, 0);
  addWallSign('غرفة النشاط', 'ACTIVITIES', -13.795, FLOOR_HEIGHT + 2.95, -10.0, Math.PI / 2);
  addWallSign('معمل الحاسب القديم', 'OLD PC LAB', -13.795, FLOOR_HEIGHT + 2.95, 1.0, Math.PI / 2);
  addWallSign('مصادر التعلم', 'RESOURCES', -13.795, FLOOR_HEIGHT + 2.95, 11.0, Math.PI / 2);
  addWallSign('مستودع الأوراق', 'PAPER STORAGE', -13.795, FLOOR_HEIGHT + 2.95, 22.6, Math.PI / 2);
  const b2 = addDecorPlane(textures.chalkboardNormal, 23.782, FLOOR_HEIGHT + 1.85, -16, -Math.PI / 2, 4.6, 1.6);
  chalkboardMeshes.push(b2);
  addStudentDesk(19, FLOOR_HEIGHT, -16.0, Math.PI / 2);
  addStudentDesk(21.4, FLOOR_HEIGHT, -19.2, Math.PI / 2);
  addStudentDesk(19, FLOOR_HEIGHT, 9, Math.PI / 2);
  addStudentDesk(21.2, FLOOR_HEIGHT, 5.2, Math.PI / 2);
  addLabBench(19.0, FLOOR_HEIGHT, -4.0, 0);
  addLabBench(21.5, FLOOR_HEIGHT, -7.2, Math.PI / 2);
  addConferenceTable(19.0, FLOOR_HEIGHT, 19.0, 0);
  addWallClock(19.0, FLOOR_HEIGHT + 2.75, 23.78, Math.PI, 0.3);
  addCrtComputer(-19.5, FLOOR_HEIGHT, 1, Math.PI / 2, true);
  addCrtComputer(-19.5, FLOOR_HEIGHT, 4.0, Math.PI / 2, true);
  addBookshelf(-22.2, FLOOR_HEIGHT, 13.5, 0);
  addOfficeDesk(-18.5, FLOOR_HEIGHT, 9.2, Math.PI / 2);
  addConferenceTable(-19.0, FLOOR_HEIGHT, -10.0, 0);
  addDecorPlane(textures.saudiFlag, -23.782, FLOOR_HEIGHT + 2.5, -13.5, Math.PI / 2, 1.3, 0.8);
  addArchiveBoxStack(-21.5, FLOOR_HEIGHT, 20.0, 0.2);
  addArchiveBoxStack(-17.8, FLOOR_HEIGHT, 22.0, -0.3);
  addBookshelf(-9, FLOOR_HEIGHT, -21, 0);
  addArchiveBoxStack(-11.5, FLOOR_HEIGHT, -21.8, 0.15);
  addArchiveBoxStack(9.2, FLOOR_HEIGHT, -21.5, -0.2);
  addFluorescentFixture(11.6, FLOOR_HEIGHT + H, -14, 1, Math.PI / 2);
  addFluorescentFixture(11.6, FLOOR_HEIGHT + H, 4, 1, Math.PI / 2);
  addFluorescentFixture(-11.6, FLOOR_HEIGHT + H, 4, 1, Math.PI / 2);
  addFluorescentFixture(-11.6, FLOOR_HEIGHT + H, -10, 1, Math.PI / 2);
  addCeilingFan(19, FLOOR_HEIGHT + H, -16);
  addCeilingFan(19, FLOOR_HEIGHT + H, 8);

  // Rooftop perimeter parapet walls + stairwell hole guardrails (interlocking corners, leaves ONLY z = 13.5 open!)
  addWall(0, FLOOR_HEIGHT * 2, 24, 48.4, 1.35, 0.4, matConcrete);
  addWall(0, FLOOR_HEIGHT * 2, -24, 48.4, 1.35, 0.4, matConcrete);
  addWall(-24, FLOOR_HEIGHT * 2, 0, 0.4, 1.35, 48.4, matConcrete);
  addWall(24, FLOOR_HEIGHT * 2, 0, 0.4, 1.35, 48.4, matConcrete);
  addWall(-13.6, FLOOR_HEIGHT * 2, 17.5, 0.22, 1.12, 8.12, matConcrete);
  addWall(-10.6, FLOOR_HEIGHT * 2, 17.5, 0.22, 1.12, 8.12, matConcrete);
  addWall(-12.1, FLOOR_HEIGHT * 2, 21.5, 3.22, 1.12, 0.22, matConcrete);
  // Water tanks & AC condensers on roof
  for (const tx of [-16, -12]) {
    const tank = new THREE.Mesh(trackG(new THREE.CylinderGeometry(1.1, 1.1, 2.2, 14)), matPaper);
    tank.position.set(tx, FLOOR_HEIGHT * 2 + 1.1, -16);
    worldGroup.add(tank);
  }
  for (const [ax, az] of [[16, -18], [19, -18], [16, 16]]) {
    const unit = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.4, 1.1, 1.1)), matConcrete);
    unit.position.set(ax, FLOOR_HEIGHT * 2 + 0.55, az);
    worldGroup.add(unit);
  }
  addWallSign('سطح المدرسة', 'ROOFTOP', -12.1, FLOOR_HEIGHT * 2 + 0.85, 23.77, Math.PI, 2.2, 0.48);

  // =========================================================================
  // 4. BASEMENT & SECRET CHAMBERS (y = -4.2)
  // =========================================================================
  addFloorSlab(0, -FLOOR_HEIGHT, 0, 49, 48, matConcrete);
  addWall(0, -FLOOR_HEIGHT, 22, 46.4, H, 0.4, matBasementWall);
  addWall(0, -FLOOR_HEIGHT, -23, 46.4, H, 0.4, matBasementWall);
  addWall(-23, -FLOOR_HEIGHT, -0.5, 0.4, H, 45.4, matBasementWall);
  addWall(23, -FLOOR_HEIGHT, -0.5, 0.4, H, 45.4, matBasementWall);
  // Student Archive divider (x = 12) flush to North & Unmapped walls (open 8m doorway z: -9..-1)
  addWall(12, -FLOOR_HEIGHT, -16, 0.4, H, 14, matBasementWall);
  addWall(12, -FLOOR_HEIGHT, 4.5, 0.4, H, 11, matBasementWall);
  // Unmapped Chamber (00) south wall (z = 10) completely sealed left, right, & lintel above locked door_unmapped_room (x: 0..2, h: 2.6)
  addWall(-11.5, -FLOOR_HEIGHT, 10, 23, H, 0.4, matBasementWall);
  addWall(1.0, -FLOOR_HEIGHT + 2.6, 10, 2.0, H - 2.6, 0.4, matBasementWall, false);
  addWall(12.5, -FLOOR_HEIGHT, 10, 21, H, 0.4, matBasementWall);
  addWallSign('قبو المدرسة', 'BASEMENT', 0, -FLOOR_HEIGHT + 2.8, -22.77, 0);
  addWallSign('أرشيف ملفات الطلاب', 'ARCHIVE', 11.77, -FLOOR_HEIGHT + 2.8, -11.5, -Math.PI / 2);
  addWallSign('الغرفة رقم 00', 'UNMAPPED', 1.0, -FLOOR_HEIGHT + 3.05, 9.77, Math.PI);
  addBookshelf(16, -FLOOR_HEIGHT, -8, -Math.PI / 2);
  addBookshelf(16, -FLOOR_HEIGHT, -4, -Math.PI / 2);
  addBookshelf(16, -FLOOR_HEIGHT, 0, -Math.PI / 2);
  addFluorescentFixture(0, -FLOOR_HEIGHT + H, -6, -1);
  addFluorescentFixture(16, -FLOOR_HEIGHT + H, -4, -1);

  // =========================================================================
  // 5. WALKABLE STAIR RAMPS WITH SIDE HANDRAILS (Zero floor-tile clipping!)
  // =========================================================================
  const addStairVisual = (ramp: StairRamp, mat: THREE.Material) => {
    const steps = 16;
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      const sx = ramp.axis === 'x' ? ramp.minX + t * (ramp.maxX - ramp.minX) : (ramp.minX + ramp.maxX) / 2;
      const sz = ramp.axis === 'z' ? ramp.minZ + t * (ramp.maxZ - ramp.minZ) : (ramp.minZ + ramp.maxZ) / 2;
      const sy = ramp.yStart + t * (ramp.yEnd - ramp.yStart);
      const sw = ramp.axis === 'x' ? (ramp.maxX - ramp.minX) / steps + 0.04 : ramp.maxX - ramp.minX;
      const sd = ramp.axis === 'z' ? (ramp.maxZ - ramp.minZ) / steps + 0.04 : ramp.maxZ - ramp.minZ;
      const step = new THREE.Mesh(trackG(new THREE.BoxGeometry(sw, 0.24, sd)), mat);
      step.position.set(sx, sy - 0.12, sz);
      step.receiveShadow = true;
      worldGroup.add(step);
    }
    // Open metal safety handrails (vertical balusters + sloped top/mid rails — no opaque wall blocking corridor sightlines!)
    const posts = 6;
    const postGeo = trackG(new THREE.BoxGeometry(0.055, 0.95, 0.055));
    const dx = ramp.maxX - ramp.minX;
    const dz = ramp.maxZ - ramp.minZ;
    const dy = ramp.yEnd - ramp.yStart;
    const spanLen = ramp.axis === 'z' ? dz : dx;
    const railDiag = Math.hypot(spanLen, dy);
    const railAngle = Math.atan2(dy, spanLen);
    const railGeo = trackG(new THREE.BoxGeometry(0.06, 0.055, railDiag));
    const midRailGeo = trackG(new THREE.BoxGeometry(0.035, 0.035, railDiag));

    const sideCoords =
      ramp.axis === 'z'
        ? [ramp.minX + 0.04, ramp.maxX - 0.04]
        : [ramp.minZ + 0.04, ramp.maxZ - 0.04];

    for (const side of sideCoords) {
      for (let p = 0; p <= posts; p++) {
        const t = p / posts;
        const px = ramp.axis === 'z' ? side : ramp.minX + t * dx;
        const pz = ramp.axis === 'z' ? ramp.minZ + t * dz : side;
        const py = ramp.yStart + t * dy;
        const post = new THREE.Mesh(postGeo, matDarkMetal);
        post.position.set(px, py + 0.475, pz);
        worldGroup.add(post);
      }
      const midX = ramp.axis === 'z' ? side : (ramp.minX + ramp.maxX) / 2;
      const midZ = ramp.axis === 'z' ? (ramp.minZ + ramp.maxZ) / 2 : side;
      const midY = (ramp.yStart + ramp.yEnd) / 2;
      const topBar = new THREE.Mesh(railGeo, matDarkMetal);
      topBar.position.set(midX, midY + 0.95, midZ);
      const midBar = new THREE.Mesh(midRailGeo, matDarkMetal);
      midBar.position.set(midX, midY + 0.52, midZ);
      if (ramp.axis === 'z') {
        topBar.rotation.x = -railAngle;
        midBar.rotation.x = -railAngle;
      } else {
        topBar.rotation.y = Math.PI / 2;
        midBar.rotation.y = Math.PI / 2;
        topBar.rotation.x = -railAngle;
        midBar.rotation.x = -railAngle;
      }
      worldGroup.add(topBar, midBar);
    }
    ramps.push(ramp);
  };

  // Ground -> 2nd Floor Staircase: enter from open Courtyard at z=10 (y=0), walk UP South to solid 2nd-floor slab at z=16 (y=4.2)!
  addStairVisual({ minX: 6.0, maxX: 9.2, minZ: 10.0, maxZ: 16.0, axis: 'z', yStart: 0, yEnd: FLOOR_HEIGHT }, matConcrete);
  addWallSign('درج الدور الثاني', '2ND FLOOR', 7.6, 2.95, 17.795, Math.PI, 2.1, 0.45);

  // 2nd Floor -> Rooftop Staircase (South-West corridor, exits cleanly at z=13.5 onto solid roof slab!)
  addStairVisual({ minX: -13.6, maxX: -10.6, minZ: 13.5, maxZ: 21.5, axis: 'z', yStart: FLOOR_HEIGHT * 2, yEnd: FLOOR_HEIGHT }, matConcrete);
  addWallSign('درج السطح', 'ROOFTOP', -12.1, FLOOR_HEIGHT + 2.75, 23.77, Math.PI, 2.1, 0.45);

  // Ground -> Basement Stairwell (real floor hole at y = 0, waist-high guardrails around 3 exposed edges!)
  addStairVisual({ minX: -20.5, maxX: -17.5, minZ: -21.5, maxZ: -13.5, axis: 'z', yStart: -FLOOR_HEIGHT, yEnd: 0 }, matBasementWall);
  addWall(-20.5, 0, -17.5, 0.22, 1.05, 8.12, matConcrete);
  addWall(-17.5, 0, -17.5, 0.22, 1.05, 8.12, matConcrete);
  addWall(-19.0, 0, -21.5, 3.22, 1.05, 0.22, matConcrete);
  addWallSign('ممر القبو', 'BASEMENT', -23.77, 2.6, -15.5, Math.PI / 2, 2.1, 0.45);

  // =========================================================================
  // 6. DOORS (Interactive swinging doors on all major Ground & 2F rooms + progressive locks)
  // =========================================================================
  // Ground Floor East
  addDoor({
    id: 'door_classroom_1',
    zoneId: 'classroom_1',
    label: { ar: 'باب الفصل الدراسي (أ - 2)', en: 'Classroom 2-A Door' },
    x: 14, y: 0, z: 14.8, width: 2.0, height: 2.5, axis: 'z',
    locked: false, startsOpen: true, openAngle: -Math.PI * 0.48,
  });
  addDoor({
    id: 'door_classroom_2',
    zoneId: 'classroom_2',
    label: { ar: 'باب الفصل الدراسي (ب - 2)', en: 'Classroom 2-B Door' },
    x: 14, y: 0, z: 4.2, width: 2.4, height: 2.5, axis: 'z',
    locked: false, openAngle: -Math.PI * 0.48,
  });
  addDoor({
    id: 'door_science_lab',
    zoneId: 'science_lab',
    label: { ar: 'باب المختبر العلمي', en: 'Science Lab Door' },
    x: 14, y: 0, z: -5.8, width: 2.4, height: 2.5, axis: 'z',
    locked: false, openAngle: -Math.PI * 0.48,
  });
  addDoor({
    id: 'door_computer_lab',
    zoneId: 'computer_lab',
    label: { ar: 'باب معمل الحاسب', en: 'Computer Lab Door' },
    x: 14, y: 0, z: -15.8, width: 2.4, height: 2.5, axis: 'z',
    locked: false, openAngle: -Math.PI * 0.48,
  });
  // Ground Floor West
  addDoor({
    id: 'door_principal',
    zoneId: 'principal_office',
    label: { ar: 'باب مكتب المدير', en: "Principal's Office Door" },
    x: -14, y: 0, z: 14.4, width: 1.8, height: 2.5, axis: 'z',
    locked: true, requiredItemId: 'principal_key', requiredPuzzleId: 'teachers_key_cipher',
    openAngle: Math.PI * 0.48,
  });
  addDoor({
    id: 'door_vice_principal',
    zoneId: 'vice_principal',
    label: { ar: 'باب مكتب الوكيل', en: 'Vice Principal Door' },
    x: -14, y: 0, z: 7.0, width: 2.2, height: 2.5, axis: 'z',
    locked: false, openAngle: Math.PI * 0.48,
  });
  addDoor({
    id: 'door_teachers_room',
    zoneId: 'teachers_room',
    label: { ar: 'باب غرفة المعلمين', en: "Teachers' Room Door" },
    x: -14, y: 0, z: -1.8, width: 2.4, height: 2.5, axis: 'z',
    locked: false, openAngle: Math.PI * 0.48,
  });
  addDoor({
    id: 'door_counselor',
    zoneId: 'counselor_room',
    label: { ar: 'باب المرشد الطلابي', en: 'Counselor Office Door' },
    x: -14, y: 0, z: -11.8, width: 2.4, height: 2.5, axis: 'z',
    locked: false, openAngle: Math.PI * 0.48,
  });
  addDoor({
    id: 'door_storage',
    zoneId: 'storage_room',
    label: { ar: 'باب المستودع', en: 'Storage Room Door' },
    x: -14, y: 0, z: -19.8, width: 2.4, height: 2.5, axis: 'z',
    locked: false, openAngle: Math.PI * 0.48,
  });
  // Ground Floor North & South
  addDoor({
    id: 'door_library',
    zoneId: 'library',
    label: { ar: 'باب المكتبة', en: 'Library Door' },
    x: -9.6, y: 0, z: -16.0, width: 2.0, height: 2.5, axis: 'x',
    locked: false, startsOpen: true, openAngle: Math.PI * 0.48,
  });
  addDoor({
    id: 'door_canteen',
    zoneId: 'canteen',
    label: { ar: 'باب المقصف المدرسي', en: 'Canteen Door' },
    x: -0.4, y: 0, z: -16.0, width: 2.8, height: 2.5, axis: 'x',
    locked: false, openAngle: Math.PI * 0.48,
  });
  addDoor({
    id: 'door_restrooms',
    zoneId: 'restrooms',
    label: { ar: 'باب دورات المياه', en: 'Restrooms Door' },
    x: 9.0, y: 0, z: -16.0, width: 2.4, height: 2.5, axis: 'x',
    locked: false, openAngle: Math.PI * 0.48,
  });
  addDoor({
    id: 'door_guard_office',
    zoneId: 'guard_office',
    label: { ar: 'باب مكتب الحارس', en: 'Guard Office Door' },
    x: -10.4, y: 0, z: 18.0, width: 2.2, height: 2.5, axis: 'x',
    locked: false, startsOpen: true, openAngle: -Math.PI * 0.48,
  });
  addDoor({
    id: 'door_electrical',
    zoneId: 'electrical_room',
    label: { ar: 'باب غرفة الكهرباء', en: 'Electrical Room Door' },
    x: 10.2, y: 0, z: 18.0, width: 2.4, height: 2.5, axis: 'x',
    locked: false, openAngle: -Math.PI * 0.48,
  });
  addDoor({
    id: 'door_main_gate',
    zoneId: 'main_gate',
    label: { ar: 'البوابة الرئيسية الحديدية', en: 'Main Iron Gate' },
    x: -2.2, y: 0, z: 24, width: 4.4, height: 3.1, axis: 'x',
    locked: true, requiredItemId: 'main_gate_key', isMainGate: true,
  });
  // Second Floor Doors
  addDoor({
    id: 'door_room_12',
    zoneId: 'room_12',
    label: { ar: 'باب الفصل رقم 12', en: 'Room 12 Door' },
    x: 14, y: FLOOR_HEIGHT, z: -14.0, width: 2.0, height: 2.5, axis: 'z',
    locked: true, requiredItemId: 'room12_key', requiredPuzzleId: 'schedule_chimes',
  });
  addDoor({
    id: 'door_extra_lab',
    zoneId: 'extra_lab',
    label: { ar: 'باب المختبر الإضافي', en: 'Extra Lab Door' },
    x: 14, y: FLOOR_HEIGHT, z: -2.8, width: 2.4, height: 2.5, axis: 'z',
    locked: false, openAngle: -Math.PI * 0.48,
  });
  addDoor({
    id: 'door_second_classrooms',
    zoneId: 'second_classrooms',
    label: { ar: 'باب فصول الدور الثاني', en: '2nd Floor Classrooms Door' },
    x: 14, y: FLOOR_HEIGHT, z: 9.4, width: 2.4, height: 2.5, axis: 'z',
    locked: false, startsOpen: true, openAngle: -Math.PI * 0.48,
  });
  addDoor({
    id: 'door_meeting_room',
    zoneId: 'meeting_room',
    label: { ar: 'باب غرفة الاجتماعات', en: 'Meeting Room Door' },
    x: 14, y: FLOOR_HEIGHT, z: 20.2, width: 2.4, height: 2.5, axis: 'z',
    locked: false, openAngle: -Math.PI * 0.48,
  });
  addDoor({
    id: 'door_paper_storage',
    zoneId: 'paper_storage',
    label: { ar: 'باب مستودع الأوراق', en: 'Paper Storage Door' },
    x: -14, y: FLOOR_HEIGHT, z: 23.6, width: 2.0, height: 2.5, axis: 'z',
    locked: false, openAngle: Math.PI * 0.48,
  });
  addDoor({
    id: 'door_learning_resources',
    zoneId: 'learning_resources',
    label: { ar: 'باب مصادر التعلم', en: 'Learning Resources Door' },
    x: -14, y: FLOOR_HEIGHT, z: 12.0, width: 2.0, height: 2.5, axis: 'z',
    locked: false, openAngle: Math.PI * 0.48,
  });
  addDoor({
    id: 'door_old_pc_lab',
    zoneId: 'old_computer_lab',
    label: { ar: 'باب معمل الحاسب القديم', en: 'Old PC Lab Door' },
    x: -14, y: FLOOR_HEIGHT, z: 2.0, width: 2.0, height: 2.5, axis: 'z',
    locked: false, openAngle: Math.PI * 0.48,
  });
  addDoor({
    id: 'door_activities',
    zoneId: 'activity_room',
    label: { ar: 'باب غرفة النشاط', en: 'Activities Room Door' },
    x: -14, y: FLOOR_HEIGHT, z: -8.8, width: 2.4, height: 2.5, axis: 'z',
    locked: false, openAngle: Math.PI * 0.48,
  });
  addDoor({
    id: 'door_book_storage',
    zoneId: 'book_storage',
    label: { ar: 'باب مستودع الكتب', en: 'Book Storage Door' },
    x: -9.6, y: FLOOR_HEIGHT, z: -16.0, width: 2.0, height: 2.5, axis: 'x',
    locked: false, openAngle: Math.PI * 0.48,
  });
  addDoor({
    id: 'door_old_files',
    zoneId: 'old_files_room',
    label: { ar: 'باب غرفة الملفات القديمة', en: 'Old Files Door' },
    x: 3.0, y: FLOOR_HEIGHT, z: -16.0, width: 2.6, height: 2.5, axis: 'x',
    locked: false, openAngle: Math.PI * 0.48,
  });
  // Basement Secret Door
  addDoor({
    id: 'door_unmapped_room',
    zoneId: 'unmapped_room',
    label: { ar: 'باب الغرفة غير المدرجة (00)', en: 'Unmapped Chamber (00)' },
    x: 0.0, y: -FLOOR_HEIGHT, z: 10.0, width: 2.0, height: 2.6, axis: 'x',
    locked: true, requiredPuzzleId: 'archive_final_lock', isSecretPanel: true,
  });

  // =========================================================================
  // 7. INTERACTABLE PICKUPS, DOCUMENTS, RECORDINGS, PUZZLES, SAVE POINTS & ENDINGS
  // =========================================================================
  // Classroom 2-A starting backpack & assignment slip
  addPickup('pk_backpack', 'item', 'backpack', 17.6, 0.74, 15.6, { ar: 'حقيبة خالد المدرسية', en: "Khalid's School Bag" }, { ar: 'التقط حقيبتك قبل الخروج', en: 'Pick up your bag before leaving' }, 0x3b4d3e);
  addPickup('pk_doc_hw', 'document', 'doc_homework_khalid', 19.6, 0.74, 10.2, { ar: 'ورقة التكليف المدرسي', en: 'Assignment Slip' });
  addPickup('pk_save_c1', 'save', 'classroom_1', 16.0, 0, 16.9, { ar: 'نقطة حفظ – دفتر الحضور', en: 'Save Point – Attendance Book' });

  // Ground floor documents, tapes, items & puzzles (all grounded on real desks/walls/floor!)
  addOfficeDesk(-8.2, 0, 20.5, 0);
  addPickup('pk_doc_guard', 'document', 'doc_guard_note', -8.4, 0.77, 20.5, { ar: 'ملاحظة الحارس أبو صالح', en: "Abu Saleh's Note" });
  addPickup('pk_rec_abu', 'recording', 'rec_abu_saleh_1', -7.8, 0.77, 20.5, { ar: 'شريط كاسيت – أبو صالح', en: 'Abu Saleh Cassette' });
  addPickup('pk_battery_1', 'item', 'battery', 16.5, 0, 3.0, { ar: 'بطارية قلوية إضافية', en: 'Alkaline Battery' }, undefined, 0xd49c3d);
  addPickup('pk_battery_2', 'item', 'battery', -19.0, 0, 6.4, { ar: 'بطارية قلوية إضافية', en: 'Alkaline Battery' }, undefined, 0xd49c3d);
  addPickup('pk_exam_1', 'item', 'exam_1', 18.5, 0.75, 2.2, { ar: 'ورقة اختبار قديمة (1)', en: 'Old Exam Sheet (1)' }, undefined, 0xdfd8c7);
  addPickup('pk_exam_2', 'item', 'exam_2', -19.2, 0.77, -3.0, { ar: 'ورقة اختبار قديمة (2)', en: 'Old Exam Sheet (2)' }, undefined, 0xdfd8c7);
  addPickup('pk_photo_1', 'item', 'photo_1', 19.0, 0.88, -7.0, { ar: 'صورة مدرسية قديمة (1421 هـ)', en: 'Old School Photo (1421 AH)' }, undefined, 0xb8a37e);

  // Puzzles on Ground Floor
  addPickup('pz_teachers_key', 'puzzle', 'teachers_key_cipher', -18.7, 0.77, -3.0, { ar: 'صندوق مفاتيح غرفة المعلمين', en: "Teachers' Room Key Box" });
  addPickup('pk_doc_teachers', 'document', 'doc_teachers_cipher', -19.3, 0.77, -3.0, { ar: 'دفتر تحضير المعلم القديم', en: "Old Teacher's Notebook" });
  addPickup('pk_doc_principal', 'document', 'doc_principal_letter', -19.5, 0.77, 14.0, { ar: 'خطاب سري من مكتب المدير', en: "Confidential Principal's Letter" });
  addPickup('pz_locker_storage', 'puzzle', 'locker_code', -15.6, 0.0, -22.2, { ar: 'خزانة الأدوات والفيوزات', en: 'Maintenance Fuse Locker' });
  addPickup('pz_breaker', 'puzzle', 'breaker_panel', 10.5, 1.35, 23.72, { ar: 'لوحة التحكم بالكهرباء', en: 'Electrical Breaker Panel' });
  addPickup('pz_old_pc', 'puzzle', 'old_pc_login', 20.5, 0.76, -15.0, { ar: 'جهاز الحاسب القديم', en: 'Old CRT Computer' });
  addStudentDesk(-8.1, 0, -20.0, 0);
  addPickup('pk_doc_torn', 'document', 'doc_torn_page', -8.4, 0.75, -20.0, { ar: 'قصاصة من مستند قديم', en: 'Torn Record Fragment' });
  addPickup('pz_torn_doc', 'puzzle', 'torn_document', -7.8, 0.75, -20.0, { ar: 'ترميم المستند المخفي', en: 'Reconstruct Torn Document' });
  // PA console inside the actual PA Room (keeps courtyard & Principal doorway unobstructed!)
  addOfficeDesk(-2.8, 0, 20.5, Math.PI / 2);
  addPickup('pk_rec_pa', 'recording', 'rec_principal_1', -2.8, 0.77, 20.1, { ar: 'شريط الإذاعة – نداء المدير', en: 'PA Recording' });
  addPickup('pz_schedule', 'puzzle', 'schedule_chimes', -2.8, 0.77, 20.9, { ar: 'جهاز جدول الحصص والأجراس', en: 'Period Schedule Match' });
  addOfficeDesk(-1.2, 0, 20.5, Math.PI / 2);
  addPickup('choice_truth_console', 'choice_truth', 'pa_truth', -1.2, 0.77, 20.5, { ar: 'ميكروفون الإذاعة – كشف الحقيقة', en: 'PA Microphone – Confront the Truth' }, { ar: 'نهاية الحقيقة (تتطلب الأدلة)', en: 'Truth Ending (requires evidence)' });

  // Second Floor
  addPickup('pk_doc_room12', 'document', 'doc_room12_warning', 12.2, FLOOR_HEIGHT, -4.0, { ar: 'تحذير الفصل رقم 12', en: 'Room 12 Warning' });
  addPickup('pz_door_seq', 'puzzle', 'door_sequence', 13.745, FLOOR_HEIGHT + 1.15, 6.0, { ar: 'صندوق تسلسل الأبواب', en: 'Door Sequence Box' }, undefined, undefined, -Math.PI / 2);
  addStudentDesk(4.35, FLOOR_HEIGHT, -20.0, 0);
  addPickup('pk_rec_teacher', 'recording', 'rec_teacher_confession', 4.0, FLOOR_HEIGHT + 0.75, -20.0, { ar: 'مذكرات المعلم الصوتية', en: "Teacher's Audio Diary" });
  addPickup('pz_notebook_pw', 'puzzle', 'teacher_notebook_pw', 4.7, FLOOR_HEIGHT + 0.75, -20.0, { ar: 'رمز دفتر المعلم القديم', en: "Teacher's Notebook Cipher" });
  addPickup('pk_save_f2', 'save', 'second_corridor', -11.8, FLOOR_HEIGHT, 0, { ar: 'نقطة حفظ – الدور الثاني', en: 'Save Point – 2nd Floor' });
  addPickup('pk_exam_3', 'item', 'exam_3', 19.0, FLOOR_HEIGHT + 0.75, 9.0, { ar: 'ورقة اختبار قديمة (3)', en: 'Old Exam Sheet (3)' }, undefined, 0xdfd8c7);
  addPickup('pk_photo_2', 'item', 'photo_2', 19.0, FLOOR_HEIGHT + 0.75, -16.0, { ar: 'صورة الفصل رقم 12', en: 'Room 12 Photo' }, undefined, 0xb8a37e);

  // Basement & Secret Rooms
  addStudentDesk(15.0, -FLOOR_HEIGHT, -5.0, Math.PI / 2);
  addPickup('pk_doc_blueprint', 'document', 'doc_secret_blueprint', 15.0, -FLOOR_HEIGHT + 0.75, -5.3, { ar: 'مخطط المدرسة الأصلي (مخفي)', en: 'Original Hidden Blueprint' });
  addPickup('pz_files_order', 'puzzle', 'student_files_order', 15.0, -FLOOR_HEIGHT + 0.75, -4.6, { ar: 'ترتيب ملفات الطلاب المفقودين', en: 'Order Missing Student Files' });
  addPickup('pk_missing_1', 'item', 'missing_1', -6.0, -FLOOR_HEIGHT, -8.0, { ar: 'ملف الطالب المفقود (104)', en: 'Missing File (104)' }, undefined, 0x9b3a30);
  addPickup('pk_missing_2', 'item', 'missing_2', 14.5, -FLOOR_HEIGHT, -12.0, { ar: 'ملف الطالب المفقود (218)', en: 'Missing File (218)' }, undefined, 0x9b3a30);
  addPickup('pk_missing_3', 'item', 'missing_3', 0.0, -FLOOR_HEIGHT, -15.0, { ar: 'ملف الطالب المفقود (309)', en: 'Missing File (309)' }, undefined, 0x9b3a30);
  addPickup('pk_secret_clue_1', 'item', 'secret_clue_1', -18.5, -FLOOR_HEIGHT, -16.0, { ar: 'دليل سري (1) – خريطة القبو', en: 'Secret Clue (1) – Basement Map' }, undefined, 0x6ea68f);
  addPickup('pk_secret_clue_2', 'item', 'secret_clue_2', -10.5, FLOOR_HEIGHT * 2, -14.0, { ar: 'دليل سري (2) – لوح السطح', en: 'Secret Clue (2) – Roof Plaque' }, undefined, 0x6ea68f);
  addPickup('pk_photo_3', 'item', 'photo_3', -3.0, -FLOOR_HEIGHT, -12.0, { ar: 'صورة الحارس أبو صالح', en: 'Abu Saleh Photo' }, undefined, 0xb8a37e);
  addPickup('pz_archive_final', 'puzzle', 'archive_final_lock', 2.55, -FLOOR_HEIGHT + 1.15, 9.72, { ar: 'قفل الغرفة رقم 00', en: 'Room 00 Final Lock' });
  addStudentDesk(0.0, -FLOOR_HEIGHT, 16.0, 0);
  addPickup('choice_secret_chamber', 'choice_secret', 'room_00_end', 0.0, -FLOOR_HEIGHT + 0.75, 16.0, { ar: 'دفتر خالد المكرر – النهاية السرية', en: "Khalid's Duplicate Notebook – Secret Ending" });
  addPickup('pk_save_base', 'save', 'basement_main', -6.0, -FLOOR_HEIGHT, 4.0, { ar: 'نقطة حفظ – القبو', en: 'Save Point – Basement' });

  // Main Gate escape choice marker
  addPickup('choice_escape_gate', 'choice_exit', 'main_exit', 0.0, 0.0, 26.2, { ar: 'الهروب خارج المدرسة', en: 'Escape the School' }, { ar: 'النهاية الأولى: الخروج', en: 'Ending 1: Escape' }, 0xc8a35a);

  // =========================================================================
  // 8. LIGHTING RIG (True Dark Horror Atmosphere — Flashlight Essential!)
  // =========================================================================
  const hemi = new THREE.HemisphereLight(0x2d3a4d, 0x16130e, 0.14);
  scene.add(hemi);

  const sunKey = new THREE.DirectionalLight(0x9b7148, 0.24);
  sunKey.position.set(28, 34, 22);
  sunKey.castShadow = !isSoftwareGl;
  if (!isSoftwareGl) {
    sunKey.shadow.mapSize.set(1024, 1024);
    sunKey.shadow.camera.near = 4;
    sunKey.shadow.camera.far = 95;
    sunKey.shadow.camera.left = -35;
    sunKey.shadow.camera.right = 35;
    sunKey.shadow.camera.top = 35;
    sunKey.shadow.camera.bottom = -35;
    sunKey.shadow.bias = -0.0005;
    sunKey.shadow.normalBias = 0.02;
  }
  scene.add(sunKey);

  // Strategic dimmed interior PointLights (emergency glow, never full daylight)
  const addLocalLight = (x: number, y: number, z: number, color: number, intensity: number, dist: number, floor: number) => {
    const l = new THREE.PointLight(color, intensity, dist, 2.0);
    l.position.set(x, y, z);
    scene.add(l);
    localLights.push({ light: l, baseIntensity: intensity, floor });
  };
  addLocalLight(19, 3.2, 13, 0xd4b686, 0.56, 12, 0); // Starting Classroom 2-A
  addLocalLight(11.6, 3.2, 2, 0xb87e42, 0.42, 12, 0); // East Ground Corridor
  addLocalLight(-11.6, 3.2, -2, 0x7ea39e, 0.36, 12, 0); // West Ground Corridor
  addLocalLight(12, FLOOR_HEIGHT + 3.2, -10, 0xb87e42, 0.36, 12, 1); // Second Floor Corridor
  addLocalLight(0, -FLOOR_HEIGHT + 3.1, -6, 0x5d7d72, 0.28, 12, -1); // Basement

  // =========================================================================
  // 9. THE MYSTERIOUS ENTITY (Composite Tall Silhouette — NO single primitives)
  // =========================================================================
  const entityGroup = new THREE.Group();
  entityGroup.position.set(-10, 0, -12);
  entityGroup.visible = false;
  const entityMat = trackM(new THREE.MeshStandardMaterial({ color: 0x0b0d0c, roughness: 0.92, metalness: 0.08 }));
  const entityCloak = trackM(new THREE.MeshStandardMaterial({ color: 0x161918, roughness: 0.96, metalness: 0.02 }));
  const torso = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.24, 0.36, 1.75, 10)), entityCloak);
  torso.position.y = 1.05;
  const shoulders = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.72, 0.24, 0.32)), entityCloak);
  shoulders.position.y = 1.82;
  const head = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.18, 10, 10)), entityMat);
  head.scale.set(0.92, 1.18, 0.95);
  head.position.set(0, 2.15, 0.06);
  const eyeMat = trackM(new THREE.MeshBasicMaterial({ color: 0xe3dfd1 }));
  const leftEye = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.024, 6, 6)), eyeMat);
  leftEye.position.set(-0.06, 2.18, 0.21);
  const rightEye = leftEye.clone();
  rightEye.position.set(0.06, 2.18, 0.21);
  const armGeo = trackG(new THREE.CylinderGeometry(0.055, 0.038, 1.15, 6));
  const leftArm = new THREE.Mesh(armGeo, entityMat);
  leftArm.position.set(-0.39, 1.32, 0.05);
  leftArm.rotation.z = 0.08;
  const rightArm = new THREE.Mesh(armGeo, entityMat);
  rightArm.position.set(0.39, 1.32, 0.05);
  rightArm.rotation.z = -0.08;
  entityGroup.add(torso, shoulders, head, leftEye, rightEye, leftArm, rightArm);
  worldGroup.add(entityGroup);

  // =========================================================================
  // 9b. PHYSICAL 3D HORROR EVENT PROPS (Shadow Figure, Falling Book, Sliding Chair)
  // =========================================================================
  const shadowFigure = new THREE.Group();
  shadowFigure.position.set(11.6, 0, -10.5);
  shadowFigure.visible = false;
  const shadowMat = trackM(new THREE.MeshBasicMaterial({ color: 0x050707, transparent: true, opacity: 0.78 }));
  const shBody = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.22, 0.34, 1.95, 8)), shadowMat);
  shBody.position.y = 1.05;
  const shHead = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.18, 8, 8)), shadowMat);
  shHead.position.y = 2.15;
  shadowFigure.add(shBody, shHead);
  worldGroup.add(shadowFigure);

  // Red geography book perched on Library shelf (-11.5, 0, -21), drops on 'falling_book'
  const fallingBook = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(0.26, 0.06, 0.34)),
    trackM(new THREE.MeshStandardMaterial({ color: 0x8e2a23, roughness: 0.78 })),
  );
  fallingBook.position.set(-11.0, 1.25, -20.78);
  fallingBook.rotation.set(0.18, 0.2, 0);
  worldGroup.add(fallingBook);

  // Metal school chair near Classroom 2-B that slides across terrazzo on 'chair_slide'
  const slidingChair = new THREE.Group();
  slidingChair.position.set(17.2, 0, 1.3);
  const sSeat = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.42, 0.04, 0.42)), matWood);
  sSeat.position.set(0, 0.44, 0);
  const sBack = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.42, 0.34, 0.04)), matWood);
  sBack.position.set(0, 0.72, -0.19);
  const sLegGeo = trackG(new THREE.CylinderGeometry(0.018, 0.018, 0.44, 6));
  [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(sLegGeo, matDarkMetal);
    leg.position.set(lx, 0.22, lz);
    slidingChair.add(leg);
  });
  slidingChair.add(sSeat, sBack);
  worldGroup.add(slidingChair);

  // =========================================================================
  // 10. FLOATING DUST MOTES (Atmospheric desert sunlight particles)
  // =========================================================================
  const dustCount = isSoftwareGl ? 140 : 380;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = (Math.random() - 0.5) * 44;
    dustPositions[i * 3 + 1] = Math.random() * 8.0 - 1.5;
    dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 44;
  }
  const dustGeo = trackG(new THREE.BufferGeometry());
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = trackM(new THREE.PointsMaterial({
    color: 0xe6dac0,
    size: 0.075,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  }));
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  worldGroup.add(dustPoints);

  const patrolWaypoints: Vec3[] = [
    { x: 11.6, y: 0, z: 12 },
    { x: 11.6, y: 0, z: -12 },
    { x: -11.6, y: 0, z: -12 },
    { x: -11.6, y: 0, z: 12 },
    { x: 11.6, y: FLOOR_HEIGHT, z: -12 },
    { x: -11.6, y: FLOOR_HEIGHT, z: -12 },
    { x: 0, y: -FLOOR_HEIGHT, z: -6 },
  ];

  return {
    colliders,
    ramps,
    interactables,
    doors,
    ceilingFans,
    fluorescentLights,
    localLights,
    chalkboardMeshes,
    crtScreens,
    entityGroup,
    entityArms: [leftArm, rightArm],
    shadowFigure,
    fallingBook,
    slidingChair,
    dustPoints,
    patrolWaypoints,
    flagMesh,
    dispose: () => {
      scene.remove(worldGroup);
      disposableGeoms.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
    },
  };
}
