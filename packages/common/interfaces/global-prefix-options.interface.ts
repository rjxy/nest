import { RouteInfo } from './middleware';

/**
 * 全局路由前缀选项接口
 *
 * 用于配置全局路由前缀时的排除选项。当使用 `app.setGlobalPrefix()` 设置全局前缀时，
 * 可以通过此选项指定哪些路由应该被排除在全局前缀之外。
 *
 * @typeParam T - 排除项的类型，默认为 `string | RouteInfo`
 *
 * @remarks
 * 全局前缀通常用于 API 版本控制或多应用程序托管场景。例如，你可能希望所有 API 路由
 * 都以 `/api` 开头，但健康检查端点 `/health` 应该保持不变。
 *
 * @example
 * ```typescript
 * import { NestFactory } from '@nestjs/core';
 * import { RequestMethod } from '@nestjs/common';
 * import { AppModule } from './app.module';
 *
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule);
 *
 *   // 设置全局前缀为 /api
 *   // 但排除健康检查端点
 *   app.setGlobalPrefix('api', {
 *     exclude: ['health', 'health/(.*)'],
 *   });
 *
 *   // 结果:
 *   // GET /api/users -> UsersController
 *   // GET /health -> HealthController (无前缀)
 *
 *   await app.listen(3000);
 * }
 * bootstrap();
 * ```
 *
 * @example
 * ```typescript
 * // 使用 RouteInfo 对象进行更精细的控制
 * app.setGlobalPrefix('api', {
 *   exclude: [
 *     // 排除特定路径
 *     'health',
 *     // 排除特定方法和路径的组合
 *     { path: 'metrics', method: RequestMethod.GET },
 *     // 使用通配符
 *     { path: 'public/(.*)', method: RequestMethod.ALL },
 *   ],
 * });
 * ```
 *
 * @example
 * ```typescript
 * // 在微服务网关场景中的应用
 * app.setGlobalPrefix('gateway/v1', {
 *   exclude: [
 *     // 排除 WebSocket 升级路径
 *     'ws',
 *     // 排除静态资源路径
 *     'static/(.*)',
 *     // 排除 OAuth 回调路径
 *     'auth/callback',
 *   ],
 * });
 * ```
 *
 * @see RouteInfo - 路由信息接口，用于更精细地指定排除的路由
 * @publicApi
 */
export interface GlobalPrefixOptions<T = string | RouteInfo> {
  /**
   * 要从全局前缀中排除的路由列表
   *
   * 可以是简单的路径字符串或 RouteInfo 对象数组。
   * 支持路径通配符模式（如 `(.*)` 匹配任意路径）。
   *
   * @example
   * ```typescript
   * // 字符串数组形式
   * exclude: ['health', 'metrics', 'docs/(.*)']
   *
   * // RouteInfo 对象数组形式
   * exclude: [
   *   { path: 'health', method: RequestMethod.GET },
   *   { path: 'metrics', method: RequestMethod.GET },
   * ]
   *
   * // 混合形式
   * exclude: [
   *   'health',
   *   { path: 'admin', method: RequestMethod.ALL },
   * ]
   * ```
   */
  exclude?: T[];
}
