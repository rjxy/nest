/**
 * 中间件工具函数模块
 *
 * 本模块提供中间件系统所需的各种工具函数，包括：
 * - 路由排除元数据的转换
 * - 中间件的过滤和包装
 * - 中间件类型检测
 * - 路由排除检查
 *
 * 这些函数主要用于中间件配置的内部处理，实现中间件的
 * 动态包装和路由排除功能。
 *
 * @module middleware/utils
 */

import { RequestMethod } from '@nestjs/common';
import { HttpServer, RouteInfo, Type } from '@nestjs/common/interfaces';
import {
  addLeadingSlash,
  isFunction,
  isString,
} from '@nestjs/common/utils/shared.utils';
import { iterate } from 'iterare';
import { pathToRegexp } from 'path-to-regexp';
import { uid } from 'uid';
import { ExcludeRouteMetadata } from '../router/interfaces/exclude-route-metadata.interface';
import { LegacyRouteConverter } from '../router/legacy-route-converter';
import { isRouteExcluded } from '../router/utils';

/**
 * 将排除路由数组转换为 ExcludeRouteMetadata 数组
 *
 * 处理字符串路径和 RouteInfo 对象，为每个排除路由生成
 * 对应的正则表达式用于匹配。
 *
 * @param routes - 要排除的路由数组
 * @returns ExcludeRouteMetadata[] - 转换后的排除路由元数据
 *
 * @example
 * ```typescript
 * // 字符串路由
 * mapToExcludeRoute(['health', 'metrics']);
 * // → [
 * //     { path: '/health', requestMethod: ALL, pathRegex: /^\/health$/ },
 * //     { path: '/metrics', requestMethod: ALL, pathRegex: /^\/metrics$/ }
 * //   ]
 *
 * // RouteInfo 对象
 * mapToExcludeRoute([
 *   { path: 'auth/login', method: RequestMethod.POST }
 * ]);
 * // → [{ path: '/auth/login', requestMethod: POST, pathRegex: /^\/auth\/login$/ }]
 *
 * // 带参数的路由
 * mapToExcludeRoute(['/users/:id']);
 * // → [{ path: '/users/:id', requestMethod: ALL, pathRegex: /^\/users\/([^/]+)$/ }]
 * ```
 */
export const mapToExcludeRoute = (
  routes: (string | RouteInfo)[],
): ExcludeRouteMetadata[] => {
  return routes.map(route => {
    const originalPath = isString(route) ? route : route.path;
    const path = LegacyRouteConverter.tryConvert(originalPath);

    try {
      if (isString(route)) {
        return {
          path,
          requestMethod: RequestMethod.ALL,
          pathRegex: pathToRegexp(addLeadingSlash(path)).regexp,
        };
      }
      return {
        path,
        requestMethod: route.method,
        pathRegex: pathToRegexp(addLeadingSlash(path)).regexp,
      };
    } catch (e) {
      if (e instanceof TypeError) {
        LegacyRouteConverter.printError(originalPath);
      }
      throw e;
    }
  });
};

/**
 * 过滤并包装中间件数组
 *
 * 对中间件进行以下处理：
 * 1. 过滤掉非函数类型
 * 2. 将每个中间件包装为类（如果还不是类）
 * 3. 添加路由排除逻辑
 *
 * @template T - 中间件类型
 * @param middleware - 原始中间件数组
 * @param routes - 要排除的路由信息
 * @param httpAdapter - HTTP 适配器
 * @returns T[] - 处理后的中间件数组
 *
 * @example
 * ```typescript
 * // 过滤并包装中间件
 * const processed = filterMiddleware(
 *   [LoggerMiddleware, corsFunction],
 *   [{ path: 'health', method: RequestMethod.GET }],
 *   httpAdapter
 * );
 *
 * // 结果是经过包装的中间件类数组
 * // 每个中间件在执行前会检查是否应该跳过（排除路由）
 * ```
 */
export const filterMiddleware = <T extends Function | Type<any> = any>(
  middleware: T[],
  routes: RouteInfo[],
  httpAdapter: HttpServer,
) => {
  const excludedRoutes = mapToExcludeRoute(routes);
  return iterate([])
    .concat(middleware)
    .filter(isFunction)
    .map((item: T) => mapToClass(item, excludedRoutes, httpAdapter))
    .toArray();
};

/**
 * 将中间件（类或函数）转换为类形式
 *
 * 处理两种情况：
 * 1. 中间件类：如果有排除路由，创建子类包装 use 方法
 * 2. 中间件函数：创建新类，use 方法调用原函数
 *
 * @template T - 中间件类型
 * @param middleware - 原始中间件
 * @param excludedRoutes - 排除的路由元数据
 * @param httpAdapter - HTTP 适配器
 * @returns Type<any> - 包装后的中间件类
 *
 * @example
 * ```typescript
 * // 中间件类的包装
 * @Injectable()
 * class LoggerMiddleware implements NestMiddleware {
 *   use(req, res, next) {
 *     console.log('Request...');
 *     next();
 *   }
 * }
 *
 * const wrapped = mapToClass(
 *   LoggerMiddleware,
 *   [{ path: '/health', requestMethod: ALL, pathRegex: /.../ }],
 *   httpAdapter
 * );
 * // wrapped 是 LoggerMiddleware 的子类
 * // use 方法会先检查是否为排除路由
 *
 * // 函数式中间件的包装
 * function corsMiddleware(req, res, next) {
 *   res.header('Access-Control-Allow-Origin', '*');
 *   next();
 * }
 *
 * const wrapped = mapToClass(corsMiddleware, [], httpAdapter);
 * // wrapped 是一个新类，use 方法调用 corsMiddleware
 * ```
 */
