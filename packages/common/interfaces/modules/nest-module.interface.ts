import { MiddlewareConsumer } from '../middleware/middleware-consumer.interface';

/**
 * NestJS 模块接口定义
 *
 * @description
 * NestModule 接口用于定义需要配置中间件的模块。
 * 当模块类实现此接口时，NestJS 会在模块初始化阶段调用 `configure` 方法，
 * 允许开发者配置该模块所需的中间件。
 *
 * 中间件是在路由处理程序之前执行的函数，可以访问请求和响应对象，
 * 常用于：
 * - 日志记录
 * - 身份验证
 * - 请求转换
 * - CORS 处理
 * - 请求限流
 *
 * @usageNotes
 *
 * ### 基本中间件配置
 *
 * ```typescript
 * import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
 * import { LoggerMiddleware } from './logger.middleware';
 * import { UserController } from './user.controller';
 *
 * @Module({
 *   controllers: [UserController],
 * })
 * export class UserModule implements NestModule {
 *   configure(consumer: MiddlewareConsumer) {
 *     consumer
 *       .apply(LoggerMiddleware)
 *       .forRoutes(UserController);
 *   }
 * }
 * ```
 *
 * ### 配置多个中间件
 *
 * ```typescript
 * import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
 * import { LoggerMiddleware } from './logger.middleware';
 * import { AuthMiddleware } from './auth.middleware';
 * import { RateLimitMiddleware } from './rate-limit.middleware';
 *
 * @Module({})
 * export class AppModule implements NestModule {
 *   configure(consumer: MiddlewareConsumer) {
 *     consumer
 *       // 多个中间件按顺序执行
 *       .apply(LoggerMiddleware, AuthMiddleware, RateLimitMiddleware)
 *       .forRoutes('*'); // 应用到所有路由
 *   }
 * }
 * ```
 *
 * ### 按路由路径配置中间件
 *
 * ```typescript
 * import { Module, NestModule, MiddlewareConsumer, RequestMethod } from '@nestjs/common';
 * import { AuthMiddleware } from './auth.middleware';
 *
 * @Module({})
 * export class AppModule implements NestModule {
 *   configure(consumer: MiddlewareConsumer) {
 *     consumer
 *       .apply(AuthMiddleware)
 *       .forRoutes(
 *         { path: 'users', method: RequestMethod.GET },
 *         { path: 'users', method: RequestMethod.POST },
 *         { path: 'orders/*', method: RequestMethod.ALL },
 *       );
 *   }
 * }
 * ```
 *
 * ### 排除特定路由
 *
 * ```typescript
 * import { Module, NestModule, MiddlewareConsumer, RequestMethod } from '@nestjs/common';
 * import { AuthMiddleware } from './auth.middleware';
 *
 * @Module({})
 * export class AppModule implements NestModule {
 *   configure(consumer: MiddlewareConsumer) {
 *     consumer
 *       .apply(AuthMiddleware)
 *       .exclude(
 *         // 排除登录和注册路由
 *         { path: 'auth/login', method: RequestMethod.POST },
 *         { path: 'auth/register', method: RequestMethod.POST },
 *         // 排除健康检查路由
 *         'health',
 *       )
 *       .forRoutes('*');
 *   }
 * }
 * ```
 *
 * ### 使用函数式中间件
 *
 * ```typescript
 * import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
 * import { Request, Response, NextFunction } from 'express';
 *
 * // 函数式中间件
 * function logger(req: Request, res: Response, next: NextFunction) {
 *   console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
 *   next();
 * }
 *
 * @Module({})
 * export class AppModule implements NestModule {
 *   configure(consumer: MiddlewareConsumer) {
 *     consumer
 *       .apply(logger)
 *       .forRoutes('*');
 *   }
 * }
 * ```
 *
 * ### 配置多组中间件
 *
 * ```typescript
 * import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
 * import { LoggerMiddleware } from './logger.middleware';
 * import { AuthMiddleware } from './auth.middleware';
 * import { AdminMiddleware } from './admin.middleware';
 * import { UserController } from './user/user.controller';
 * import { AdminController } from './admin/admin.controller';
 *
 * @Module({})
 * export class AppModule implements NestModule {
 *   configure(consumer: MiddlewareConsumer) {
 *     // 第一组：日志中间件应用到所有路由
 *     consumer
 *       .apply(LoggerMiddleware)
 *       .forRoutes('*');
 *
 *     // 第二组：认证中间件应用到用户相关路由
 *     consumer
 *       .apply(AuthMiddleware)
 *       .forRoutes(UserController);
 *
 *     // 第三组：管理员中间件应用到管理后台路由
 *     consumer
 *       .apply(AuthMiddleware, AdminMiddleware)
 *       .forRoutes(AdminController);
 *   }
 * }
 * ```
 *
 * ### 中间件类示例
 *
 * ```typescript
 * import { Injectable, NestMiddleware } from '@nestjs/common';
 * import { Request, Response, NextFunction } from 'express';
 *
 * @Injectable()
 * export class LoggerMiddleware implements NestMiddleware {
 *   use(req: Request, res: Response, next: NextFunction) {
 *     const startTime = Date.now();
 *
 *     res.on('finish', () => {
 *       const duration = Date.now() - startTime;
 *       console.log(`${req.method} ${req.url} ${res.statusCode} - ${duration}ms`);
 *     });
 *
 *     next();
 *   }
 * }
 * ```
 *
 * @see https://docs.nestjs.com/middleware
 * @see MiddlewareConsumer
 *
 * @publicApi
 */
export interface NestModule {
  /**
   * 配置中间件的方法
   *
   * @description
   * 当模块实现 `NestModule` 接口时，必须实现此方法。
   * NestJS 在模块初始化时会调用此方法，传入 `MiddlewareConsumer` 实例，
   * 开发者可以通过该实例配置中间件的应用规则。
   *
   * @param consumer - 中间件消费者，提供链式 API 来配置中间件
   *
   * @example
   * ```typescript
   * import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
   *
   * @Module({})
   * export class AppModule implements NestModule {
   *   configure(consumer: MiddlewareConsumer) {
   *     consumer
   *       .apply(MyMiddleware)     // 应用中间件
   *       .exclude('health')        // 排除某些路由（可选）
   *       .forRoutes('*');          // 指定应用的路由
   *   }
   * }
   * ```
   */
  configure(consumer: MiddlewareConsumer);
}
