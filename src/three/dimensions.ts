export const COOLER = {
  width: 1.10,
  depth: 0.62,
  feetHeight: 0.025,
  plinthHeight: 0.14,
  bodyBottom: 0.14,
  bodyTop: 1.80,
  canopyHeight: 0.22,
  canopyTop: 2.02,
  wall: 0.05,
  mullionWidth: 0.055,
  door: {
    width: 0.518,
    height: 1.58,
    centerY: 0.97,
    thickness: 0.044,
    frameWidth: 0.045,
    glassGap: 0.018,
    openAngle: Math.PI * 0.6
  },
  shelves: [0.42, 0.76, 1.10, 1.44] as readonly number[],
  canopyDisplay: {
    x: 0.34,
    y: 1.91,
    z: 0.319,
    w: 0.33,
    h: 0.17
  }
} as const;

export const PARTS = {
  ds18b20Probe: { radius: 0.0035, length: 0.052, cableRadius: 0.0026 },
  mc38: { w: 0.028, h: 0.014, d: 0.010, gap: 0.008 },
  esp32: { w: 0.052, d: 0.028, h: 0.0016 },
  controlBox: { w: 0.15, h: 0.065, d: 0.10 },
  led5mm: 0.003,
  buzzer12mm: { r: 0.006, h: 0.0095 }
} as const;

// Derived cooler interior dimensions
export const INNER_WIDTH = COOLER.width - COOLER.wall * 2; // 1.00
export const INNER_BOTTOM = COOLER.bodyBottom + COOLER.wall; // 0.19
export const INNER_TOP = COOLER.bodyTop - COOLER.wall; // 1.75
export const INNER_BACK_Z = -COOLER.depth / 2 + COOLER.wall; // -0.26
export const FRONT_Z = COOLER.depth / 2; // +0.31

// Door pivots (hinged at left/right outer edges)
export const LEFT_DOOR_PIVOT = [-COOLER.width / 2 + 0.015, COOLER.door.centerY, FRONT_Z] as const;
export const RIGHT_DOOR_PIVOT = [COOLER.width / 2 - 0.015, COOLER.door.centerY, FRONT_Z] as const;

// Exact anchor positions for the 5 interactive hardware modules
export const SENSOR_POSITIONS = {
  // DS18B20 #1 hanging under shelf 3 in central viewing window
  coreProbe: [-0.02, 1.00, -0.10] as readonly [number, number, number],
  // DS18B20 #2 taped on right edge of center mullion near gasket
  doorProbe: [0.028, 1.16, 0.288] as readonly [number, number, number],
  // MC-38 #1 fixed on top header above left door (8mm above door magnet)
  reedLeft: [-0.14, 1.789, FRONT_Z + 0.015] as readonly [number, number, number],
  // MC-38 #2 fixed on top header above right door (8mm above door magnet)
  reedRight: [0.14, 1.789, FRONT_Z + 0.015] as readonly [number, number, number],
  // Control box resting on cooler top roof (y = canopyTop)
  controlBox: [0.26, COOLER.canopyTop, 0.02] as readonly [number, number, number]
} as const;

// Roof grommet & power outlet coordinates
export const ROOF_GROMMET: readonly [number, number, number] = [0.26, COOLER.canopyTop, -0.14];
export const WALL_OUTLET: readonly [number, number, number] = [0.72, 0.35, -0.36];
