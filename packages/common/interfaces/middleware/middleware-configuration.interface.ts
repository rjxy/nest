import { RequestMethod } from '../../enums';
import { Type } from '../type.interface';
import { VersionValue } from '../version-options.interface';

/**
 * 路由信息接口
 *
 * @description
 * 定义路由的详细信息，用于精确指定中间件应用的路由。
 * 通过此接口，可以精确控制中间件应用到哪些 HTTP 方法和路径。
 *
 * @see https://docs.nestjs.com/middleware#route-wildcards
 *
 * @publicApi
 *
 * @example
 * 基本使用 - 指定路径和方法
 * ```typescript
 * import { MiddlewareConsumer, Module, RequestMethod } from '@nestjs/common';
 * import { LoggerMiddleware } from './logger.middleware';
 *
 * @Module({})
 * export class AppModule {
 *   configure(consumer: MiddlewareConsumer) {
 *     consumer
 *       .apply(LoggerMiddleware)
 *       .forRoutes(
 *         { path: 'users', method: RequestMethod.GET },
 *         { path: 'users', method: RequestMethod.POST }
 *       );
 *   }
 * }
 * ```
 *
 * @example
 * 使用通配符匹配路由
 * ```typescript
 * consumer
 *   .apply(LoggerMiddleware)
 *   .forRoutes({ path: 'cats/*', method: RequestMethod.ALL });
 * ```
 *
 * @example
 * 指定 API 版本
 * ```typescript
 * consumer
 *   .apply(LoggerMiddleware)
 *   .forRoutes({ path: 'users', method: RequestMethod.GET, version: '1' });
 * ```
 */
export interface RouteInfo {
  /**
   * 路由路径
   *
   * @description
   * 指定中间件要应用的路由路径。支持通配符模式：
   * - `*` 匹配任意字符序列
   * - `?` 匹配单个字符
   * - `(*)` 匹配任意路径段
   *
   * @example
   * - 'users' - 匹配 /users
   * - 'users/*' - 匹配 /users/123, /users/profile 等
   * - 'ab*cd' - 匹配 abcd, abxcd, ab123cd 等
   */
  path: string;

  /**
   * HTTP 请求方法
   *
   * @description
   * 指定中间件应用的 HTTP 方法。使用 RequestMethod 枚举值。
   *
   * @example
   * - RequestMethod.GET - 仅匹配 GET 请求
   * - RequestMethod.POST - 仅匹配 POST 请求
   * - RequestMethod.ALL - 匹配所有 HTTP 方法
   */
  method: RequestMethod;

  /**
   * API 版本
   *
   * @description
   * 可选参数，指定中间件应用的 API 版本。
   * 当启用版本控制时，可以针对特定版本应用中间件。
   *
   * @example
   * - '1' - 仅应用于 v1 版本
   * - ['1', '2'] - 应用于 v1 和 v2 版本
   * - VERSION_NEUTRAL - 应用于所有版本
   */
  version?: VersionValue;
}

/**
 * 中间件配置接口
 *
 * @description
 * 定义中间件配置的完整结构，包含中间件本身和它应该应用的路由。
 * 此接口主要在 NestJS 内部使用，用于存储中间件配置信息。
 *
 * @see https://docs.nestjs.com/middleware
 *
 * @publicApi
 *
 * @template T - 中间件类型，默认为 any
 *
 * @example
 * 内部配置结构示例
 * ```typescript
 * const middlewareConfig: MiddlewareConfiguration = {
 *   middleware: LoggerMiddleware,
 *   forRoutes: [
 *     CatsController,
 *     { path: 'dogs', method: RequestMethod.ALL }
 *   ]
 * };
 * ```
 *
 * @example
 * 多个中间件配置
 * ```typescript
 * const configs: MiddlewareConfiguration[] = [
 *   {
 *     middleware: [LoggerMiddleware, AuthMiddleware],
 *     forRoutes: [UsersController]
 *   },
 *   {
 *     middleware: CorsMiddleware,
 *     forRoutes: ['*']
 *   }
 * ];
 * ```
 */
export interface MiddlewareConfiguration<T = any> {
  /**
   * 中间件
   *
   * @description
   * 要应用的中间件，可以是单个中间件类/函数，也可以是中间件数组。
   */
  middleware: T;

  /**
   * 应用路由
   *
   * @description
   * 指定中间件应该应用的路由列表。可以是：
   * - 控制器类 (Type<any>)
   * - 路由字符串 (string)
   * - 路由信息对象 (RouteInfo)
   */
  forRoutes: (Type<any> | string | RouteInfo)[];
}
