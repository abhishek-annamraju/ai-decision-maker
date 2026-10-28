import type { Mission } from '../../engine/types';
import { commission } from './commission';
import { rfp } from './rfp';
import { sales } from './sales';

export const MISSIONS: Mission[] = [rfp, sales, commission];

export const missionById = (id: string) => MISSIONS.find((m) => m.id === id);