export const mapToClass = <T extends Function | Type<any>>(
  middleware: T,
  excludedRoutes: ExcludeRouteMetadata[],
  httpAdapter: HttpServer,
) => {
  /**
   * 处理中间件类
   */
  if (isMiddlewareClass(middleware)) {
    /**
     * 无排除路由时直接返回原类
     */
    if (excludedRoutes.length <= 0) {
      return middleware;
    }

    /**
     * 创建子类，包装 use 方法添加排除检查
     */
    const MiddlewareHost = class extends middleware {
      use(...params: unknown[]) {
        const [req, _, next] = params as [Record<string, any>, any, Function];
        const isExcluded = isMiddlewareRouteExcluded(
          req,
          excludedRoutes,
          httpAdapter,
        );
        if (isExcluded) {
          return next();
        }
        return super.use(...params);
      }
    };
    return assignToken(MiddlewareHost, middleware.name);
  }

  /**
   * 处理函数式中间件
   * 创建新类包装函数
   */
  return assignToken(
    class {
      use = (...params: unknown[]) => {
        const [req, _, next] = params as [Record<string, any>, any, Function];
        const isExcluded = isMiddlewareRouteExcluded(
          req,
          excludedRoutes,
          httpAdapter,
        );
        if (isExcluded) {
          return next();
        }
        return (middleware as Function)(...params);
      };
    },
  );
};

/**
 * 检查是否为中间件类
 *
 * 通过以下规则判断：
 * 1. 代码以 'class' 开头
 * 2. 是 function 且首字母大写且原型有 use 方法
 *
 * @param middleware - 待检查的中间件
 * @returns boolean - 是否为中间件类
 *
 * @example
 * ```typescript
 * class LoggerMiddleware implements NestMiddleware {
 *   use(req, res, next) { next(); }
 * }
 *
 * isMiddlewareClass(LoggerMiddleware);  // true
 *
 * function corsMiddleware(req, res, next) { next(); }
 *
 * isMiddlewareClass(corsMiddleware);  // false
 *
 * // ES5 风格的"类"
 * function AuthMiddleware() {}
 * AuthMiddleware.prototype.use = function(req, res, next) { next(); };
 *
 * isMiddlewareClass(AuthMiddleware);  // true
 * ```
 */
export function isMiddlewareClass(middleware: any): middleware is Type<any> {
  const middlewareStr = middleware.toString();

  /**
   * ES6 类检测
   */
  if (middlewareStr.substring(0, 5) === 'class') {
    return true;
  }

  /**
   * ES5 函数式"类"检测
   * 必须是 function 且首字母大写且有 use 方法
   */
  const middlewareArr = middlewareStr.split(' ');
  return (
    middlewareArr[0] === 'function' &&
    /[A-Z]/.test(middlewareArr[1]?.[0]) &&
    isFunction(middleware.prototype?.use)
  );
}

/**
 * 为中间件类分配唯一令牌
 *
 * 修改类的 name 属性，用于依赖注入系统的标识。
 * 如果没有提供令牌，会生成一个随机的 21 字符 ID。
 *
 * @param metatype - 中间件类
 * @param token - 可选的令牌（默认使用 uid 生成）
 * @returns Type<any> - 修改后的类
 *
 * @example
 * ```typescript
 * class MyMiddleware {}
 *
 * assignToken(MyMiddleware, 'CustomToken');
 * console.log(MyMiddleware.name);  // 'CustomToken'
 *
 * // 使用随机令牌
 * const anonymousClass = class {};
 * assignToken(anonymousClass);
 * console.log(anonymousClass.name);  // 'abc123...'（21字符随机ID）
 * ```
 */
export function assignToken(metatype: Type<any>, token = uid(21)): Type<any> {
  Object.defineProperty(metatype, 'name', { value: token });
  return metatype;
}

/**
 * 检查请求的路由是否在排除列表中
 *
 * 根据请求的方法和路径，检查是否匹配任何排除规则。
 * 用于在中间件执行前决定是否跳过。
 *
 * @param req - 请求对象
 * @param excludedRoutes - 排除路由列表
 * @param httpAdapter - HTTP 适配器
 * @returns boolean - 是否应该排除（跳过中间件）
 *
 * @example
 * ```typescript
 * // 检查 GET /health 是否被排除
 * const isExcluded = isMiddlewareRouteExcluded(
 *   req,  // GET /health
 *   [{ path: '/health', requestMethod: ALL, pathRegex: /^\/health$/ }],
 *   httpAdapter
 * );
 * // isExcluded = true，中间件将被跳过
 *
 * // 带查询参数的 URL 处理
 * // req.url = '/users?page=1'
 * // pathname = '/users'（去除查询参数后匹配）
 * ```
 */
export function isMiddlewareRouteExcluded(
  req: Record<string, any>,
  excludedRoutes: ExcludeRouteMetadata[],
  httpAdapter: HttpServer,
): boolean {
  /**
   * 无排除路由时直接返回 false
   */
  if (excludedRoutes.length <= 0) {
    return false;
  }

  /**
   * 获取请求方法
   */
  const reqMethod = httpAdapter.getRequestMethod!(req);

  /**
   * 获取请求 URL 并去除查询参数
   */
  const originalUrl = httpAdapter.getRequestUrl!(req);
  const queryParamsIndex = originalUrl ? originalUrl.indexOf('?') : -1;
  const pathname =
    queryParamsIndex >= 0
      ? originalUrl.slice(0, queryParamsIndex)
      : originalUrl;

  /**
   * 检查是否匹配排除规则
   */
  return isRouteExcluded(excludedRoutes, pathname, RequestMethod[reqMethod]);
}
