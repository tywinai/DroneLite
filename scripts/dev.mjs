#!/usr/bin/env node

import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  closeSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const backendDir = path.join(root, 'backend');
const frontendDir = path.join(root, 'frontend');
const stateDir = path.join(root, '.run');
const isWindows = process.platform === 'win32';
const npmCommand = isWindows ? 'npm.cmd' : 'npm';
const dockerCommand = isWindows ? 'docker.exe' : 'docker';

const services = {
  backend: {
    cwd: backendDir,
    readyUrl: 'http://localhost:3001/ready',
  },
  frontend: {
    cwd: frontendDir,
    readyUrl: 'http://localhost:5173',
  },
};

mkdirSync(stateDir, { recursive: true });

function log(message = '') {
  process.stdout.write(`${message}\n`);
}

function statePath(name) {
  return path.join(stateDir, `${name}.json`);
}

function readState(name) {
  try {
    return JSON.parse(readFileSync(statePath(name), 'utf8'));
  } catch {
    return null;
  }
}

function writeState(name, pid) {
  writeFileSync(
    statePath(name),
    `${JSON.stringify({ name, pid, root, startedAt: new Date().toISOString() }, null, 2)}\n`
  );
}

function removeState(name) {
  rmSync(statePath(name), { force: true });
}

function isProcessAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) {
    return false;
  }
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: options.cwd ?? root,
      env: process.env,
      stdio: options.quiet ? 'ignore' : 'inherit',
      shell: false,
    });

    child.once('error', reject);
    child.once('exit', (code, signal) => {
      if (code === 0) {
        resolve();
        return;
      }
      reject(new Error(`${command} ${args.join(' ')} 执行失败（code=${code}, signal=${signal ?? 'none'}）`));
    });
  });
}

async function sleep(ms) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function requestOk(url, timeoutMs = 1500) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    return response.ok;
  } catch {
    return false;
  }
}

async function requestReachable(url, timeoutMs = 1500) {
  try {
    await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    return true;
  } catch {
    return false;
  }
}

async function waitForUrl(name, url, timeoutMs = 90000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const state = readState(name);
    if (!state || !isProcessAlive(state.pid)) {
      throw new Error(`${name} 进程已退出，请查看 ${path.join(stateDir, `${name}.err.log`)}`);
    }
    if (await requestOk(url, 2500)) {
      log(`[${name}] 就绪：${url}`);
      return;
    }
    await sleep(700);
  }
  throw new Error(`${name} 启动超时：${url}`);
}

function lockHash(directory) {
  const lockfile = path.join(directory, 'package-lock.json');
  return createHash('sha256').update(readFileSync(lockfile)).digest('hex');
}

async function ensureDependencies(directory, name, forceInstall) {
  const nodeModules = path.join(directory, 'node_modules');
  const marker = path.join(stateDir, `${name}.package-lock.sha256`);
  const currentHash = lockHash(directory);
  const previousHash = existsSync(marker) ? readFileSync(marker, 'utf8').trim() : '';

  if (forceInstall || !existsSync(nodeModules) || previousHash !== currentHash) {
    log(`[${name}] 安装或同步依赖...`);
    await run(npmCommand, ['install'], { cwd: directory });
    writeFileSync(marker, `${currentHash}\n`);
  } else {
    log(`[${name}] 依赖未变化，跳过安装`);
  }
}

function ensureEnvironment() {
  const target = path.join(backendDir, '.env');
  if (!existsSync(target)) {
    copyFileSync(path.join(backendDir, '.env.example'), target);
    log('[backend] 已从 .env.example 创建 .env，请在非本地环境修改密钥');
  }
}

async function waitForDatabase() {
  const deadline = Date.now() + 90000;
  while (Date.now() < deadline) {
    try {
      await run(
        dockerCommand,
        ['compose', 'exec', '-T', 'db', 'pg_isready', '-U', 'postgres', '-d', 'drone_lite'],
        { quiet: true }
      );
      log('[database] PostgreSQL 已就绪');
      return;
    } catch {
      await sleep(1000);
    }
  }
  throw new Error('PostgreSQL 启动超时，请检查 Docker Desktop 和 docker compose 日志');
}

async function prepare({ seed, forceInstall, noDocker }) {
  ensureEnvironment();
  await ensureDependencies(backendDir, 'backend', forceInstall);
  await ensureDependencies(frontendDir, 'frontend', forceInstall);

  if (!noDocker) {
    log('[database] 启动 PostgreSQL...');
    await run(dockerCommand, ['compose', 'up', '-d', 'db']);
    await waitForDatabase();
  }

  log('[database] 执行增量迁移...');
  await run(npmCommand, ['run', 'migrate'], { cwd: backendDir });

  if (seed) {
    log('[database] 初始化本地教学账号...');
    await run(npmCommand, ['run', 'seed'], { cwd: backendDir });
  }
}

