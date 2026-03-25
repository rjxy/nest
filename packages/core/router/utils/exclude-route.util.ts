/**
 * 路由排除工具函数
 *
 * 本文件提供用于检查路由是否应被排除（如从全局前缀中排除）的工具函数。
 * 这些函数在处理全局前缀排除规则时使用。
 *
 * @module router/utils/exclude-route
 */

import { RequestMethod } from '@nestjs/common';
import { addLeadingSlash } from '@nestjs/common/utils/shared.utils';
import { ExcludeRouteMetadata } from '../interfaces/exclude-route-metadata.interface';

/**
 * 检查请求方法是否为 ALL（匹配所有方法）
 *
 * 判断给定的请求方法是否表示"所有方法"。
 * RequestMethod.ALL 的值或 -1 都表示匹配所有 HTTP 方法。
 *
 * @param method - 要检查的请求方法
 * @returns 如果是 ALL 方法则返回 true
 *
 * @example
 * ```typescript
 * isRequestMethodAll(RequestMethod.ALL);  // true
 * isRequestMethodAll(-1);                  // true
 * isRequestMethodAll(RequestMethod.GET);  // false
 * isRequestMethodAll(RequestMethod.POST); // false
 * ```
 */
export const isRequestMethodAll = (method: RequestMethod) => {
  return RequestMethod.ALL === method || (method as number) === -1;
};

/**
 * 检查路由是否被排除
 *
 * 根据排除规则列表检查指定的路由路径和请求方法是否应被排除。
 * 用于确定路由是否应跳过全局前缀等配置。
 *
 * @param excludedRoutes - 排除路由规则数组
 * @param path - 要检查的路由路径
 * @param requestMethod - 可选的请求方法
 * @returns 如果路由应被排除则返回 true
 *
 * @example
 * ```typescript
 * // 定义排除规则
 * const excludedRoutes: ExcludeRouteMetadata[] = [
 *   {
 *     path: '/health',
 *     pathRegex: /^\/health\/?$/,
 *     requestMethod: RequestMethod.GET,
 *   },
 *   {
 *     path: '/metrics',
 *     pathRegex: /^\/metrics\/?$/,
 *     requestMethod: RequestMethod.ALL,
 *   },
 * ];
 *
 * // 检查路由是否被排除
 * isRouteExcluded(excludedRoutes, '/health', RequestMethod.GET);
 * // 返回: true（精确匹配）
 *
 * isRouteExcluded(excludedRoutes, '/health', RequestMethod.POST);
 * // 返回: false（方法不匹配）
 *
 * isRouteExcluded(excludedRoutes, '/metrics', RequestMethod.POST);
 * // 返回: true（ALL 匹配所有方法）
 *
 * isRouteExcluded(excludedRoutes, '/users', RequestMethod.GET);
 * // 返回: false（路径不匹配）
 * ```
 *
 * 实际使用场景：
 * ```typescript
 * // 设置全局前缀时排除某些路由
 * const app = await NestFactory.create(AppModule);
 *
 * app.setGlobalPrefix('api', {
 *   exclude: [
 *     { path: 'health', method: RequestMethod.GET },
 *     { path: 'callback/(.*)', method: RequestMethod.ALL },
 *   ],
 * });
 *
 * // 结果：
 * // GET /health - 不添加前缀
 * // GET /api/users - 添加前缀
 * // POST /callback/webhook - 不添加前缀
 * ```
 */
export function isRouteExcluded(
  excludedRoutes: ExcludeRouteMetadata[],
  path: string,
  requestMethod?: RequestMethod,
) {
  return excludedRoutes.some(route => {
    if (
      isRequestMethodAll(route.requestMethod) ||
      route.requestMethod === requestMethod
    ) {
      return route.pathRegex.exec(addLeadingSlash(path));
    }
    return false;
  });
}
