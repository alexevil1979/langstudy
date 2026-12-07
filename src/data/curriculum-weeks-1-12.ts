import { CurriculumWeekInput } from './types';
import { WEEKS_1_TO_6 } from './curriculum-weeks-1-6';
import { WEEKS_7_TO_12 } from './curriculum-weeks-7-12';

export const DETAILED_WEEKS_1_TO_12: CurriculumWeekInput[] = [
  ...WEEKS_1_TO_6,
  ...WEEKS_7_TO_12,
];
