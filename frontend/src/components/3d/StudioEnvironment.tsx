import { Environment, Lightformer } from '@react-three/drei';

export type StudioEnvironmentPreset = 'studio' | 'workbench' | 'outdoor' | 'diagnostic';

/**
 * Offline procedural IBL environment using Lightformer panels.
 * Generates a real PMREM environment map locally in WebGL with zero external network requests.
 */
export function StudioEnvironment({ preset = 'studio' }: { preset?: StudioEnvironmentPreset }) {
  if (preset === 'outdoor') {
    return (
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#fff6e3"
          scale={[18, 18, 1]}
          position={[8, 12, 6]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="ring"
          intensity={1.35}
          color="#a6d8f5"
          scale={22}
          position={[0, 14, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={0.95}
          color="#cbe5f2"
          scale={[24, 6, 1]}
          position={[-12, 4, -8]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={0.55}
          color="#5b724f"
          scale={[30, 30, 1]}
          position={[0, -6, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
      </Environment>
    );
  }

  if (preset === 'diagnostic') {
    return (
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={2.1}
          color="#ffffff"
          scale={[14, 8, 1]}
          position={[0, 9, 2]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.35}
          color="#d5eefb"
          scale={[10, 5, 1]}
          position={[-8, 4, 4]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.1}
          color="#ffe8c4"
          scale={[10, 5, 1]}
          position={[8, 4, -4]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={0.65}
          color="#b8c9d1"
          scale={[18, 18, 1]}
          position={[0, -5, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
      </Environment>
    );
  }

  if (preset === 'workbench') {
    return (
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={2.6}
          color="#f4fbfb"
          scale={[14, 5, 1]}
          position={[0, 8, 1]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.6}
          color="#8dd0d8"
          scale={[8, 4, 1]}
          position={[-9, 4, -5]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.45}
          color="#ffdca3"
          scale={[8, 4, 1]}
          position={[9, 4, 5]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={0.4}
          color="#1e3c42"
          scale={[18, 18, 1]}
          position={[0, -4, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
      </Environment>
    );
  }

  // Default engineering dark-studio lighting rig
  return (
    <Environment resolution={256} frames={1}>
      <Lightformer
        form="rect"
        intensity={2.5}
        color="#eef8ff"
        scale={[12, 6, 1]}
        position={[3, 8, 3]}
        target={[0, 0, 0]}
      />
      <Lightformer
        form="rect"
        intensity={1.7}
        color="#79c8eb"
        scale={[10, 4, 1]}
        position={[-8, 4, -4]}
        target={[0, 0, 0]}
      />
      <Lightformer
        form="ring"
        intensity={1.35}
        color="#ffe2a8"
        scale={6}
        position={[6, 3, -6]}
        target={[0, 0, 0]}
      />
      <Lightformer
        form="rect"
        intensity={0.45}
        color="#1a3444"
        scale={[16, 16, 1]}
        position={[0, -5, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      />
    </Environment>
  );
}
