/**
 * @module @nestjs/core/errors/exceptions/invalid-middleware.exception
 * @description 无效中间件异常 - 当中间件类没有 use 方法时抛出
 *
 * InvalidMiddlewareException 在注册的中间件类没有实现
 * NestMiddleware 接口所要求的 use() 方法时被抛出。
 *
 * @remarks
 * NestMiddleware 接口要求：
 * - 必须实现 use(req, res, next) 方法
 * - use 方法必须调用 next() 或发送响应
 * - 中间件可以是类或函数
 *
 * @example 错误用法
 * ```typescript
 * // ❌ 错误: 没有实现 use 方法
 * @Injectable()
 * class BrokenMiddleware {
 *   // 缺少 use 方法!
 * }
 *
 * @Module({})
 * class AppModule implements NestModule {
 *   configure(consumer: MiddlewareConsumer) {
 *     consumer.apply(BrokenMiddleware).forRoutes('*');
 *   }
 * }
 * // 抛出: InvalidMiddlewareException
 * // "The middleware doesn't provide the 'use' method (BrokenMiddleware)"
 * ```
 *
 * @example 正确用法
 * ```typescript
 * import { Injectable, NestMiddleware } from '@nestjs/common';
 * import { Request, Response, NextFunction } from 'express';
 *
 * // ✅ 正确: 实现 NestMiddleware 接口
 * @Injectable()
 * class LoggerMiddleware implements NestMiddleware {
 *   use(req: Request, res: Response, next: NextFunction) {
 *     console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
 *     next();
 *   }
 * }
 * ```
 */
import { INVALID_MIDDLEWARE_MESSAGE } from '../messages';
import { RuntimeException } from './runtime.exception';

/**
 * 无效中间件异常类
 *
 * 当中间件类没有提供 use() 方法时抛出。
 *
 * @extends RuntimeException
 *
 * @remarks
 * 中间件的生命周期：
 * 1. NestJS 创建中间件实例
 * 2. 调用中间件的 use() 方法
 * 3. 中间件处理请求
 * 4. 调用 next() 传递给下一个中间件或路由处理器
 *
 * @example 类中间件
 * ```typescript
 * import { Injectable, NestMiddleware } from '@nestjs/common';
 *
 * @Injectable()
 * export class AuthMiddleware implements NestMiddleware {
 *   constructor(private readonly authService: AuthService) {}
 *
 *   async use(req: Request, res: Response, next: NextFunction) {
 *     const token = req.headers.authorization;
 *
 *     if (!token) {
 *       return res.status(401).json({ message: 'Unauthorized' });
 *     }
 *
 *     try {
 *       const user = await this.authService.validateToken(token);
 *       req['user'] = user;
 *       next();
 *     } catch {
 *       res.status(401).json({ message: 'Invalid token' });
 *     }
 *   }
 * }
 * ```
 *
 * @example 函数中间件
 * ```typescript
 * // 函数中间件不需要 @Injectable() 装饰器
 * export function logger(req: Request, res: Response, next: NextFunction) {
 *   console.log(`Request: ${req.method} ${req.url}`);
 *   next();
 * }
 *
 * // 在模块中使用
 * @Module({})
 * export class AppModule implements NestModule {
 *   configure(consumer: MiddlewareConsumer) {
 *     consumer.apply(logger).forRoutes('*');
 *   }
 * }
 * ```
 *
 * @example 带依赖注入的中间件
 * ```typescript
 * @Injectable()
 * export class RequestLoggerMiddleware implements NestMiddleware {
 *   constructor(
 *     private readonly logger: LoggerService,
 *     private readonly metricsService: MetricsService,
 *   ) {}
 *
 *   use(req: Request, res: Response, next: NextFunction) {
 *     const startTime = Date.now();
 *
 *     res.on('finish', () => {
 *       const duration = Date.now() - startTime;
 *       this.logger.log(`${req.method} ${req.url} - ${res.statusCode} - ${duration}ms`);
 *       this.metricsService.recordRequest(req.url, res.statusCode, duration);
 *     });
 *
 *     next();
 *   }
 * }
 * ```
 *
 * @example 异步中间件
 * ```typescript
 * @Injectable()
 * export class DatabaseCheckMiddleware implements NestMiddleware {
 *   constructor(private readonly dbService: DatabaseService) {}
 *
 *   async use(req: Request, res: Response, next: NextFunction) {
 *     const isConnected = await this.dbService.checkConnection();
 *
 *     if (!isConnected) {
 *       return res.status(503).json({
 *         message: 'Service temporarily unavailable',
 *       });
 *     }
 *
 *     next();
 *   }
 * }
 * ```
 */
export class InvalidMiddlewareException extends RuntimeException {
  /**
   * 创建无效中间件异常实例
   *
   * @param name - 缺少 use 方法的中间件名称
   *
   * @example
   * ```typescript
   * throw new InvalidMiddlewareException('BrokenMiddleware');
   * // 消息: "The middleware doesn't provide the 'use' method (BrokenMiddleware)"
   * ```
   */
  constructor(name: string) {
    super(INVALID_MIDDLEWARE_MESSAGE`${name}`);
  }
}