function startService(name) {
  const service = services[name];
  const outPath = path.join(stateDir, `${name}.out.log`);
  const errPath = path.join(stateDir, `${name}.err.log`);
  const stdout = openSync(outPath, 'w');
  const stderr = openSync(errPath, 'w');
  const child = spawn(npmCommand, ['run', 'dev'], {
    cwd: service.cwd,
    env: process.env,
    detached: true,
    stdio: ['ignore', stdout, stderr],
    shell: false,
  });

  closeSync(stdout);
  closeSync(stderr);
  child.unref();
  writeState(name, child.pid);
  log(`[${name}] 已启动，PID=${child.pid}`);
}

async function stopProcessTree(name) {
  const state = readState(name);
  if (!state) {
    log(`[${name}] 没有脚本管理的运行记录`);
    return;
  }
  if (state.root !== root) {
    throw new Error(`[${name}] 运行记录不属于当前项目，已拒绝终止`);
  }
  if (!isProcessAlive(state.pid)) {
    removeState(name);
    log(`[${name}] 进程已不存在，清理运行记录`);
    return;
  }

  if (isWindows) {
    await run('taskkill.exe', ['/PID', String(state.pid), '/T', '/F'], { quiet: true }).catch(() => undefined);
  } else {
    try {
      process.kill(-state.pid, 'SIGTERM');
    } catch {
      process.kill(state.pid, 'SIGTERM');
    }
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline && isProcessAlive(state.pid)) {
      await sleep(150);
    }
    if (isProcessAlive(state.pid)) {
      try {
        process.kill(-state.pid, 'SIGKILL');
      } catch {
        process.kill(state.pid, 'SIGKILL');
      }
    }
  }

  removeState(name);
  log(`[${name}] 已停止，PID=${state.pid}`);
}

async function stopAll() {
  await stopProcessTree('frontend');
  await stopProcessTree('backend');
}

async function ensurePortsAvailable() {
  for (const [name, service] of Object.entries(services)) {
    if (await requestReachable(service.readyUrl)) {
      throw new Error(
        `${name} 地址 ${service.readyUrl} 已被非脚本管理的进程占用，请先停止旧进程后再运行`
      );
    }
  }
}

async function startAll(options, { skipManagedCleanup = false } = {}) {
  const backendState = readState('backend');
  const frontendState = readState('frontend');
  if (
    backendState && frontendState &&
    isProcessAlive(backendState.pid) && isProcessAlive(frontendState.pid) &&
    await requestOk(services.backend.readyUrl) && await requestOk(services.frontend.readyUrl)
  ) {
    log('DroneLite 已在运行；代码修改会由 Vite HMR / tsx watch 自动生效。需要重启时请运行 restart-dev。');
    return;
  }

  if (!skipManagedCleanup) {
    await stopAll();
  }
  await ensurePortsAvailable();
  await prepare(options);

  try {
    startService('backend');
    await waitForUrl('backend', services.backend.readyUrl);
    startService('frontend');
    await waitForUrl('frontend', services.frontend.readyUrl);
  } catch (error) {
    await stopAll();
    throw error;
  }

  log();
  log('DroneLite 开发环境已就绪');
  log('前端：http://localhost:5173');
  log('后端：http://localhost:3001');
  log(`日志：${stateDir}`);
  log('普通代码修改无需重启；需要重启时运行 restart-dev。');
}

async function showStatus() {
  for (const [name, service] of Object.entries(services)) {
    const state = readState(name);
    const processState = state && isProcessAlive(state.pid) ? `PID=${state.pid}` : '未由脚本运行';
    const endpointState = await requestOk(service.readyUrl) ? '就绪' : '不可用';
    log(`[${name}] ${processState}，${endpointState}，${service.readyUrl}`);
  }
}

function printHelp() {
  log('用法：node scripts/dev.mjs <start|restart|stop|status> [选项]');
  log('  start              完整准备并启动，默认执行 seed');
  log('  restart            快速重启前后端，执行迁移但跳过 seed');
  log('  stop               停止脚本管理的前后端进程（数据库保持运行）');
  log('  status             查看进程和健康状态');
  log('选项：');
  log('  --skip-seed         start 时跳过 seed');
  log('  --seed              restart 时也执行 seed');
  log('  --install           强制重新执行 npm install');
  log('  --no-docker         不启动 Docker，使用已有 DATABASE_URL');
}

async function main() {
  const command = process.argv[2] ?? 'start';
  const flags = new Set(process.argv.slice(3));
  const options = {
    seed: command === 'start' ? !flags.has('--skip-seed') : flags.has('--seed'),
    forceInstall: flags.has('--install'),
    noDocker: flags.has('--no-docker'),
  };

  if (command === 'start') {
    await startAll(options);
  } else if (command === 'restart') {
    await stopAll();
    await startAll(options, { skipManagedCleanup: true });
  } else if (command === 'stop') {
    await stopAll();
  } else if (command === 'status') {
    await showStatus();
  } else if (command === 'help' || command === '--help' || command === '-h') {
    printHelp();
  } else {
    printHelp();
    throw new Error(`未知命令：${command}`);
  }
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`\n启动失败：${message}\n`);
  process.exitCode = 1;
});
