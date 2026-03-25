/**
 * 中间件构建器模块
 *
 * 本模块提供了 NestJS 中间件配置的核心构建器实现。
 * 中间件是在路由处理程序之前执行的函数，可以访问请求和响应对象。
 *
 * 核心概念：
 * - MiddlewareBuilder：实现 MiddlewareConsumer 接口，用于配置中间件
 * - ConfigProxy：内部代理类，提供链式调用 API 来配置中间件的应用规则
 *
 * 使用示例：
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
 *       .apply(LoggerMiddleware)           // 应用中间件
 *       .exclude({ path: 'cats', method: RequestMethod.GET }) // 排除特定路由
 *       .forRoutes(CatsController);        // 指定应用的路由
 *   }
 * }
 * ```
 *
 * 中间件执行顺序：
 * 1. 全局中间件
 * 2. 模块级中间件（按模块导入顺序）
 * 3. 路由处理程序
 *
 * @module middleware/builder
 */

import {
  HttpServer,
  MiddlewareConsumer,
  Type,
} from '@nestjs/common/interfaces';
import {
  MiddlewareConfigProxy,
  MiddlewareConfiguration,
  RouteInfo,
} from '@nestjs/common/interfaces/middleware';
import { stripEndSlash } from '@nestjs/common/utils/shared.utils';
import { iterate } from 'iterare';
import { RouteInfoPathExtractor } from './route-info-path-extractor';
import { RoutesMapper } from './routes-mapper';
import { filterMiddleware } from './utils';

/**
 * 中间件构建器类
 *
 * 实现 MiddlewareConsumer 接口，提供流畅的 API 来配置中间件。
 * 该类是 NestJS 中间件系统的核心，负责：
 * - 收集中间件配置
 * - 管理中间件与路由的映射关系
 * - 提供链式调用 API
 *
 * 工作原理：
 * 1. 通过 apply() 方法指定要应用的中间件
 * 2. 返回 ConfigProxy 代理对象，支持 exclude() 和 forRoutes() 链式调用
 * 3. forRoutes() 调用后，将配置添加到 middlewareCollection 集合中
 * 4. build() 方法返回所有收集的中间件配置
 *
 * @example
 * ```typescript
 * // 在模块的 configure 方法中使用
 * configure(consumer: MiddlewareConsumer) {
 *   consumer
 *     .apply(LoggerMiddleware, AuthMiddleware)
 *     .forRoutes('*');
 * }
 * ```
 */
export class MiddlewareBuilder implements MiddlewareConsumer {
  /**
   * 存储所有中间件配置的集合
   * 使用 Set 确保配置的唯一性
   */
  private readonly middlewareCollection = new Set<MiddlewareConfiguration>();

  /**
   * 构造函数
   *
   * @param routesMapper - 路由映射器，用于将控制器或路径转换为 RouteInfo
   * @param httpAdapter - HTTP 适配器，提供底层 HTTP 服务器功能
   * @param routeInfoPathExtractor - 路由信息路径提取器，处理路径的标准化
   */
  constructor(
    private readonly routesMapper: RoutesMapper,
    private readonly httpAdapter: HttpServer,
    private readonly routeInfoPathExtractor: RouteInfoPathExtractor,
  ) {}

  /**
   * 应用一个或多个中间件
   *
   * 这是配置中间件的入口方法，接受中间件类或函数。
   * 返回 ConfigProxy 对象以支持链式调用。
   *
   * @param middleware - 要应用的中间件，可以是：
   *   - 中间件类（实现 NestMiddleware 接口）
   *   - 中间件函数
   *   - 中间件数组（会被展平）
   * @returns MiddlewareConfigProxy - 配置代理对象，支持 exclude() 和 forRoutes()
   *
   * @example
   * ```typescript
   * // 应用单个中间件
   * consumer.apply(LoggerMiddleware).forRoutes('*');
   *
   * // 应用多个中间件（按顺序执行）
   * consumer.apply(CorsMiddleware, LoggerMiddleware).forRoutes('*');
   *
   * // 应用中间件函数
   * consumer.apply((req, res, next) => {
   *   console.log('Request...');
   *   next();
   * }).forRoutes('*');
   * ```
   */
  public apply(
    ...middleware: Array<Type<any> | Function | Array<Type<any> | Function>>
  ): MiddlewareConfigProxy {
    return new MiddlewareBuilder.ConfigProxy(
      this,
      middleware.flat(),
      this.routeInfoPathExtractor,
    );
  }

  /**
   * 构建并返回所有中间件配置
   *
   * 在模块配置完成后调用，返回收集的所有中间件配置数组。
   * 这些配置将被 MiddlewareModule 用于实际注册中间件。
   *
   * @returns MiddlewareConfiguration[] - 中间件配置数组
   */
  public build(): MiddlewareConfiguration[] {
    return [...this.middlewareCollection];
  }

  /**
   * 获取 HTTP 适配器
   *
   * @returns HttpServer - 底层 HTTP 服务器适配器
   */
  public getHttpAdapter(): HttpServer {
    return this.httpAdapter;
  }

