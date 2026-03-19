import { Pool } from 'pg';
import Redis from 'ioredis';
import { logger } from '@/utils/logger.js';

class Database {
  private pool: Pool | null = null;
  private redis: Redis | null = null;

  async initialize(): Promise<void> {
    try {
      // PostgreSQL连接
      this.pool = new Pool({
        connectionString: process.env.DATABASE_URL,
        ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false,
        max: 20,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 2000,
      });

      // 测试连接
      const client = await this.pool.connect();
      await client.query('SELECT NOW()');
      client.release();

      // Redis连接
      if (process.env.REDIS_URL) {
        this.redis = new Redis(process.env.REDIS_URL, {
          retryStrategy: (times) => {
            const delay = Math.min(times * 50, 2000);
            return delay;
          },
        });

        this.redis.on('connect', () => {
          logger.info('✅ Redis connected');
        });

        this.redis.on('error', (error) => {
          logger.error('❌ Redis error:', error);
        });

        await this.redis.ping();
      }

      logger.info('✅ Database initialized');
    } catch (error) {
      logger.error('❌ Failed to initialize database:', error);
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    try {
      if (this.pool) {
        await this.pool.end();
        this.pool = null;
        logger.info('✅ PostgreSQL connection closed');
      }

      if (this.redis) {
        await this.redis.quit();
        this.redis = null;
        logger.info('✅ Redis connection closed');
      }
    } catch (error) {
      logger.error('❌ Error during database disconnect:', error);
      throw error;
    }
  }

  getPool(): Pool {
    if (!this.pool) {
      throw new Error('Database not initialized');
    }
    return this.pool;
  }

  getRedis(): Redis {
    if (!this.redis) {
      throw new Error('Redis not initialized');
    }
    return this.redis;
  }
}

export const database = new Database();
