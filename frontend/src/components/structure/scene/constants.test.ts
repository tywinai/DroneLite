import { describe, expect, it } from 'vitest';
import { frameArmColor, materialColors, motorStations, primitiveLabels } from './constants';

describe('Quad X teaching model configuration', () => {
  it('keeps the PX4 Quad X station and rotation mapping', () => {
    expect(motorStations).toEqual([
      { id: 'M1', position: [1.55, 0, -1.55], rotation: 'CCW', location: '前右' },
      { id: 'M2', position: [-1.55, 0, 1.55], rotation: 'CCW', location: '后左' },
      { id: 'M3', position: [-1.55, 0, -1.55], rotation: 'CW', location: '前左' },
      { id: 'M4', position: [1.55, 0, 1.55], rotation: 'CW', location: '后右' },
    ]);
  });

  it('provides a distinct teaching label for every controlled primitive', () => {
    expect(Object.keys(primitiveLabels)).toHaveLength(14);
    expect(new Set(Object.values(primitiveLabels)).size).toBe(14);
  });

  it('uses red front arms and white rear arms as a stable direction cue', () => {
    expect(motorStations.map((station) => [station.id, frameArmColor(station)])).toEqual([
      ['M1', materialColors.frameRed],
      ['M2', materialColors.frameWhite],
      ['M3', materialColors.frameRed],
      ['M4', materialColors.frameWhite],
    ]);
  });
});
