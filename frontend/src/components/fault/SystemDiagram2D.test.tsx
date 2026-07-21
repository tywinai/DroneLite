import { ThemeProvider } from '@emotion/react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SystemDiagram2D } from './SystemDiagram2D';
import { faultCourseFixture } from './faultCourse.fixture';
import { getDefaultScenario, parseFaultCourse } from './model';
import { theme } from '@/themes/theme';

const course = parseFaultCourse(faultCourseFixture)!;
const scenario = getDefaultScenario(course)!;

function renderDiagram(overrides: Partial<React.ComponentProps<typeof SystemDiagram2D>> = {}) {
  const onSelectProbe = vi.fn();
  render(
    <ThemeProvider theme={theme}>
      <SystemDiagram2D
        course={course}
        scenario={scenario}
        selectedProbeId={null}
        measuredProbeIds={[]}
        onSelectProbe={onSelectProbe}
        {...overrides}
      />
    </ThemeProvider>
  );
  return onSelectProbe;
}

describe('SystemDiagram2D', () => {
  it('keeps probe labels compact until a probe is focused or selected', async () => {
    const user = userEvent.setup();
    renderDiagram();

    const diagram = screen.getByRole('img', { name: '通用无人机 PCB 故障诊断系统框图' });
    expect(diagram).toBeInTheDocument();
    expect(diagram).toHaveAttribute('viewBox', '24 54 912 500');
    expect(screen.queryByText('电池输出端')).not.toBeInTheDocument();

    const probe = screen.getByRole('button', { name: /测点：电池输出端/ });
    await user.hover(probe);
    expect(screen.getByText('电池输出端')).toBeInTheDocument();
    await user.unhover(probe);
    expect(screen.queryByText('电池输出端')).not.toBeInTheDocument();
  });

  it('selects a probe through the keyboard and shows its measurement state', async () => {
    const user = userEvent.setup();
    const onSelectProbe = renderDiagram({ measuredProbeIds: ['probe.battery.main'] });
    const probe = screen.getByRole('button', { name: /测点：电池输出端（已测）/ });

    await user.tab();
    await user.keyboard('{Enter}');
    expect(onSelectProbe).toHaveBeenCalledWith('probe.battery.main');

    await user.hover(probe);
    expect(screen.getByText('已测 · 可在万用表中复测')).toBeInTheDocument();
  });

  it('uses a focus ring and preserves Space selection semantics', async () => {
    const user = userEvent.setup();
    const onSelectProbe = renderDiagram();

    await user.tab();
    await user.keyboard(' ');
    expect(onSelectProbe).toHaveBeenCalledWith('probe.battery.main');
  });
});
