import { Type } from '../type.interface';
import { MiddlewareConfigProxy } from './middleware-config-proxy.interface';

/**
 * 中间件消费者接口
 *
 * @description
 * 定义将用户定义的中间件应用到路由的方法。
 * MiddlewareConsumer 是一个辅助类，提供了几个内置方法来管理中间件。
 * 可以使用流畅（链式）风格来配置中间件。
 *
 * 中间件消费者的主要功能：
 * - 注册中间件
 * - 将中间件绑定到特定路由
 * - 与 MiddlewareConfigProxy 配合使用来排除某些路由
 *
 * @remarks
 * MiddlewareConsumer 实例通过模块类的 configure() 方法获取。
 * 实现 NestModule 接口的模块必须提供 configure() 方法。
 *
 * @see https://docs.nestjs.com/middleware#middleware-consumer
 *
 * @publicApi
 *
 * @example
 * 基本使用 - 在模块中配置中间件
 * ```typescript
 * import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
 * import { LoggerMiddleware } from './logger.middleware';
 * import { CatsController } from './cats.controller';
 *
 * @Module({
 *   controllers: [CatsController],
 * })
 * export class CatsModule implements NestModule {
 *   configure(consumer: MiddlewareConsumer) {
 *     consumer
 *       .apply(LoggerMiddleware)
 *       .forRoutes(CatsController);
 *   }
 * }
 * ```
 *
 * @example
 * 应用多个中间件（按顺序执行）
 * ```typescript
 * @Module({})
 * export class AppModule implements NestModule {
 *   configure(consumer: MiddlewareConsumer) {
 *     consumer
 *       .apply(CorsMiddleware, HelmetMiddleware, LoggerMiddleware)
 *       .forRoutes('*');
 *   }
 * }
 * ```
 *
 * @example
 * 配置多组中间件
 * ```typescript
 * @Module({})
 * export class AppModule implements NestModule {
 *   configure(consumer: MiddlewareConsumer) {
 *     consumer
 *       .apply(LoggerMiddleware)
 *       .forRoutes(CatsController)
 *       .apply(AuthMiddleware)
 *       .exclude({ path: 'auth/login', method: RequestMethod.POST })
 *       .forRoutes(UsersController);
 *   }
 * }
 * ```
 *
 * @example
 * 使用函数式中间件
 * ```typescript
 * import { Request, Response, NextFunction } from 'express';
 *
 * function loggerMiddleware(req: Request, res: Response, next: NextFunction) {
 *   console.log('请求已接收...');
 *   next();
 * }
 *
 * @Module({})
 * export class AppModule implements NestModule {
 *   configure(consumer: MiddlewareConsumer) {
 *     consumer
 *       .apply(loggerMiddleware)
 *       .forRoutes('cats');
 *   }
 * }
 * ```
 */
export interface MiddlewareConsumer {
  /**
   * 应用中间件
   *
   * @description
   * 将一个或多个中间件附加到指定的路由。中间件将按照传入的顺序依次执行。
   * 可以传入中间件类（需要实现 NestMiddleware 接口）或中间件函数。
   *
   * @param middleware - 中间件类/函数或类/函数数组，将被附加到传递的路由上
   *
   * @returns MiddlewareConfigProxy - 返回配置代理对象，可以继续链式调用 exclude() 和 forRoutes()
   *
   * @example
   * 应用单个中间件
   * ```typescript
   * consumer.apply(LoggerMiddleware).forRoutes('cats');
   * ```
   *
   * @example
   * 应用多个中间件（按顺序执行）
   * ```typescript
   * consumer.apply(AuthMiddleware, LoggerMiddleware).forRoutes(CatsController);
   * ```
   *
   * @example
   * 同时使用类和函数中间件
   * ```typescript
   * consumer.apply(LoggerMiddleware, cors()).forRoutes('*');
   * ```
   */
  apply(...middleware: (Type<any> | Function)[]): MiddlewareConfigProxy;
}
