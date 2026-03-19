/**
 * droneStore 单元测试
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { create } from 'zustand';
import { DroneComponent } from '../types/drone';

// 模拟store类型
interface DroneStore {
  components: DroneComponent[];
  selectedComponent: DroneComponent | null;
  connections: Array<{
    id: string;
    from: string;
    to: string;
  }>;
  addComponent: (component: DroneComponent) => void;
  removeComponent: (id: string) => void;
  selectComponent: (component: DroneComponent | null) => void;
}

// 创建测试store
const useTestStore = create<DroneStore>((set) => ({
  components: [],
  selectedComponent: null,
  connections: [],
  addComponent: (component) =>
    set((state) => ({
      components: [...state.components, component],
    })),
  removeComponent: (id) =>
    set((state) => ({
      components: state.components.filter((c) => c.id !== id),
    })),
  selectComponent: (component) =>
    set({ selectedComponent: component }),
}));

describe('droneStore', () => {
  beforeEach(() => {
    // 重置store
    useTestStore.setState({
      components: [],
      selectedComponent: null,
      connections: [],
    });
  });

  it('应该能够添加组件', () => {
    const mockComponent: DroneComponent = {
      id: 'test-1',
      name: '测试电机',
      category: 'motor',
      type: 'motor',
      parameters: {
        voltage: '12V',
        current: '10A',
        kv: 1000,
      },
      ports: [],
    };

    useTestStore.getState().addComponent(mockComponent);

    const { components } = useTestStore.getState();
    expect(components).toHaveLength(1);
    expect(components[0].name).toBe('测试电机');
  });

  it('应该能够删除组件', () => {
    const mockComponent: DroneComponent = {
      id: 'test-1',
      name: '测试电机',
      category: 'motor',
      type: 'motor',
      parameters: {},
      ports: [],
    };

    useTestStore.getState().addComponent(mockComponent);
    expect(useTestStore.getState().components).toHaveLength(1);

    useTestStore.getState().removeComponent('test-1');
    expect(useTestStore.getState().components).toHaveLength(0);
  });

  it('应该能够选择组件', () => {
    const mockComponent: DroneComponent = {
      id: 'test-1',
      name: '测试电机',
      category: 'motor',
      type: 'motor',
      parameters: {},
      ports: [],
    };

    useTestStore.getState().selectComponent(mockComponent);

    expect(useTestStore.getState().selectedComponent).toEqual(mockComponent);
  });

  it('应该能够多个组件', () => {
    const component1: DroneComponent = {
      id: 'test-1',
      name: '电机1',
      category: 'motor',
      type: 'motor',
      parameters: {},
      ports: [],
    };

    const component2: DroneComponent = {
      id: 'test-2',
      name: '电机2',
      category: 'motor',
      type: 'motor',
      parameters: {},
      ports: [],
    };

    useTestStore.getState().addComponent(component1);
    useTestStore.getState().addComponent(component2);

    const { components } = useTestStore.getState();
    expect(components).toHaveLength(2);
  });

  it('应该正确初始化空状态', () => {
    const state = useTestStore.getState();
    expect(state.components).toHaveLength(0);
    expect(state.selectedComponent).toBeNull();
    expect(state.connections).toHaveLength(0);
  });
});
