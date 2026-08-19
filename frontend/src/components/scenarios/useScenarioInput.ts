import { useEffect, useMemo, useState } from 'react';
import type { ScenarioInput } from './model';

interface VirtualInput {
  forward: number;
  strafe: number;
  yaw: number;
}

const neutralVirtualInput: VirtualInput = { forward: 0, strafe: 0, yaw: 0 };

export function useScenarioInput({
  enabled,
  onSprayToggle,
  onPauseToggle,
}: {
  enabled: boolean;
  onSprayToggle?: () => void;
  onPauseToggle?: () => void;
}) {
  const [pressed, setPressed] = useState<Set<string>>(() => new Set());
  const [virtualInput, setVirtualInput] = useState<VirtualInput>(neutralVirtualInput);

  useEffect(() => {
    const clear = () => setPressed(new Set());
    const onKeyDown = (event: KeyboardEvent) => {
      const code = event.code;
      const controlled = [
        'KeyW',
        'KeyA',
        'KeyS',
        'KeyD',
        'KeyQ',
        'KeyE',
        'ArrowLeft',
        'ArrowRight',
        'Space',
        'Escape',
      ].includes(code);
      if (!controlled) return;
      if (code === 'Space' && !event.repeat && onSprayToggle) onSprayToggle();
      if (code === 'Escape' && !event.repeat && onPauseToggle) onPauseToggle();
      if (!enabled || code === 'Space' || code === 'Escape') return;
      event.preventDefault();
      setPressed((current) => new Set(current).add(code));
    };
    const onKeyUp = (event: KeyboardEvent) => {
      setPressed((current) => {
        const next = new Set(current);
        next.delete(event.code);
        return next;
      });
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clear);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clear);
    };
  }, [enabled, onPauseToggle, onSprayToggle]);

  useEffect(() => {
    if (!enabled) {
      setPressed(new Set());
      setVirtualInput(neutralVirtualInput);
    }
  }, [enabled]);

  const input = useMemo<ScenarioInput>(() => {
    const keyboard = {
      forward: Number(pressed.has('KeyW')) - Number(pressed.has('KeyS')),
      strafe: Number(pressed.has('KeyD')) - Number(pressed.has('KeyA')),
      yaw:
        Number(pressed.has('KeyE') || pressed.has('ArrowRight')) -
        Number(pressed.has('KeyQ') || pressed.has('ArrowLeft')),
    };
    return {
      forward: Math.max(-1, Math.min(1, keyboard.forward + virtualInput.forward)),
      strafe: Math.max(-1, Math.min(1, keyboard.strafe + virtualInput.strafe)),
      yaw: Math.max(-1, Math.min(1, keyboard.yaw + virtualInput.yaw)),
    };
  }, [pressed, virtualInput]);

  return { input, virtualInput, setVirtualInput };
}
