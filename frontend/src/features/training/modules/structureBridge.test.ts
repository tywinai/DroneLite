import { describe, expect, it } from 'vitest';
import {
  fromStructureCheckpoint,
  toStructureCheckpoint,
} from './structureBridge';

describe('structureBridge', () => {
  it('projects page state into the server checkpoint shape', () => {
    const checkpoint = toStructureCheckpoint({
      completedStageIds: new Set(['intro', 'orientation']),
      assessmentAnswers: { 'q-front': 'front-arrow' },
    });
    expect(checkpoint).toEqual({
      completedStageIds: ['intro', 'orientation'],
      answers: { 'q-front': 'front-arrow' },
    });
  });

  it('restores page state from a server checkpoint', () => {
    const restored = fromStructureCheckpoint({
      completedStageIds: ['intro'],
      answers: { 'q-map': 'rear-left' },
    });
    expect(restored.completedStageIds).toEqual(['intro']);
    expect(restored.assessmentAnswers).toEqual({ 'q-map': 'rear-left' });
  });

  it('tolerates an empty or malformed checkpoint', () => {
    expect(fromStructureCheckpoint(null)).toEqual({
      completedStageIds: [],
      assessmentAnswers: {},
    });
    expect(fromStructureCheckpoint({ completedStageIds: 'bad', answers: 7 })).toEqual({
      completedStageIds: [],
      assessmentAnswers: {},
    });
  });

  it('round-trips without losing data', () => {
    const state = {
      completedStageIds: new Set(['a', 'b', 'c']),
      assessmentAnswers: { q1: 'o1', q2: 'o2' },
    };
    const restored = fromStructureCheckpoint(toStructureCheckpoint(state));
    expect(new Set(restored.completedStageIds)).toEqual(state.completedStageIds);
    expect(restored.assessmentAnswers).toEqual(state.assessmentAnswers);
  });
});
