import React, { useEffect } from 'react';
import { useSceneStore } from '../sceneStore';
import { applyXrayMode } from './materials';
import { CoolerCabinet } from './CoolerCabinet';
import { CoolerDoor } from './CoolerDoor';
import { Shelves } from './Shelves';
import { Products } from './Products';
import { Canopy } from './Canopy';
import { EvaporatorFan } from './EvaporatorFan';
import { Airflow } from './Airflow';
import { DoorSealOutline, SealLeakParticles } from './SealLeakFx';
import { InteriorLights } from './InteriorLights';
import { ReedSwitchMagnet } from '../sensors/ReedSwitch';

export const Cooler: React.FC = () => {
  const xray = useSceneStore((s) => s.xray);

  useEffect(() => {
    applyXrayMode(xray);
    return () => applyXrayMode(false);
  }, [xray]);

  return (
    <group>
      <CoolerCabinet />
      <Canopy />
      <InteriorLights />
      <EvaporatorFan />
      <Airflow />
      <Shelves />
      <Products />
      <CoolerDoor
        side="left"
        magnetSlot={<ReedSwitchMagnet side="left" />}
        sealOutlineSlot={<DoorSealOutline side="left" />}
      />
      <CoolerDoor
        side="right"
        magnetSlot={<ReedSwitchMagnet side="right" />}
        sealOutlineSlot={<DoorSealOutline side="right" />}
      />
      <SealLeakParticles />
    </group>
  );
};
