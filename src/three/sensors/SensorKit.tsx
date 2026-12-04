import React from 'react';
import { CoreProbe } from './CoreProbe';
import { DoorProbe } from './DoorProbe';
import { ReedSwitchBody } from './ReedSwitch';
import { ControlBox } from './ControlBox';
import { Cables } from './Cables';
import { SignalPulse } from './SignalPulse';
import { SensorTooltip } from './SensorTooltip';

export const SensorKit: React.FC = () => {
  return (
    <group>
      <CoreProbe />
      <DoorProbe />
      <ReedSwitchBody side="left" />
      <ReedSwitchBody side="right" />
      <ControlBox />
      <Cables />
      <SignalPulse />
      <SensorTooltip />
    </group>
  );
};
