import * as THREE from 'three';
import { COOLER, INNER_BACK_Z, INNER_TOP, ROOF_GROMMET, SENSOR_POSITIONS } from '../dimensions';

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const boxBaseY = SENSOR_POSITIONS.controlBox[1];
const boxZ = SENSOR_POSITIONS.controlBox[2];
const glandZ = boxZ - 0.052;
const grommet = v(ROOF_GROMMET[0], ROOF_GROMMET[1] + 0.004, ROOF_GROMMET[2]);

export const SENSOR_CABLES = {
  // DS18B20 #1 (Core) -> rear wall -> roof grommet -> ControlBox left gland
  coreCable: new THREE.CatmullRomCurve3(
    [
      v(SENSOR_POSITIONS.coreProbe[0], SENSOR_POSITIONS.coreProbe[1] + 0.045, SENSOR_POSITIONS.coreProbe[2]),
      v(SENSOR_POSITIONS.coreProbe[0], COOLER.shelves[2] - 0.01, INNER_BACK_Z + 0.04),
      v(0.06, INNER_TOP - 0.03, INNER_BACK_Z + 0.03),
      v(0.22, INNER_TOP - 0.02, INNER_BACK_Z + 0.05),
      grommet,
      v(SENSOR_POSITIONS.controlBox[0] - 0.035, boxBaseY + 0.022, glandZ)
    ],
    false,
    'catmullrom',
    0.22
  ),

  // DS18B20 #2 (Door/Gasket) -> up center mullion -> ceiling -> roof grommet -> ControlBox center gland
  doorCable: new THREE.CatmullRomCurve3(
    [
      v(SENSOR_POSITIONS.doorProbe[0], SENSOR_POSITIONS.doorProbe[1] + 0.042, SENSOR_POSITIONS.doorProbe[2]),
      v(SENSOR_POSITIONS.doorProbe[0], INNER_TOP - 0.03, SENSOR_POSITIONS.doorProbe[2]),
      v(0.08, INNER_TOP - 0.02, 0.06),
      v(0.20, INNER_TOP - 0.02, -0.10),
      grommet,
      v(SENSOR_POSITIONS.controlBox[0], boxBaseY + 0.022, glandZ)
    ],
    false,
    'catmullrom',
    0.22
  ),

  // MC-38 Left -> across top rim -> over roof -> ControlBox right gland
  reedLeftCable: new THREE.CatmullRomCurve3(
    [
      v(SENSOR_POSITIONS.reedLeft[0] + 0.014, SENSOR_POSITIONS.reedLeft[1], SENSOR_POSITIONS.reedLeft[2] - 0.008),
      v(-0.04, COOLER.bodyTop + 0.008, SENSOR_POSITIONS.reedLeft[2] - 0.04),
      v(0.08, COOLER.canopyTop + 0.008, 0.14),
      v(0.22, COOLER.canopyTop + 0.008, -0.05),
      v(SENSOR_POSITIONS.controlBox[0] + 0.035, boxBaseY + 0.022, glandZ)
    ],
    false,
    'catmullrom',
    0.22
  ),

  // MC-38 Right -> along top right rim -> roof -> ControlBox right gland
  reedRightCable: new THREE.CatmullRomCurve3(
    [
      v(SENSOR_POSITIONS.reedRight[0] + 0.014, SENSOR_POSITIONS.reedRight[1], SENSOR_POSITIONS.reedRight[2] - 0.008),
      v(0.26, COOLER.bodyTop + 0.008, SENSOR_POSITIONS.reedRight[2] - 0.04),
      v(0.35, COOLER.canopyTop + 0.008, 0.10),
      v(0.34, COOLER.canopyTop + 0.008, -0.05),
      v(SENSOR_POSITIONS.controlBox[0] + 0.035, boxBaseY + 0.022, glandZ)
    ],
    false,
    'catmullrom',
    0.22
  )
} as const;
