import { RequestMethod } from '../../enums';
import { NestApplicationOptions } from '../../interfaces/nest-application-options.interface';
import { VersionValue, VersioningOptions } from '../version-options.interface';

/**
 * 错误处理器类型
 *
 * @description
 * 定义错误处理中间件的函数签名。当请求处理过程中发生错误时，
 * 此类型的处理器会被调用来处理错误。
 *
 * @typeParam TRequest - 请求对象类型，默认为 any
 * @typeParam TResponse - 响应对象类型，默认为 any
 *
 * @param error - 发生的错误对象
 * @param req - HTTP 请求对象
 * @param res - HTTP 响应对象
 * @param next - 可选的下一个中间件函数
 *
 * @example
 * ```typescript
 * // Express 风格的错误处理器
 * const errorHandler: ErrorHandler = (error, req, res, next) => {
 *   console.error('发生错误:', error.message);
 *   res.status(500).json({
 *     message: '服务器内部错误',
 *     error: error.message
 *   });
 * };
 *
 * // Fastify 风格的错误处理器
 * const fastifyErrorHandler: ErrorHandler = (error, request, reply) => {
 *   reply.code(500).send({
 *     statusCode: 500,
 *     message: error.message
 *   });
 * };
 * ```
 *
 * @see RequestHandler
 * @see HttpServer
 * @publicApi
 */
export type ErrorHandler<TRequest = any, TResponse = any> = (
  error: any,
  req: TRequest,
  res: TResponse,
  next?: Function,
) => any;

/**
 * 请求处理器类型
 *
 * @description
 * 定义 HTTP 请求处理中间件的函数签名。这是处理 HTTP 请求的核心类型，
 * 类似于 Express 的 RequestHandler 或 Fastify 的 RouteHandler。
 *
 * @typeParam TRequest - 请求对象类型，默认为 any
 * @typeParam TResponse - 响应对象类型，默认为 any
 *
 * @param req - HTTP 请求对象，包含请求信息（headers、body、params 等）
 * @param res - HTTP 响应对象，用于发送响应
 * @param next - 可选的下一个中间件函数，调用以传递控制权
 *
 * @example
 * ```typescript
 * // 基础请求处理器
 * const handler: RequestHandler = (req, res, next) => {
 *   console.log(`收到请求: ${req.method} ${req.url}`);
 *   next?.();
 * };
 *
 * // 带类型的请求处理器
 * interface CustomRequest {
 *   user?: { id: string; name: string };
 *   body: any;
 *   params: Record<string, string>;
 * }
 *
 * const typedHandler: RequestHandler<CustomRequest, Response> = (req, res) => {
 *   if (req.user) {
 *     res.json({ message: `欢迎, ${req.user.name}` });
 *   } else {
 *     res.status(401).json({ message: '未授权' });
 *   }
 * };
 *
 * // 异步请求处理器
 * const asyncHandler: RequestHandler = async (req, res) => {
 *   const data = await fetchDataFromDatabase();
 *   res.json(data);
 * };
 * ```
 *
 * @see ErrorHandler
 * @see HttpServer
 * @publicApi
 */
export type RequestHandler<TRequest = any, TResponse = any> = (
  req: TRequest,
  res: TResponse,
  next?: Function,
) => any;

