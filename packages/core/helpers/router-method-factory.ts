import { HttpServer } from '@nestjs/common';
import { RequestMethod } from '@nestjs/common/enums/request-method.enum';

/**
 * HTTP 请求方法映射表
 *
 * 将 RequestMethod 枚举值映射到 HTTP 服务器接口上对应的方法名。
 * 这个映射用于动态调用 HTTP 服务器上的路由注册方法。
 *
 * 支持的 HTTP 方法：
 * - GET: 获取资源
 * - POST: 创建资源
 * - PUT: 完整更新资源
 * - DELETE: 删除资源
 * - PATCH: 部分更新资源
 * - ALL: 匹配所有方法
 * - OPTIONS: CORS 预检请求
 * - HEAD: 获取响应头
 * - SEARCH: WebDAV 搜索
 * - PROPFIND: WebDAV 属性查询
 * - PROPPATCH: WebDAV 属性修改
 * - MKCOL: WebDAV 创建集合
 * - COPY: WebDAV 复制
 * - MOVE: WebDAV 移动
 * - LOCK: WebDAV 锁定
 * - UNLOCK: WebDAV 解锁
 *
 * @example
 * ```typescript
 * const methodName = REQUEST_METHOD_MAP[RequestMethod.GET];
 * // methodName = 'get'
 *
 * const methodName2 = REQUEST_METHOD_MAP[RequestMethod.POST];
 * // methodName2 = 'post'
 * ```
 */
export const REQUEST_METHOD_MAP = {
  [RequestMethod.GET]: 'get',
  [RequestMethod.POST]: 'post',
  [RequestMethod.PUT]: 'put',
  [RequestMethod.DELETE]: 'delete',
  [RequestMethod.PATCH]: 'patch',
  [RequestMethod.ALL]: 'all',
  [RequestMethod.OPTIONS]: 'options',
  [RequestMethod.HEAD]: 'head',
  [RequestMethod.SEARCH]: 'search',
  [RequestMethod.PROPFIND]: 'propfind',
  [RequestMethod.PROPPATCH]: 'proppatch',
  [RequestMethod.MKCOL]: 'mkcol',
  [RequestMethod.COPY]: 'copy',
  [RequestMethod.MOVE]: 'move',
  [RequestMethod.LOCK]: 'lock',
  [RequestMethod.UNLOCK]: 'unlock',
} as const satisfies Record<RequestMethod, keyof HttpServer>;

/**
 * RouterMethodFactory（路由方法工厂）
 *
 * 根据请求方法枚举值从 HTTP 服务器获取对应的路由注册方法。
 * 这是 NestJS 路由系统的核心组件，用于将装饰器定义的路由注册到底层 HTTP 框架。
 *
 * 工作原理：
 * 1. 接收 RequestMethod 枚举值
 * 2. 通过映射表找到对应的方法名
 * 3. 从 HTTP 服务器获取该方法
 * 4. 如果方法不存在，回退到 use 方法
 *
 * @example
 * ```typescript
 * const factory = new RouterMethodFactory();
 *
 * // 获取 GET 方法
 * const getMethod = factory.get(httpServer, RequestMethod.GET);
 * // 等同于获取 httpServer.get
 *
 * // 注册路由
 * getMethod.call(httpServer, '/users', (req, res) => {
 *   res.json({ users: [] });
 * });
 * ```
 *
 * @example
 * ```typescript
 * // 在框架内部用于注册控制器路由
 * class RouterExplorer {
 *   private readonly routerMethodFactory = new RouterMethodFactory();
 *
 *   registerRoute(httpServer: HttpServer, path: string, method: RequestMethod, handler: Function) {
 *     const routerMethod = this.routerMethodFactory.get(httpServer, method);
 *
 *     // 注册路由到 HTTP 服务器
 *     routerMethod.call(httpServer, path, handler);
 *   }
 * }
 *
 * // 使用示例
 * const explorer = new RouterExplorer();
 *
 * // 注册 GET /users 路由
 * explorer.registerRoute(httpServer, '/users', RequestMethod.GET, getUsersHandler);
 *
 * // 注册 POST /users 路由
 * explorer.registerRoute(httpServer, '/users', RequestMethod.POST, createUserHandler);
 * ```
 *
 * @example
 * ```typescript
 * // 处理不支持的方法
 * const factory = new RouterMethodFactory();
 *
 * // 如果 HTTP 服务器不支持某个方法，会返回 use 方法作为回退
 * const unknownMethod = factory.get(httpServer, someUnsupportedMethod);
 * // 如果不支持，返回 httpServer.use
 * ```
 */
export class RouterMethodFactory {
  /**
   * 获取指定请求方法对应的路由注册函数
   *
   * @param target - HTTP 服务器实例
   * @param requestMethod - 请求方法枚举值
   * @returns 路由注册函数
   *
   * @example
   * ```typescript
   * const factory = new RouterMethodFactory();
   *
   * // 获取 POST 方法
   * const postMethod = factory.get(expressAdapter, RequestMethod.POST);
   *
   * // 注册 POST 路由
   * postMethod.call(expressAdapter, '/api/data', dataHandler);
   * ```
   */
  public get(target: HttpServer, requestMethod: RequestMethod): Function {
    const methodName = REQUEST_METHOD_MAP[requestMethod];
    const method = target[methodName];

    // 如果方法不存在（某些 HTTP 框架可能不支持所有方法），使用 use 作为回退
    if (!method) {
      return target.use;
    }
    return method;
  }
}
