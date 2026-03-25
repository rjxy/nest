import { CanActivate } from './features/can-activate.interface';
import { NestInterceptor } from './features/nest-interceptor.interface';
import { GlobalPrefixOptions } from './global-prefix-options.interface';
import { HttpServer } from './http/http-server.interface';
import {
  ExceptionFilter,
  INestMicroservice,
  NestHybridApplicationOptions,
  PipeTransform,
} from './index';
import { INestApplicationContext } from './nest-application-context.interface';
import { VersioningOptions } from './version-options.interface';
import { WebSocketAdapter } from './websockets/web-socket-adapter.interface';

/**
 * NestJS 核心应用程序接口
 *
 * 定义 NestJS HTTP 应用程序的核心对象。继承自 INestApplicationContext，
 * 提供了 HTTP 应用程序特有的功能，如中间件、路由前缀、版本控制、微服务连接等。
 *
 * @typeParam TServer - 底层 HTTP 服务器类型（如 Express 或 Fastify）
 *
 * @remarks
 * INestApplication 是 NestJS HTTP 应用程序的主要接口，提供了：
 * - HTTP 服务器管理
 * - 全局中间件和管道配置
 * - CORS 和版本控制
 * - 微服务混合应用支持
 * - 全局异常过滤器、守卫和拦截器
 *
 * @example
 * ```typescript
 * import { NestFactory } from '@nestjs/core';
 * import { AppModule } from './app.module';
 *
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule);
 *
 *   // 配置全局前缀
 *   app.setGlobalPrefix('api');
 *
 *   // 启用 CORS
 *   app.enableCors();
 *
 *   // 启用版本控制
 *   app.enableVersioning({
 *     type: VersioningType.URI,
 *   });
 *
 *   // 注册全局管道
 *   app.useGlobalPipes(new ValidationPipe());
 *
 *   // 启动服务器
 *   await app.listen(3000);
 *
 *   console.log(`应用程序运行在: ${await app.getUrl()}`);
 * }
 * bootstrap();
 * ```
 *
 * @example
 * ```typescript
 * // 混合应用（HTTP + 微服务）
 * const app = await NestFactory.create(AppModule);
 *
 * // 连接 TCP 微服务
 * const microservice = app.connectMicroservice({
 *   transport: Transport.TCP,
 *   options: { port: 3001 },
 * });
 *
 * // 启动所有微服务
 * await app.startAllMicroservices();
 *
 * // 启动 HTTP 服务器
 * await app.listen(3000);
 * ```
 *
 * @publicApi
 */
export interface INestApplication<
  TServer = any,
