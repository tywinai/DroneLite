import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { userRepository, User } from '@/repositories/userRepository.js';
import { UnauthorizedError, BadRequestError } from '@/types/errors.js';

interface LoginData {
  email: string;
  password: string;
}

interface RegisterData {
  name: string;
  email: string;
  password: string;
  role?: string;
  classId?: string;
}

interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export const authService = {
  async register(data: RegisterData): Promise<User> {
    // 检查邮箱是否已存在
    const existingUser = await userRepository.findByEmail(data.email);
    if (existingUser) {
      throw new BadRequestError('邮箱已被注册');
    }

    // 加密密码
    const passwordHash = await bcrypt.hash(data.password, 10);

    // 默认为学生角色
    const role = data.role || 'student';

    // 创建用户
    const user = await userRepository.create({
      name: data.name,
      email: data.email,
      passwordHash,
      role,
      classId: data.classId,
    });

    return user;
  },

  async login(email: string, password: string): Promise<{
    user: {
      id: string;
      name: string;
      email: string;
      role: string;
    };
    tokens: AuthTokens;
  }> {
    // 查找用户
    const user = await userRepository.findByEmail(email);
    if (!user) {
      throw new UnauthorizedError('邮箱或密码错误');
    }

    // 验证密码
    const isValid = await bcrypt.compare(password, user.password_hash);
    if (!isValid) {
      throw new UnauthorizedError('邮箱或密码错误');
    }

    // 生成访问令牌
    const accessToken = this.generateAccessToken({
      userId: user.id,
      role: user.role,
    });

    // 生成刷新令牌
    const refreshToken = this.generateRefreshToken({
      userId: user.id,
      role: user.role,
    });

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role as 'student' | 'teacher' | 'admin',
      },
      tokens: {
        accessToken,
        refreshToken,
      },
    };
  },

  async refreshToken(refreshToken: string): Promise<AuthTokens> {
    try {
      if (!process.env.JWT_SECRET) {
        throw new Error('JWT_SECRET is not configured');
      }

      // 验证刷新令牌
      const payload = jwt.verify(refreshToken, process.env.JWT_SECRET) as {
        userId: string;
        role: string;
      };

      // 检查用户是否存在
      const user = await userRepository.findById(payload.userId);
      if (!user) {
        throw new UnauthorizedError('用户不存在');
      }

      // 生成新令牌
      const accessToken = this.generateAccessToken({
        userId: user.id,
        role: user.role,
      });

      const newRefreshToken = this.generateRefreshToken({
        userId: user.id,
        role: user.role,
      });

      return {
        accessToken,
        refreshToken: newRefreshToken,
      };
    } catch (error) {
      throw new UnauthorizedError('无效的刷新令牌');
    }
  },

  generateAccessToken(payload: { userId: string; role: string }): string {
    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET is not configured');
    }

    return jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    });
  },

  generateRefreshToken(payload: { userId: string; role: string }): string {
    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET is not configured');
    }

    return jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn: '30d',
    });
  },

  verifyToken(token: string): { userId: string; role: string } {
    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET is not configured');
    }

    return jwt.verify(token, process.env.JWT_SECRET) as {
      userId: string;
      role: string;
    };
  },
};
