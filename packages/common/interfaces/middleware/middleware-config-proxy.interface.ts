import { Type } from '../type.interface';
import { RouteInfo } from './middleware-configuration.interface';
import { MiddlewareConsumer } from './middleware-consumer.interface';

/**
 * 中间件配置代理接口
 *
 * @description
 * 提供中间件配置的链式调用方法。此接口是 MiddlewareConsumer.apply() 方法的返回类型，
 * 允许你在应用中间件后继续配置排除路由和目标路由。
 *
 * 主要功能：
 * - exclude() - 排除特定路由，使中间件不应用于这些路由
 * - forRoutes() - 指定中间件应用的目标路由或控制器
 *
 * @remarks
 * 通过链式调用，可以灵活地配置中间件的应用范围。
 * 调用 forRoutes() 后返回 MiddlewareConsumer，可以继续配置其他中间件。
 *
 * @see https://docs.nestjs.com/middleware#excluding-routes
 *
 * @publicApi
 *
 * @example
 * 基本使用 - 应用到控制器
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
 * 排除特定路由
 * ```typescript
 * consumer
 *   .apply(LoggerMiddleware)
 *   .exclude(
 *     { path: 'cats', method: RequestMethod.GET },
 *     { path: 'cats', method: RequestMethod.POST },
 *     'cats/(.*)'
 *   )
 *   .forRoutes(CatsController);
 * ```
 *
 * @example
 * 应用到多个路由和控制器
 * ```typescript
 * consumer
 *   .apply(AuthMiddleware)
 *   .forRoutes(
 *     CatsController,
 *     DogsController,
 *     { path: 'birds', method: RequestMethod.ALL }
 *   );
 * ```
 */
export interface MiddlewareConfigProxy {
  /**
   * 排除路由
   *
   * @description
   * 从当前中间件配置中排除指定的路由。被排除的路由将不会应用该中间件。
   * 支持路径字符串（包括通配符）和 RouteInfo 对象。
   *
   * @param routes - 要排除的路由，可以是字符串或 RouteInfo 对象
   *
   * @returns MiddlewareConfigProxy - 返回自身，支持链式调用
   *
   * @example
   * 使用字符串排除路由
   * ```typescript
   * consumer
   *   .apply(LoggerMiddleware)
   *   .exclude('cats/health', 'cats/status')
   *   .forRoutes(CatsController);
   * ```
   *
   * @example
   * 使用 RouteInfo 精确排除
   * ```typescript
   * consumer
   *   .apply(AuthMiddleware)
   *   .exclude(
   *     { path: 'auth/login', method: RequestMethod.POST },
   *     { path: 'auth/register', method: RequestMethod.POST }
   *   )
   *   .forRoutes('*');
   * ```
   *
   * @example
   * 使用通配符排除
   * ```typescript
   * consumer
   *   .apply(LoggerMiddleware)
   *   .exclude('public/(.*)')
   *   .forRoutes('*');
   * ```
   */
  exclude(...routes: (string | RouteInfo)[]): MiddlewareConfigProxy;

  /**
   * 指定中间件应用的目标路由
   *
   * @description
   * 将当前中间件附加到指定的路由或控制器。
   * 如果传入控制器类，Nest 会将中间件附加到该控制器内定义的所有路径。
   *
   * 支持的参数类型：
   * - string: 路由路径字符串，如 'users', 'cats/*'
   * - Type<any>: 控制器类，如 UsersController
   * - RouteInfo: 路由信息对象，可精确指定路径、方法和版本
   *
   * @param routes - 要应用中间件的路由，可以是字符串、控制器类或 RouteInfo 对象
   *
   * @returns MiddlewareConsumer - 返回中间件消费者，可以继续配置其他中间件
   *
   * @example
   * 应用到字符串路由
   * ```typescript
   * consumer
   *   .apply(LoggerMiddleware)
   *   .forRoutes('cats');
   * ```
   *
   * @example
   * 应用到控制器
   * ```typescript
   * consumer
   *   .apply(AuthMiddleware)
   *   .forRoutes(UsersController);
   * ```
   *
   * @example
   * 应用到多个目标
   * ```typescript
   * consumer
   *   .apply(LoggerMiddleware)
   *   .forRoutes(
   *     CatsController,
   *     DogsController,
   *     'birds',
   *     { path: 'fish', method: RequestMethod.GET }
   *   );
   * ```
   *
   * @example
   * 应用到所有路由
   * ```typescript
   * consumer
   *   .apply(LoggerMiddleware)
   *   .forRoutes('*');
   *
   * // 或者使用 RequestMethod.ALL
   * consumer
   *   .apply(LoggerMiddleware)
   *   .forRoutes({ path: '*', method: RequestMethod.ALL });
   * ```
   *
   * @example
   * 链式配置多个中间件组
   * ```typescript
   * consumer
   *   .apply(LoggerMiddleware)
   *   .forRoutes('*')
   *   .apply(AuthMiddleware)
   *   .exclude({ path: 'auth/login', method: RequestMethod.POST })
   *   .forRoutes(UsersController);
   * ```
   */
  forRoutes(...routes: (string | Type<any> | RouteInfo)[]): MiddlewareConsumer;
}
