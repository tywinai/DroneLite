import React, { useRef, useState, useEffect } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, useGLTF, Environment, ContactShadows } from '@react-three/drei';
import * as THREE from 'three';

/**
 * 机架组件 (简化版3D模型)
 */
function Frame() {
  return (
    <group position={[0, 0, 0]}>
      {/* 中心体 */}
      <mesh position={[0, 0, 0]} castShadow>
        <boxGeometry args={[0.1, 0.02, 0.1]} />
        <meshStandardMaterial color="#2d3748" />
      </mesh>
      {/* 机臂 */}
      {[
        { pos: [0.2, 0, 0.2] },
        { pos: [-0.2, 0, 0.2] },
        { pos: [0.2, 0, -0.2] },
        { pos: [-0.2, 0, -0.2] },
      ].map((arm, i) => (
        <group key={i}>
          {/* 机臂管 */}
          <mesh position={[arm.pos[0] / 2, 0, arm.pos[2] / 2]} castShadow>
            <cylinderGeometry args={[0.015, 0.015, 0.28, 16]} rotation={[0, Math.PI / 4, 0]} />
            <meshStandardMaterial color="#4a5568" metalness={0.8} roughness={0.2} />
          </mesh>
          {/* 电机座 */}
          <mesh position={[arm.pos[0], 0.02, arm.pos[2]]} castShadow>
            <cylinderGeometry args={[0.03, 0.03, 0.015, 16]} />
            <meshStandardMaterial color="#2d3748" metalness={0.6} roughness={0.3} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * 电机组件
 */
function Motor({ position, rotation = [0, 0, 0], installed = true }: any) {
  const groupRef = useRef<THREE.Group>(null);
  const [isDragging, setIsDragging] = useState(false);

  return (
    <group
      ref={groupRef}
      position={position}
      rotation={rotation as [number, number, number]}
    >
      <group onClick={() => setIsDragging(!isDragging)}>
        {/* 电机主体 */}
        <mesh castShadow>
          <cylinderGeometry args={[0.03, 0.03, 0.04, 16]} />
          <meshStandardMaterial
            color="#e53e3e"
            metalness={0.7}
            roughness={0.3}
          />
        </mesh>
        {/* 电机轴 */}
        <mesh position={[0, 0.02, 0]} castShadow>
          <cylinderGeometry args={[0.006, 0.006, 0.01, 16]} />
          <meshStandardMaterial
            color="#718096"
            metalness={0.9}
            roughness={0.1}
          />
        </mesh>
        {/* 安装板 */}
        <mesh position={[0, -0.018, 0]} castShadow>
          <cylinderGeometry args={[0.035, 0.035, 0.008, 6]} />
          <meshStandardMaterial color="#2d3748" />
        </mesh>
      </group>
      {isDragging && (
        <mesh position={[0, 0.08, 0]}>
          <boxGeometry args={[0.08, 0.04, 0.02]} />
          <meshStandardMaterial color="#10b981" transparent opacity={0.5} />
        </mesh>
      )}
    </group>
  );
}

/**
 * 螺旋桨组件
 */
function Propeller({ position, direction = 'cw' }: any) {
  const propRef = useRef<THREE.Group>(null);
  const [speed, setSpeed] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setSpeed(s => (s + 0.02) % (2 * Math.PI));
    }, 16);
    return () => clearInterval(interval);
  }, []);

  return (
    <group ref={propRef} position={position} rotation={[0, speed, 0]}>
      {/* 桨叶1 */}
      <mesh position={[0.05, 0, 0]} castShadow>
        <boxGeometry args={[0.08, 0.003, 0.015]} />
        <meshStandardMaterial
          color="#ecc94b"
          metalness={0.3}
          roughness={0.7}
        />
      </mesh>
      {/* 桨叶2 */}
      <mesh position={[-0.05, 0, 0]} castShadow>
        <boxGeometry args={[0.08, 0.003, 0.015]} />
        <meshStandardMaterial
          color="#ecc94b"
          metalness={0.3}
          roughness={0.7}
        />
      </mesh>
      {/* 桨毂 */}
      <mesh castShadow>
        <cylinderGeometry args={[0.012, 0.012, 0.02, 16]} />
        <meshStandardMaterial color="#1a202c" />
      </mesh>
    </group>
  );
}

/**
 * 飞控组件
 */
function FlightController({ position }: any) {
  return (
    <group position={position}>
      {/* 主板 */}
      <mesh castShadow>
        <boxGeometry args={[0.08, 0.008, 0.08]} />
        <meshStandardMaterial color="#2d3748" />
      </mesh>
      {/* 芯片 */}
      <mesh position={[0, 0.01, 0]} castShadow>
        <boxGeometry args={[0.02, 0.005, 0.02]} />
        <meshStandardMaterial color="#1a202c" metalness={0.8} />
      </mesh>
      {/* 连接器 */}
      {[[-0.03, 0, 0], [0.03, 0, 0], [0, 0, -0.03], [0, 0, 0.03]].map((pos, i) => (
        <mesh key={i} position={pos as [number, number, number]} castShadow>
          <boxGeometry args={[0.015, 0.01, 0.008]} />
          <meshStandardMaterial color="#1a202c" />
        </mesh>
      ))}
    </group>
  );
}

/**
 * 电池组件
 */
function Battery({ position }: any) {
  return (
    <group position={position}>
      {/* 电池主体 */}
      <mesh castShadow>
        <geometry>
          <boxGeometry args={[0.12, 0.04, 0.06]} />
        </geometry>
        <meshStandardMaterial
          color="#805ad5"
          metalness={0.2}
          roughness={0.8}
        />
      </mesh>
      {/* 标签 */}
      <mesh position={[0, 0.021, 0]}>
        <boxGeometry args={[0.06, 0.001, 0.04]} />
        <meshStandardMaterial color="#f7fafc" />
      </mesh>
    </group>
  );
}

/**
 * 相机组件
 */
function Camera({ position }: any) {
  return (
    <group position={position}>
      {/* 云台基座 */}
      <mesh position={[0, -0.02, 0]} castShadow>
        <sphereGeometry args={[0.02, 16, 16]} />
        <meshStandardMaterial color="#2d3748" metalness={0.6} />
      </mesh>
      {/* 相机身 */}
      <mesh position={[0, 0, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.03, 0.03, 0.05, 16]} />
        <meshStandardMaterial color="#1a202c" metalness={0.7} roughness={0.3} />
      </mesh>
      {/* 镜头 */}
      <mesh position={[0, 0.02, 0]} castShadow>
        <cylinderGeometry args={[0.015, 0.012, 0.01, 16]} />
        <meshStandardMaterial color="#4a5568" />
      </mesh>
    </group>
  );
}

/**
 * 3D组装场景
 */
interface DroneAssemblyProps {
  step: number;
  onStepComplete?: () => void;
}

const DroneAssembly: React.FC<DroneAssemblyProps> = ({ step, onStepComplete }) => {
  return (
    <Canvas
      shadows
      camera={{ position: [0.5, 0.4, 0.5], fov: 45 }}
      style={{ width: '100%', height: '100%' }}
    >
      <color attach="background" args={['#1a202c']} />
      <ambientLight intensity={0.4} />
      <directionalLight position={[10, 10, 5]} intensity={1} castShadow>
        <orthographicCamera attach="shadow-camera" args={[-5, 5, 5, -5, 0.1, 20]} />
      </directionalLight>
      <pointLight position={[-5, 5, -5]} intensity={0.5} />

      <OrbitControls
        enablePan={true}
        enableZoom={true}
        enableRotate={true}
        minPolarAngle={Math.PI / 6}
        maxPolarAngle={Math.PI / 2}
      />

      <Environment preset="city" />
      <ContactShadows position={[0, -0.05, 0]} opacity={0.5} blur={2} />

      {/* 按步骤显示组件 */}
      <group position={[0, 0, 0]}>
        {step >= 1 && <Frame />}

        {step >= 2 && (
          <>
            <Motor position={[0.2, 0.04, 0.2]} />
            <Motor position={[-0.2, 0.04, 0.2]} />
            <Motor position={[0.2, 0.04, -0.2]} />
            <Motor position={[-0.2, 0.04, -0.2]} />
          </>
        )}

        {step >= 3 && (
          <>
            <Propeller position={[0.2, 0.09, 0.2]} direction="cw" />
            <Propeller position={[-0.2, 0.09, 0.2]} direction="ccw" />
            <Propeller position={[0.2, 0.09, -0.2]} direction="ccw" />
            <Propeller position={[-0.2, 0.09, -0.2]} direction="cw" />
          </>
        )}

        {step >= 4 && <FlightController position={[0, 0.01, 0]} />}

        {step >= 5 && <Battery position={[0, -0.02, 0]} />}

        {step >= 6 && <Camera position={[0, -0.04, 0.08]} />}
      </group>
    </Canvas>
  );
};

export default DroneAssembly;
