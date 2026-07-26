import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ForbiddenError, UnauthorizedError } from '../types/errors.js';
import { toPublicUser, userRepository, type PublicUser } from '../repositories/userRepository.js';

export type UserRole = 'student' | 'teacher';

export interface AuthRequest extends Request {
  user?: {
    userId: string;
    role: UserRole;
  };
  currentUser?: PublicUser;
}

export function authenticate(req: AuthRequest, _res: Response, next: NextFunction): void {
  const authorization = req.header('authorization');
  if (!authorization?.startsWith('Bearer ')) {
    next(new UnauthorizedError());
    return;
  }

  try {
    const payload = jwt.verify(authorization.slice(7), env.jwtSecret, {
      algorithms: ['HS256'],
    });
    if (
      typeof payload === 'string' ||
      typeof payload.userId !== 'string' ||
      (payload.role !== 'student' && payload.role !== 'teacher')
    ) {
      throw new UnauthorizedError('无效的访问令牌。');
    }

    req.user = {
      userId: payload.userId,
      role: payload.role,
    };
    next();
  } catch (error) {
    next(
      error instanceof UnauthorizedError ? error : new UnauthorizedError('无效或过期的访问令牌。')
    );
  }
}

export async function resolveAuthenticatedUser(
  req: AuthRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new UnauthorizedError();
    }

    const user = await userRepository.findById(req.user.userId);
    if (!user || user.status !== 'active' || user.role !== req.user.role) {
      throw new UnauthorizedError('当前登录账号已失效。');
    }

    req.currentUser = toPublicUser(user);
    next();
  } catch (error) {
    next(error);
  }
}

export function authorize(...roles: UserRole[]) {
  return (req: AuthRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError());
      return;
    }

    if (!roles.includes(req.user.role)) {
      next(new ForbiddenError());
      return;
    }

    next();
  };
}