  /**
   * 配置代理类（内部静态类）
   *
   * 实现 MiddlewareConfigProxy 接口，提供中间件配置的链式 API。
   * 负责处理路由排除逻辑和最终的中间件注册。
   *
   * 设计模式：代理模式 + 建造者模式
   * - 代理模式：代理 MiddlewareBuilder 的配置操作
   * - 建造者模式：支持链式调用逐步构建配置
   */
  private static readonly ConfigProxy = class implements MiddlewareConfigProxy {
    /**
     * 被排除的路由列表
     */
    private excludedRoutes: RouteInfo[] = [];

    /**
     * @param builder - 父级 MiddlewareBuilder 实例
     * @param middleware - 要应用的中间件数组
     * @param routeInfoPathExtractor - 路由路径提取器
     */
    constructor(
      private readonly builder: MiddlewareBuilder,
      private readonly middleware: Array<Type<any> | Function>,
      private routeInfoPathExtractor: RouteInfoPathExtractor,
    ) {}

    /**
     * 获取被排除的路由列表
     *
     * @returns RouteInfo[] - 排除的路由信息数组
     */
    public getExcludedRoutes(): RouteInfo[] {
      return this.excludedRoutes;
    }

    /**
     * 排除特定路由，使中间件不应用于这些路由
     *
     * 支持排除特定路径或路由配置，被排除的路由将跳过中间件处理。
     *
     * @param routes - 要排除的路由，可以是：
     *   - 字符串路径，如 '/health'
     *   - RouteInfo 对象，如 { path: '/health', method: RequestMethod.GET }
     * @returns this - 返回自身以支持链式调用
     *
     * @example
     * ```typescript
     * consumer
     *   .apply(AuthMiddleware)
     *   .exclude(
     *     'health',                                    // 排除所有 /health 路由
     *     { path: 'login', method: RequestMethod.POST } // 排除 POST /login
     *   )
     *   .forRoutes('*');
     * ```
     */
    public exclude(
      ...routes: Array<string | RouteInfo>
    ): MiddlewareConfigProxy {
      this.excludedRoutes = [
        ...this.excludedRoutes,
        ...this.getRoutesFlatList(routes).reduce((excludedRoutes, route) => {
          for (const routePath of this.routeInfoPathExtractor.extractPathFrom(
            route,
          )) {
            excludedRoutes.push({
              ...route,
              path: routePath,
            });
          }

          return excludedRoutes;
        }, [] as RouteInfo[]),
      ];

      return this;
    }

    /**
     * 指定中间件应用的路由
     *
     * 这是中间件配置链的终结方法，将配置添加到 MiddlewareBuilder。
     * 调用后返回 MiddlewareConsumer 以支持继续配置其他中间件。
     *
     * @param routes - 应用中间件的路由，可以是：
     *   - 字符串路径，如 'cats'
     *   - 控制器类，如 CatsController
     *   - RouteInfo 对象，如 { path: 'cats', method: RequestMethod.GET }
     * @returns MiddlewareConsumer - 返回构建器以支持继续配置
     *
     * @example
     * ```typescript
     * consumer
     *   .apply(LoggerMiddleware)
     *   .forRoutes('*');  // 应用于所有路由
     *
     * consumer
     *   .apply(AuthMiddleware)
     *   .forRoutes(CatsController, DogsController);  // 应用于特定控制器
     *
     * consumer
     *   .apply(CacheMiddleware)
     *   .forRoutes({ path: 'products', method: RequestMethod.GET });  // 应用于特定路由
     * ```
     */
    public forRoutes(
      ...routes: Array<string | Type<any> | RouteInfo>
    ): MiddlewareConsumer {
      const { middlewareCollection } = this.builder;

      const flattedRoutes = this.getRoutesFlatList(routes);
      const forRoutes = this.removeOverlappedRoutes(flattedRoutes);
      const configuration = {
        middleware: filterMiddleware(
          this.middleware,
          this.excludedRoutes,
          this.builder.getHttpAdapter(),
        ),
        forRoutes,
      };
      middlewareCollection.add(configuration);
      return this.builder;
    }

    /**
     * 将路由参数展平为 RouteInfo 数组
     *
     * 使用 routesMapper 将各种形式的路由（字符串、控制器、RouteInfo）
     * 统一转换为 RouteInfo 数组。
     *
     * @param routes - 原始路由数组
     * @returns RouteInfo[] - 展平后的路由信息数组
     */
    private getRoutesFlatList(
      routes: Array<string | Type<any> | RouteInfo>,
    ): RouteInfo[] {
      const { routesMapper } = this.builder;

      return iterate(routes)
        .map(route => routesMapper.mapRouteToRouteInfo(route))
        .flatten()
        .toArray();
    }

    /**
     * 移除重叠的路由
     *
     * 当存在参数化路由（如 /users/:id）时，移除与其模式重叠的具体路由
     * （如 /users/123），避免中间件被重复应用。
     *
     * 工作原理：
     * 1. 找出所有包含路径参数的路由
     * 2. 将参数部分转换为正则表达式
     * 3. 过滤掉被参数化路由匹配的具体路由
     *
     * @param routes - 原始路由数组
     * @returns RouteInfo[] - 去除重叠后的路由数组
     *
     * @example
     * 输入：['/users/:id', '/users/123']
     * 输出：['/users/:id']  // '/users/123' 被移除，因为它与 '/users/:id' 重叠
     */
    private removeOverlappedRoutes(routes: RouteInfo[]) {
      const regexMatchParams = /(:[^/]*)/g;
      const wildcard = '([^/]*)';
      const routesWithRegex = routes
        .filter(route => route.path.includes(':'))
        .map(route => ({
          method: route.method,
          path: route.path,
          regex: new RegExp(
            '^(' + route.path.replace(regexMatchParams, wildcard) + ')$',
            'g',
          ),
        }));

      return routes.filter(route => {
        const isOverlapped = (item: { regex: RegExp } & RouteInfo): boolean => {
          if (route.method !== item.method) {
            return false;
          }
          const normalizedRoutePath = stripEndSlash(route.path);
          return (
            normalizedRoutePath !== item.path &&
            item.regex.test(normalizedRoutePath)
          );
        };
        const routeMatch = routesWithRegex.find(isOverlapped);
        return routeMatch === undefined;
      });
    }
  };
}