/**
 * HTTP 服务器适配器接口
 *
 * @description
 * 定义 NestJS 底层 HTTP 服务器适配器必须实现的接口。这个接口是 NestJS
 * 框架无关设计的核心，允许 NestJS 同时支持 Express、Fastify 等多种
 * HTTP 服务器框架。
 *
 * ## 设计理念
 *
 * NestJS 使用适配器模式来抽象不同的 HTTP 服务器实现。通过实现此接口，
 * 任何 HTTP 服务器框架都可以被集成到 NestJS 中。框架提供了两个官方适配器：
 * - `@nestjs/platform-express`: Express 适配器（默认）
 * - `@nestjs/platform-fastify`: Fastify 适配器
 *
 * ## 使用场景
 *
 * 1. **创建自定义平台适配器**: 为其他 HTTP 框架创建 NestJS 适配器
 * 2. **扩展现有适配器**: 继承并扩展官方适配器的功能
 * 3. **测试**: 创建模拟服务器用于单元测试
 * 4. **理解框架内部**: 了解 NestJS 如何与底层 HTTP 服务器交互
 *
 * @typeParam TRequest - 请求对象类型
 * @typeParam TResponse - 响应对象类型
 * @typeParam ServerInstance - 底层服务器实例类型
 *
 * @example
 * ```typescript
 * import { HttpServer, RequestHandler } from '@nestjs/common/interfaces';
 * import { RequestMethod } from '@nestjs/common';
 *
 * // 示例: 简化的自定义 HTTP 服务器适配器实现
 * class CustomHttpAdapter implements HttpServer {
 *   private readonly app: any;
 *   private httpServer: any;
 *
 *   constructor() {
 *     this.app = createCustomServer();
 *   }
 *
 *   // 注册中间件
 *   use(handler: RequestHandler): any;
 *   use(path: string, handler: RequestHandler): any;
 *   use(pathOrHandler: string | RequestHandler, handler?: RequestHandler) {
 *     if (typeof pathOrHandler === 'string') {
 *       this.app.use(pathOrHandler, handler);
 *     } else {
 *       this.app.use(pathOrHandler);
 *     }
 *   }
 *
 *   // HTTP 方法路由
 *   get(handler: RequestHandler): any;
 *   get(path: string, handler: RequestHandler): any;
 *   get(pathOrHandler: string | RequestHandler, handler?: RequestHandler) {
 *     const [routePath, routeHandler] = this.resolveArgs(pathOrHandler, handler);
 *     this.app.get(routePath, routeHandler);
 *   }
 *
 *   post(handler: RequestHandler): any;
 *   post(path: string, handler: RequestHandler): any;
 *   post(pathOrHandler: string | RequestHandler, handler?: RequestHandler) {
 *     const [routePath, routeHandler] = this.resolveArgs(pathOrHandler, handler);
 *     this.app.post(routePath, routeHandler);
 *   }
 *
 *   // ... 其他 HTTP 方法实现
 *
 *   // 启动服务器
 *   listen(port: number | string, callback?: () => void): any;
 *   listen(port: number | string, hostname: string, callback?: () => void): any;
 *   listen(port: number | string, hostnameOrCallback?: string | (() => void), callback?: () => void) {
 *     const hostname = typeof hostnameOrCallback === 'string' ? hostnameOrCallback : '0.0.0.0';
 *     const cb = typeof hostnameOrCallback === 'function' ? hostnameOrCallback : callback;
 *     this.httpServer = this.app.listen(port, hostname, cb);
 *     return this.httpServer;
 *   }
 *
 *   // 响应方法
 *   reply(response: any, body: any, statusCode?: number) {
 *     if (statusCode) {
 *       response.statusCode = statusCode;
 *     }
 *     response.send(body);
 *   }
 *
 *   status(response: any, statusCode: number) {
 *     response.statusCode = statusCode;
 *     return response;
 *   }
 *
 *   end(response: any, message?: string) {
 *     response.end(message);
 *   }
 *
 *   // 获取服务器实例
 *   getInstance() {
 *     return this.app;
 *   }
 *
 *   getHttpServer() {
 *     return this.httpServer;
 *   }
 *
 *   // 其他方法实现...
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 在 NestJS 应用中使用自定义适配器
 * import { NestFactory } from '@nestjs/core';
 * import { AppModule } from './app.module';
 *
 * async function bootstrap() {
 *   // 使用 Express 适配器（默认）
 *   const app = await NestFactory.create(AppModule);
 *
 *   // 或使用 Fastify 适配器
 *   // const app = await NestFactory.create<NestFastifyApplication>(
 *   //   AppModule,
 *   //   new FastifyAdapter()
 *   // );
 *
 *   // 获取底层 HTTP 服务器实例
 *   const httpServer = app.getHttpServer();
 *
 *   // 获取底层 HTTP 适配器
 *   const httpAdapter = app.getHttpAdapter();
 *
 *   await app.listen(3000);
 * }
 * ```
 *
 * @see RequestHandler
 * @see ErrorHandler
 * @see https://docs.nestjs.com/faq/http-adapter
 * @publicApi
 */
export interface HttpServer<
  TRequest = any,
  TResponse = any,
  ServerInstance = any,
