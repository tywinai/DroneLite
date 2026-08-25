import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createCropState } from './machine';
import { createDoseGrid } from './field';
import { createRoute } from './route';
import { defaultCropParams } from './params';
import { CropMinimap } from './CropMinimap';

const context = {
  clearRect: vi.fn(),
  fillRect: vi.fn(),
  strokeRect: vi.fn(),
  beginPath: vi.fn(),
  moveTo: vi.fn(),
  lineTo: vi.fn(),
  stroke: vi.fn(),
  arc: vi.fn(),
  fill: vi.fn(),
  fillText: vi.fn(),
  save: vi.fn(),
  restore: vi.fn(),
  translate: vi.fn(),
  rotate: vi.fn(),
  closePath: vi.fn(),
  fillStyle: '',
  strokeStyle: '',
  lineWidth: 1,
  font: '',
};

describe('CropMinimap', () => {
  it('在不依赖 WebGL 的情况下绘制态势图并保留文本状态', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      context as unknown as CanvasRenderingContext2D
    );
    const state = createCropState(defaultCropParams);
    render(
      <CropMinimap
        state={state}
        doseGrid={createDoseGrid()}
        route={createRoute(defaultCropParams)}
        statusText="植保三维场景暂不可用"
      />
    );

    expect(screen.getByTestId('crop-minimap')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /植保作业二维态势图/ })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('植保三维场景暂不可用');
    expect(context.fillRect).toHaveBeenCalled();
  });
});
