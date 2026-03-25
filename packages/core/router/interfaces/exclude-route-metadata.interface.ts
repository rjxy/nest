/**
 * 排除路由元数据接口定义
 *
 * 本文件定义了用于从全局前缀或中间件中排除特定路由的元数据结构。
 * 当需要某些路由不受全局配置影响时使用此接口。
 *
 * @module router/interfaces/exclude-route-metadata
 */

import { RequestMethod } from '@nestjs/common';

/**
 * 排除路由元数据接口
 *
 * 描述需要从特定配置（如全局前缀）中排除的路由信息。
 *
 * @interface ExcludeRouteMetadata
 *
 * @example
 * ```typescript
 * // 设置全局前缀时排除特定路由
 * const app = await NestFactory.create(AppModule);
 *
 * app.setGlobalPrefix('api', {
 *   exclude: [
 *     { path: 'health', method: RequestMethod.GET },
 *     { path: 'metrics', method: RequestMethod.GET },
 *   ],
 * });
 *
 * // 内部会将上述配置转换为 ExcludeRouteMetadata 格式：
 * // {
 * //   path: '/health',
 * //   pathRegex: /^\/health\/?$/,
 * //   requestMethod: RequestMethod.GET
 * // }
 * ```
 *
 * 使用场景：
 * 1. 健康检查端点（/health）不需要 API 前缀
 * 2. 监控指标端点（/metrics）需要直接访问
 * 3. 静态资源路由不需要版本前缀
 * 4. 回调URL需要固定路径格式
 */
export interface ExcludeRouteMetadata {
  /**
   * 路由路径
   * 原始的路由路径字符串，如 '/health'、'/callback'
   */
  path: string;

  /**
   * 路由路径的正则表达式
   * 用于匹配实际请求路径，支持动态路由参数
   */
  pathRegex: RegExp;

  /**
   * HTTP 请求方法
   * 指定排除规则适用的 HTTP 方法（GET、POST 等）
   * 使用 RequestMethod.ALL 可匹配所有方法
   */
  requestMethod: RequestMethod;
}