> {
  /**
   * 注册全局中间件
   *
   * @description
   * 为所有路由注册中间件函数。中间件按注册顺序执行。
   *
   * @param handler - 请求处理器或错误处理器
   */
  use(
    handler:
      | RequestHandler<TRequest, TResponse>
      | ErrorHandler<TRequest, TResponse>,
  ): any;

  /**
   * 为特定路径注册中间件
   *
   * @description
   * 为指定路径注册中间件函数。只有匹配该路径的请求才会执行此中间件。
   *
   * @param path - 路由路径
   * @param handler - 请求处理器或错误处理器
   *
   * @example
   * ```typescript
   * // 为 /api 路径注册日志中间件
   * httpServer.use('/api', (req, res, next) => {
   *   console.log(`API 请求: ${req.method} ${req.url}`);
   *   next();
   * });
   * ```
   */
  use(
    path: string,
    handler:
      | RequestHandler<TRequest, TResponse>
      | ErrorHandler<TRequest, TResponse>,
  ): any;

  /**
   * 注册请求体解析中间件
   *
   * @description
   * 配置请求体解析器（如 JSON、URL-encoded 等）。
   * 此方法为可选实现。
   *
   * @param args - 解析器配置参数
   */
  useBodyParser?(...args: any[]): any;

  /**
   * 注册 GET 请求处理器（全局）
   *
   * @param handler - 请求处理函数
   */
  get(handler: RequestHandler<TRequest, TResponse>): any;

  /**
   * 为特定路径注册 GET 请求处理器
   *
   * @param path - 路由路径
   * @param handler - 请求处理函数
   *
   * @example
   * ```typescript
   * httpServer.get('/users', (req, res) => {
   *   res.json([{ id: 1, name: '张三' }]);
   * });
   * ```
   */
  get(path: string, handler: RequestHandler<TRequest, TResponse>): any;

  /**
   * 注册 POST 请求处理器（全局）
   *
   * @param handler - 请求处理函数
   */
  post(handler: RequestHandler<TRequest, TResponse>): any;

  /**
   * 为特定路径注册 POST 请求处理器
   *
   * @param path - 路由路径
   * @param handler - 请求处理函数
   *
   * @example
   * ```typescript
   * httpServer.post('/users', (req, res) => {
   *   const newUser = req.body;
   *   res.status(201).json({ id: 1, ...newUser });
   * });
   * ```
   */
  post(path: string, handler: RequestHandler<TRequest, TResponse>): any;

  /**
   * 注册 HEAD 请求处理器（全局）
   *
   * @param handler - 请求处理函数
   */
  head(handler: RequestHandler<TRequest, TResponse>): any;

  /**
   * 为特定路径注册 HEAD 请求处理器
   *
   * @description
   * HEAD 请求与 GET 类似，但响应不包含请求体，
   * 常用于检查资源是否存在或获取元信息。
   *
   * @param path - 路由路径
   * @param handler - 请求处理函数
   */
  head(path: string, handler: RequestHandler<TRequest, TResponse>): any;

  /**
   * 注册 DELETE 请求处理器（全局）
   *
   * @param handler - 请求处理函数
   */
  delete(handler: RequestHandler<TRequest, TResponse>): any;

  /**
   * 为特定路径注册 DELETE 请求处理器
   *
   * @param path - 路由路径
   * @param handler - 请求处理函数
   *
   * @example
   * ```typescript
   * httpServer.delete('/users/:id', (req, res) => {
   *   const userId = req.params.id;
   *   res.json({ message: `用户 ${userId} 已删除` });
   * });
   * ```
   */
  delete(path: string, handler: RequestHandler<TRequest, TResponse>): any;

  /**
   * 注册 PUT 请求处理器（全局）
   *
   * @param handler - 请求处理函数
   */
  put(handler: RequestHandler<TRequest, TResponse>): any;

  /**
   * 为特定路径注册 PUT 请求处理器
   *
   * @param path - 路由路径
   * @param handler - 请求处理函数
   *
   * @example
   * ```typescript
   * httpServer.put('/users/:id', (req, res) => {
   *   const userId = req.params.id;
   *   const updatedUser = req.body;
   *   res.json({ id: userId, ...updatedUser });
   * });
   * ```
   */
  put(path: string, handler: RequestHandler<TRequest, TResponse>): any;

  /**
   * 注册 PATCH 请求处理器（全局）
   *
   * @param handler - 请求处理函数
   */
  patch(handler: RequestHandler<TRequest, TResponse>): any;

  /**
   * 为特定路径注册 PATCH 请求处理器
   *
   * @description
   * PATCH 用于对资源进行部分更新，与 PUT 的区别是 PUT 通常用于完整替换。
   *
   * @param path - 路由路径
   * @param handler - 请求处理函数
   *
   * @example
   * ```typescript
   * httpServer.patch('/users/:id', (req, res) => {
   *   const userId = req.params.id;
   *   const partialUpdate = req.body;
   *   res.json({ id: userId, ...partialUpdate, updated: true });
   * });
   * ```
   */
  patch(path: string, handler: RequestHandler<TRequest, TResponse>): any;

  /**
   * 注册 PROPFIND 请求处理器（WebDAV）
   *
   * @description
   * WebDAV 协议的 PROPFIND 方法，用于获取资源属性。
   * 此方法为可选实现。
   *
   * @param handler - 请求处理函数
   */
  propfind?(handler: RequestHandler<TRequest, TResponse>): any;

  /**
   * 为特定路径注册 PROPFIND 请求处理器
   *
   * @param path - 路由路径
   * @param handler - 请求处理函数
   */
  propfind?(path: string, handler: RequestHandler<TRequest, TResponse>): any;

  /**
   * 注册 PROPPATCH 请求处理器（WebDAV）
   *
   * @description
   * WebDAV 协议的 PROPPATCH 方法，用于修改资源属性。
   * 此方法为可选实现。
   *
   * @param handler - 请求处理函数
   */
  proppatch?(handler: RequestHandler<TRequest, TResponse>): any;

  /**
   * 为特定路径注册 PROPPATCH 请求处理器
   *
   * @param path - 路由路径
   * @param handler - 请求处理函数
   */
  proppatch?(path: string, handler: RequestHandler<TRequest, TResponse>): any;

  /**
   * 注册 MKCOL 请求处理器（WebDAV）
   *
   * @description
   * WebDAV 协议的 MKCOL 方法，用于创建集合（目录）。
   * 此方法为可选实现。
   *
   * @param handler - 请求处理函数
   */
  mkcol?(handler: RequestHandler<TRequest, TResponse>): any;

  /**
   * 为特定路径注册 MKCOL 请求处理器
   *
   * @param path - 路由路径
   * @param handler - 请求处理函数
   */
  mkcol?(path: string, handler: RequestHandler<TRequest, TResponse>): any;

  /**
   * 注册 COPY 请求处理器（WebDAV）
   *
   * @description
   * WebDAV 协议的 COPY 方法，用于复制资源。
   * 此方法为可选实现。
   *
   * @param handler - 请求处理函数
   */
  copy?(handler: RequestHandler<TRequest, TResponse>): any;

  /**
   * 为特定路径注册 COPY 请求处理器
   *
   * @param path - 路由路径
   * @param handler - 请求处理函数
   */
  copy?(path: string, handler: RequestHandler<TRequest, TResponse>): any;

  /**
   * 注册 MOVE 请求处理器（WebDAV）
   *
   * @description
   * WebDAV 协议的 MOVE 方法，用于移动资源。
   * 此方法为可选实现。
   *
   * @param handler - 请求处理函数
   */
  move?(handler: RequestHandler<TRequest, TResponse>): any;

  /**
   * 为特定路径注册 MOVE 请求处理器
   *
   * @param path - 路由路径
   * @param handler - 请求处理函数
   */
  move?(path: string, handler: RequestHandler<TRequest, TResponse>): any;

  /**
   * 注册 LOCK 请求处理器（WebDAV）
   *
   * @description
   * WebDAV 协议的 LOCK 方法，用于锁定资源以防止其他用户修改。
   * 此方法为可选实现。
   *
   * @param handler - 请求处理函数
   */
  lock?(handler: RequestHandler<TRequest, TResponse>): any;

  /**
   * 为特定路径注册 LOCK 请求处理器
   *
   * @param path - 路由路径
   * @param handler - 请求处理函数
   */
  lock?(path: string, handler: RequestHandler<TRequest, TResponse>): any;

  /**
   * 注册 UNLOCK 请求处理器（WebDAV）
   *
   * @description
   * WebDAV 协议的 UNLOCK 方法，用于解锁资源。
   * 此方法为可选实现。
   *
   * @param handler - 请求处理函数
   */
  unlock?(handler: RequestHandler<TRequest, TResponse>): any;

  /**
   * 为特定路径注册 UNLOCK 请求处理器
   *
   * @param path - 路由路径
   * @param handler - 请求处理函数
   */
  unlock?(path: string, handler: RequestHandler<TRequest, TResponse>): any;

  /**
   * 为特定路径注册处理所有 HTTP 方法的处理器
   *
   * @description
   * 匹配指定路径的所有 HTTP 方法（GET、POST、PUT、DELETE 等）。
   *
   * @param path - 路由路径
   * @param handler - 请求处理函数
   *
   * @example
   * ```typescript
   * httpServer.all('/api/*', (req, res, next) => {
   *   console.log(`API 请求: ${req.method}`);
   *   next();
   * });
   * ```
   */
  all(path: string, handler: RequestHandler<TRequest, TResponse>): any;

  /**
   * 注册处理所有 HTTP 方法的全局处理器
   *
   * @param handler - 请求处理函数
   */
  all(handler: RequestHandler<TRequest, TResponse>): any;

  /**
   * 注册 OPTIONS 请求处理器（全局）
   *
   * @description
   * OPTIONS 请求用于获取服务器支持的 HTTP 方法，
   * 常用于 CORS 预检请求。
   *
   * @param handler - 请求处理函数
   */
  options(handler: RequestHandler<TRequest, TResponse>): any;

  /**
   * 为特定路径注册 OPTIONS 请求处理器
   *
   * @param path - 路由路径
   * @param handler - 请求处理函数
   */
  options(path: string, handler: RequestHandler<TRequest, TResponse>): any;

  /**
   * 注册 SEARCH 请求处理器（全局）
   *
   * @description
   * SEARCH 方法用于执行服务器端搜索操作，是 WebDAV 扩展方法之一。
   * 此方法为可选实现。
   *
   * @param handler - 请求处理函数
   */
  search?(handler: RequestHandler<TRequest, TResponse>): any;

  /**
   * 为特定路径注册 SEARCH 请求处理器
   *
   * @param path - 路由路径
   * @param handler - 请求处理函数
   */
  search?(path: string, handler: RequestHandler<TRequest, TResponse>): any;

  /**
   * 启动 HTTP 服务器监听
   *
   * @param port - 监听端口号
   * @param callback - 服务器启动成功后的回调函数
   *
   * @example
   * ```typescript
   * httpServer.listen(3000, () => {
   *   console.log('服务器已启动，端口: 3000');
   * });
   * ```
   */
  listen(port: number | string, callback?: () => void): any;

  /**
   * 启动 HTTP 服务器监听（指定主机名）
   *
   * @param port - 监听端口号
   * @param hostname - 监听主机名
   * @param callback - 服务器启动成功后的回调函数
   *
   * @example
   * ```typescript
   * httpServer.listen(3000, '0.0.0.0', () => {
   *   console.log('服务器已启动，监听所有网络接口');
   * });
   * ```
   */
  listen(port: number | string, hostname: string, callback?: () => void): any;

  /**
   * 发送响应
   *
   * @description
   * 向客户端发送响应体，可选择设置状态码。
   *
   * @param response - 响应对象
   * @param body - 响应体内容
   * @param statusCode - 可选的 HTTP 状态码
   *
   * @example
   * ```typescript
   * httpServer.reply(res, { message: '成功' }, 200);
   * httpServer.reply(res, '纯文本响应');
   * ```
   */
  reply(response: any, body: any, statusCode?: number): any;

  /**
   * 设置响应状态码
   *
   * @param response - 响应对象
   * @param statusCode - HTTP 状态码
   *
   * @example
   * ```typescript
   * httpServer.status(res, 201);  // 设置为 201 Created
   * ```
   */
  status(response: any, statusCode: number): any;

  /**
   * 结束响应
   *
   * @description
   * 结束 HTTP 响应，可选择发送最终消息。
   *
   * @param response - 响应对象
   * @param message - 可选的结束消息
   *
   * @example
   * ```typescript
   * httpServer.end(res);
   * httpServer.end(res, 'Goodbye');
   * ```
   */
  end(response: any, message?: string): any;

  /**
   * 渲染视图模板
   *
   * @description
   * 使用模板引擎渲染视图并发送响应。
   *
   * @param response - 响应对象
   * @param view - 视图模板名称
   * @param options - 传递给模板的数据选项
   *
   * @example
   * ```typescript
   * httpServer.render(res, 'index', {
   *   title: '首页',
   *   user: { name: '张三' }
   * });
   * ```
   */
  render(response: any, view: string, options: any): any;

  /**
   * 执行重定向
   *
   * @description
   * 将客户端重定向到指定 URL。
   *
   * @param response - 响应对象
   * @param statusCode - 重定向状态码（301、302、307 等）
   * @param url - 重定向目标 URL
   *
   * @example
   * ```typescript
   * httpServer.redirect(res, 302, '/login');
   * httpServer.redirect(res, 301, 'https://new-domain.com');
   * ```
   */
  redirect(response: any, statusCode: number, url: string): any;

  /**
   * 检查响应头是否已发送
   *
   * @description
   * 判断响应头是否已经发送到客户端。一旦响应头发送，
   * 就不能再修改状态码或响应头。
   *
   * @param response - 响应对象
   * @returns 如果响应头已发送则返回 true
   *
   * @example
   * ```typescript
   * if (!httpServer.isHeadersSent(res)) {
   *   httpServer.setHeader(res, 'X-Custom-Header', 'value');
   * }
   * ```
   */
  isHeadersSent(response: any): boolean;

  /**
   * 设置响应头
   *
   * @param response - 响应对象
   * @param name - 响应头名称
   * @param value - 响应头值
   *
   * @example
   * ```typescript
   * httpServer.setHeader(res, 'Content-Type', 'application/json');
   * httpServer.setHeader(res, 'X-Request-Id', 'abc123');
   * ```
   */
  setHeader(response: any, name: string, value: string): any;

  /**
   * 设置全局错误处理器
   *
   * @description
   * 注册全局或特定前缀的错误处理函数。
   * 此方法为可选实现。
   *
   * @param handler - 错误处理函数
   * @param prefix - 可选的路由前缀
   */
  setErrorHandler?(handler: Function, prefix?: string): any;

  /**
   * 设置 404 处理器
   *
   * @description
   * 注册处理未找到路由的处理函数。
   * 此方法为可选实现。
   *
   * @param handler - 未找到处理函数
   * @param prefix - 可选的路由前缀
   */
  setNotFoundHandler?(handler: Function, prefix?: string): any;

  /**
   * 配置静态资源服务
   *
   * @description
   * 设置静态文件服务，用于提供静态资源（HTML、CSS、JS、图片等）。
   * 此方法为可选实现。
   *
   * @param args - 静态资源配置参数
   *
   * @example
   * ```typescript
   * httpServer.useStaticAssets?.('public');
   * httpServer.useStaticAssets?.('uploads', { prefix: '/files' });
   * ```
   */
  useStaticAssets?(...args: any[]): this;

  /**
   * 设置视图模板基础目录
   *
   * @description
   * 配置模板引擎查找视图文件的目录路径。
   * 此方法为可选实现。
   *
   * @param path - 视图目录路径或路径数组
   *
   * @example
   * ```typescript
   * httpServer.setBaseViewsDir?.('views');
   * httpServer.setBaseViewsDir?.(['views', 'templates']);
   * ```
   */
  setBaseViewsDir?(path: string | string[]): this;

  /**
   * 设置视图模板引擎
   *
   * @description
   * 配置用于渲染视图的模板引擎（如 EJS、Handlebars、Pug 等）。
   * 此方法为可选实现。
   *
   * @param engineOrOptions - 模板引擎名称或配置选项
   *
   * @example
   * ```typescript
   * httpServer.setViewEngine?.('ejs');
   * httpServer.setViewEngine?.('hbs');
   * ```
   */
  setViewEngine?(engineOrOptions: any): this;

  /**
   * 创建中间件工厂函数
   *
   * @description
   * 根据请求方法创建中间件注册函数。这是 NestJS 内部用于
   * 注册路由处理器的核心方法。
   *
   * @param method - HTTP 请求方法
   * @returns 返回中间件注册函数或其 Promise
   *
   * @example
   * ```typescript
   * const getFactory = httpServer.createMiddlewareFactory(RequestMethod.GET);
   * getFactory('/users', userHandler);
   * ```
   */
  createMiddlewareFactory(
    method: RequestMethod,
  ):
    | ((path: string, callback: Function) => any)
    | Promise<(path: string, callback: Function) => any>;

  /**
   * 获取请求主机名
   *
   * @description
   * 从请求对象中提取主机名。此方法为可选实现。
   *
   * @param request - 请求对象
   * @returns 请求的主机名
   */
  getRequestHostname?(request: TRequest): string;

  /**
   * 获取请求方法
   *
   * @description
   * 从请求对象中提取 HTTP 方法。此方法为可选实现。
   *
   * @param request - 请求对象
   * @returns 请求的 HTTP 方法（GET、POST 等）
   */
  getRequestMethod?(request: TRequest): string;

  /**
   * 获取请求 URL
   *
   * @description
   * 从请求对象中提取请求 URL。此方法为可选实现。
   *
   * @param request - 请求对象
   * @returns 请求的 URL
   */
  getRequestUrl?(request: TRequest): string;

  /**
   * 获取底层服务器框架实例
   *
   * @description
   * 返回底层 HTTP 服务器框架的应用实例（如 Express app 或 Fastify instance）。
   *
   * @returns 服务器框架实例
   *
   * @example
   * ```typescript
   * const expressApp = httpServer.getInstance();
   * // 直接使用 Express API
   * expressApp.set('trust proxy', true);
   * ```
   */
  getInstance(): ServerInstance;

  /**
   * 注册解析器中间件
   *
   * @description
   * 注册请求体解析中间件（JSON、URL-encoded 等）。
   *
   * @param args - 解析器配置参数
   */
  registerParserMiddleware(...args: any[]): any;

  /**
   * 启用 CORS
   *
   * @description
   * 配置跨域资源共享（CORS）选项。
   *
   * @param options - CORS 配置选项
   *
   * @example
   * ```typescript
   * httpServer.enableCors({
   *   origin: 'https://example.com',
   *   methods: ['GET', 'POST'],
   *   credentials: true
   * });
   * ```
   */
  enableCors(options: any): any;

  /**
   * 获取 HTTP 服务器实例
   *
   * @description
   * 返回底层的 Node.js HTTP/HTTPS 服务器实例。
   *
   * @returns Node.js HTTP 服务器实例
   *
   * @example
   * ```typescript
   * const server = httpServer.getHttpServer();
   * // 获取服务器地址
   * const address = server.address();
   * ```
   */
  getHttpServer(): any;

  /**
   * 初始化 HTTP 服务器
   *
   * @description
   * 使用给定选项初始化 HTTP 服务器。在 NestJS 应用启动时调用。
   *
   * @param options - NestJS 应用配置选项
   */
  initHttpServer(options: NestApplicationOptions): void;

  /**
   * 关闭服务器
   *
   * @description
   * 优雅关闭 HTTP 服务器，停止接受新连接。
   *
   * @example
   * ```typescript
   * await httpServer.close();
   * console.log('服务器已关闭');
   * ```
   */
  close(): any;

  /**
   * 获取服务器类型
   *
   * @description
   * 返回 HTTP 服务器适配器的类型标识。
   *
   * @returns 服务器类型字符串（如 'express'、'fastify'）
   *
   * @example
   * ```typescript
   * const type = httpServer.getType();
   * console.log(`使用的 HTTP 适配器: ${type}`);
   * ```
   */
  getType(): string;

  /**
   * 异步初始化
   *
   * @description
   * 执行异步初始化操作。某些适配器（如 Fastify）需要异步初始化。
   * 此方法为可选实现。
   */
  init?(): Promise<void>;

  /**
   * 应用版本过滤器
   *
   * @description
   * 为路由处理器应用 API 版本过滤逻辑。根据请求的版本信息
   * 决定是否执行该处理器。
   *
   * @param handler - 路由处理函数
   * @param version - 版本值
   * @param versioningOptions - 版本控制配置选项
   * @returns 返回包装后的版本感知处理函数
   *
   * @example
   * ```typescript
   * const versionedHandler = httpServer.applyVersionFilter(
   *   originalHandler,
   *   '1',
   *   { type: VersioningType.URI }
   * );
   * ```
   */
  applyVersionFilter(
    handler: Function,
    version: VersionValue,
    versioningOptions: VersioningOptions,
  ): (req: TRequest, res: TResponse, next: () => void) => Function;

  /**
   * 规范化路径
   *
   * @description
   * 统一处理路由路径格式，确保路径格式一致性。
   * 此方法为可选实现。
   *
   * @param path - 原始路径
   * @returns 规范化后的路径
   *
   * @example
   * ```typescript
   * const normalizedPath = httpServer.normalizePath?.('users//list');
   * // 返回: '/users/list'
   * ```
   */
  normalizePath?(path: string): string;
}
