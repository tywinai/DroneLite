import { FootballScene3D } from './FootballScene3D';
import type { FootballState } from './model';

/**
 * Compatibility entry point retained for the existing football page and tests.
 * Crop protection now owns a dedicated renderer under crop/CropScene3D.
 */
export function ScenarioScene3D({
  footballState,
}: {
  kind: 'football';
  footballState?: FootballState;
}) {
  if (!footballState) return null;
  return <FootballScene3D state={footballState} />;
}