> extends INestApplicationContext {
  /**
   * 使用中间件
   *
   * 围绕 HTTP 适配器 `adapter.use()` 方法的包装函数。
   * 用于注册全局中间件。
   *
   * @param args - 传递给适配器 use 方法的参数
   * @returns 应用程序实例（支持链式调用）
   *
   * @example
   * ```typescript
   * import * as cors from 'cors';
   * import * as helmet from 'helmet';
   * import * as compression from 'compression';
   *
   * app.use(cors());
   * app.use(helmet());
   * app.use(compression());
   *
   * // 链式调用
   * app.use(cors()).use(helmet()).use(compression());
   * ```
   */
  use(...args: any[]): this;

  /**
   * 启用 CORS（跨域资源共享）
   *
   * @param options - CORS 配置选项
   *
   * @example
   * ```typescript
   * // 使用默认选项
   * app.enableCors();
   *
   * // 详细配置
   * app.enableCors({
   *   origin: ['https://example.com', 'https://app.example.com'],
   *   methods: ['GET', 'POST', 'PUT', 'DELETE'],
   *   credentials: true,
   *   maxAge: 3600,
   * });
   * ```
   */
  enableCors(options?: any): void;

  /**
   * 启用 API 版本控制
   *
   * 默认使用 URI 版本控制方式。
   *
   * @param options - 版本控制选项
   * @returns 应用程序实例（支持链式调用）
   *
   * @example
   * ```typescript
   * import { VersioningType } from '@nestjs/common';
   *
   * // URI 版本控制
   * app.enableVersioning({
   *   type: VersioningType.URI,
   *   defaultVersion: '1',
   * });
   * // 路由: GET /v1/users, GET /v2/users
   *
   * // 请求头版本控制
   * app.enableVersioning({
   *   type: VersioningType.HEADER,
   *   header: 'X-API-Version',
   * });
   * // curl -H "X-API-Version: 1" http://localhost:3000/users
   * ```
   */
  enableVersioning(options?: VersioningOptions): this;

  /**
   * 启动应用程序
   *
   * 开始监听指定端口上的 HTTP 请求。
   *
   * @param port - 端口号或端口字符串
   * @param hostname - 可选的主机名
   * @param callback - 可选的回调函数，在服务器启动后调用
   * @returns Promise，解析为底层 HttpServer 的引用
   *
   * @example
   * ```typescript
   * // 基本用法
   * await app.listen(3000);
   *
   * // 指定主机名
   * await app.listen(3000, '0.0.0.0');
   *
   * // 使用回调
   * await app.listen(3000, () => {
   *   console.log('服务器已启动');
   * });
   *
   * // 使用字符串端口
   * await app.listen(process.env.PORT || '3000');
   * ```
   */
  listen(port: number | string, callback?: () => void): Promise<any>;
  listen(
    port: number | string,
    hostname: string,
    callback?: () => void,
  ): Promise<any>;

  /**
   * 获取应用程序正在监听的 URL
   *
   * 根据操作系统和 IP 版本返回 URL。返回 IPv6 或 IPv4 格式的 IP 地址。
   *
   * @returns Promise，解析为服务器监听的 IP 地址
   *
   * @example
   * ```typescript
   * await app.listen(3000);
   * const url = await app.getUrl();
   * console.log(`应用程序运行在: ${url}`);
   * // 输出: 应用程序运行在: http://[::1]:3000 或 http://127.0.0.1:3000
   * ```
   */
  getUrl(): Promise<string>;

  /**
   * 设置全局路由前缀
   *
   * 为每个 HTTP 路由路径注册前缀。
   *
   * @param prefix - 路由前缀（例如 `/v1/api`）
   * @param options - 全局前缀选项，如排除某些路由
   * @returns 应用程序实例（支持链式调用）
   *
   * @example
   * ```typescript
   * // 基本用法
   * app.setGlobalPrefix('api');
   * // 路由: GET /api/users, POST /api/orders
   *
   * // 排除某些路由
   * app.setGlobalPrefix('api', {
   *   exclude: ['health', 'metrics'],
   * });
   * // GET /health (无前缀)
   * // GET /api/users (有前缀)
   * ```
   */
  setGlobalPrefix(prefix: string, options?: GlobalPrefixOptions): this;

  /**
   * 注册 WebSocket 适配器
   *
   * 用于在网关中使用的 WebSocket 适配器。
   * 当你想要覆盖默认的 `socket.io` 库时使用。
   *
   * @param adapter - WebSocket 适配器实例
   * @returns 应用程序实例（支持链式调用）
   *
   * @example
   * ```typescript
   * import { WsAdapter } from '@nestjs/platform-ws';
   *
   * // 使用原生 ws 库
   * app.useWebSocketAdapter(new WsAdapter(app));
   * ```
   */
  useWebSocketAdapter(adapter: WebSocketAdapter): this;

  /**
   * 连接微服务到 NestApplication 实例
   *
   * 将应用程序转换为混合实例，同时支持 HTTP 和微服务。
   *
   * @typeParam T - 微服务选项类型
   * @param options - 微服务选项对象
   * @param hybridOptions - 混合选项对象
   * @returns 微服务实例
   *
   * @example
   * ```typescript
   * import { Transport } from '@nestjs/microservices';
   *
   * // 连接 TCP 微服务
   * const tcpMicroservice = app.connectMicroservice({
   *   transport: Transport.TCP,
   *   options: { port: 3001 },
   * });
   *
   * // 连接 Redis 微服务
   * const redisMicroservice = app.connectMicroservice({
   *   transport: Transport.REDIS,
   *   options: {
   *     host: 'localhost',
   *     port: 6379,
   *   },
   * });
   *
   * // 启动所有微服务
   * await app.startAllMicroservices();
   * ```
   */
  connectMicroservice<T extends object = any>(
    options: T,
    hybridOptions?: NestHybridApplicationOptions,
  ): INestMicroservice;

  /**
   * 获取所有连接的微服务
   *
   * @returns 连接到 NestApplication 的微服务数组
   *
   * @example
   * ```typescript
   * const microservices = app.getMicroservices();
   * console.log(`已连接 ${microservices.length} 个微服务`);
   * ```
   */
  getMicroservices(): INestMicroservice[];

  /**
   * 获取底层原生 HTTP 服务器
   *
   * @returns 原生 HTTP 服务器实例
   *
   * @example
   * ```typescript
   * const httpServer = app.getHttpServer();
   *
   * // 获取 Express 实例
   * const express = httpServer;
   *
   * // 添加原生中间件
   * httpServer.on('upgrade', (req, socket, head) => {
   *   // 处理 WebSocket 升级
   * });
   * ```
   */
  getHttpServer(): TServer;

  /**
   * 获取底层 HTTP 适配器
   *
   * @returns HTTP 适配器实例
   *
   * @example
   * ```typescript
   * const httpAdapter = app.getHttpAdapter();
   *
   * // 获取适配器实例
   * const expressInstance = httpAdapter.getInstance();
   * ```
   */
  getHttpAdapter(): HttpServer;

  /**
   * 启动所有连接的微服务
   *
   * 异步启动所有通过 `connectMicroservice` 连接的微服务。
   *
   * @returns Promise，在所有微服务启动后解析
   *
   * @example
   * ```typescript
   * // 连接多个微服务后启动
   * app.connectMicroservice({ transport: Transport.TCP });
   * app.connectMicroservice({ transport: Transport.REDIS });
   *
   * await app.startAllMicroservices();
   * console.log('所有微服务已启动');
   * ```
   */
  startAllMicroservices(): Promise<this>;

  /**
   * 注册全局异常过滤器
   *
   * 注册的过滤器将用于每个 HTTP 路由处理程序。
   *
   * @param filters - 异常过滤器实例
   * @returns 应用程序实例（支持链式调用）
   *
   * @example
   * ```typescript
   * app.useGlobalFilters(
   *   new HttpExceptionFilter(),
   *   new AllExceptionsFilter(),
   * );
   * ```
   */
  useGlobalFilters(...filters: ExceptionFilter[]): this;

  /**
   * 注册全局管道
   *
   * 注册的管道将用于每个 HTTP 路由处理程序。
   *
   * @param pipes - 管道实例
   * @returns 应用程序实例（支持链式调用）
   *
   * @example
   * ```typescript
   * import { ValidationPipe, ParseIntPipe } from '@nestjs/common';
   *
   * app.useGlobalPipes(
   *   new ValidationPipe({
   *     whitelist: true,
   *     transform: true,
   *   }),
   * );
   * ```
   */
  useGlobalPipes(...pipes: PipeTransform<any>[]): this;

  /**
   * 注册全局拦截器
   *
   * 注册的拦截器将用于每个 HTTP 路由处理程序。
   *
   * @param interceptors - 拦截器实例
   * @returns 应用程序实例（支持链式调用）
   *
   * @example
   * ```typescript
   * app.useGlobalInterceptors(
   *   new LoggingInterceptor(),
   *   new TransformInterceptor(),
   * );
   * ```
   */
  useGlobalInterceptors(...interceptors: NestInterceptor[]): this;

  /**
   * 注册全局守卫
   *
   * 注册的守卫将用于每个 HTTP 路由处理程序。
   *
   * @param guards - 守卫实例
   * @returns 应用程序实例（支持链式调用）
   *
   * @example
   * ```typescript
   * app.useGlobalGuards(
   *   new AuthGuard(),
   *   new RolesGuard(),
   * );
   * ```
   */
  useGlobalGuards(...guards: CanActivate[]): this;

  /**
   * 终止应用程序
   *
   * 关闭 NestApplication、网关和每个连接的微服务。
   *
   * @returns Promise，在关闭完成后解析
   *
   * @example
   * ```typescript
   * // 优雅关闭
   * process.on('SIGTERM', async () => {
   *   console.log('收到 SIGTERM 信号，正在关闭...');
   *   await app.close();
   *   console.log('应用程序已关闭');
   *   process.exit(0);
   * });
   * ```
   */
  close(): Promise<void>;
}
