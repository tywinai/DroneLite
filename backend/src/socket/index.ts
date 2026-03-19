import { Server as SocketServer } from 'socket.io';
import jwt from 'jsonwebtoken';
import { database } from '@/config/database.js';
import { logger } from '@/utils/logger.js';

interface AuthenticatedSocket extends Socket {
  userId?: string;
  role?: string;
}

export function setupSocket(io: SocketServer): void {
  // 认证中间件
  io.use(async (socket: AuthenticatedSocket, next) => {
    try {
      const token = socket.handshake.auth.token;

      if (!token) {
        return next(new Error('未提供访问令牌'));
      }

      const payload = jwt.verify(
        token,
        process.env.JWT_SECRET || ''
      ) as {
        userId: string;
        role: string;
      };

      socket.userId = payload.userId;
      socket.role = payload.role;

      next();
    } catch (error) {
      next(new Error('无效的访问令牌'));
    }
  });

  io.on('connection', async (socket: AuthenticatedSocket) => {
    const userId = socket.userId!;
    logger.info(`Socket connected: ${socket.id} (User: ${userId})`);

    // 加入用户房间
    socket.join(`user:${userId}`);

    // 如果是教师，加入班级房间
    if (socket.role === 'teacher') {
      // TODO: 获取教师的班级ID并加入
    }

    // 订阅实验更新
    socket.on('experiment:subscribe', ({ experimentId }) => {
      socket.join(`experiment:${experimentId}`);
      logger.info(`User ${userId} subscribed to experiment ${experimentId}`);
    });

    // 取消订阅实验更新
    socket.on('experiment:unsubscribe', ({ experimentId }) => {
      socket.leave(`experiment:${experimentId}`);
      logger.info(`User ${userId} unsubscribed from experiment ${experimentId}`);
    });

    // 发送诊断结果
    socket.on('diagnostics:submit', async (data) => {
      try {
        // TODO: 处理诊断结果提交
        io.to(`user:${userId}`).emit('diagnostics:feedback', {
          success: true,
          message: '诊断结果已提交',
        });
      } catch (error) {
        socket.emit('error', {
          code: 'DIAGNOSTICS_ERROR',
          message: '提交诊断结果失败',
        });
      }
    });

    // 断开连接
    socket.on('disconnect', () => {
      logger.info(`Socket disconnected: ${socket.id} (User: ${userId})`);
    });

    // 错误处理
    socket.on('error', (error) => {
      logger.error(`Socket error for ${socket.id}:`, error);
    });
  });

  logger.info('✅ Socket.io server initialized');
}

// 发送实验状态更新
export function emitExperimentUpdate(
  io: SocketServer,
  experimentId: string,
  data: any
): void {
  io.to(`experiment:${experimentId}`).emit('experiment:updated', data);
}

// 发送用户通知
export function emitUserNotification(
  io: SocketServer,
  userId: string,
  data: any
): void {
  io.to(`user:${userId}`).emit('notification:new', data);
}
