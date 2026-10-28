import type { Mission } from '@/lib/types';
import { commission } from '@/lib/missions/commission';
import { rfp } from '@/lib/missions/rfp';
import { sales } from '@/lib/missions/sales';

export const MISSIONS: Mission[] = [rfp, sales, commission];

export const missionById = (id: string) => MISSIONS.find((m) => m.id === id);
