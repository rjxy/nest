/**
 * NestJS 应用程序
 *
 * NestApplication 是 NestJS Web 应用的核心类，继承自 NestApplicationContext。
 * 它在应用上下文的基础上添加了 HTTP 服务器功能，是创建 Web 应用的主要入口。
 *
 * **核心能力：**
 *
 * 1. **HTTP 服务器管理**
 *    - 启动和关闭 HTTP 服务器
 *    - 支持 Express、Fastify 等多种 HTTP 适配器
 *    - CORS 配置
 *    - 静态资源服务
 *
 * 2. **中间件系统**
 *    - 注册全局中间件
 *    - Body 解析器配置
 *
 * 3. **增强器配置**
 *    - 全局 Guards（守卫）
 *    - 全局 Pipes（管道）
 *    - 全局 Interceptors（拦截器）
 *    - 全局 Filters（过滤器）
 *
 * 4. **微服务支持**
 *    - 连接微服务传输层
 *    - 混合应用支持
 *
 * @example
 * ```typescript
 * // 基本使用
 * import { NestFactory } from '@nestjs/core';
 * import { AppModule } from './app.module';
 *
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule);
 *
 *   // 设置全局前缀
 *   app.setGlobalPrefix('api');
 *
 *   // 启用 CORS
 *   app.enableCors({
 *     origin: 'http://localhost:3000',
 *     credentials: true,
 *   });
 *
 *   // 配置全局管道
 *   app.useGlobalPipes(new ValidationPipe({
 *     whitelist: true,
 *     transform: true,
 *   }));
 *
 *   // 启动服务器
 *   await app.listen(3000);
 *   console.log(`Application is running on: ${await app.getUrl()}`);
 * }
 * bootstrap();
 * ```
 *
 * @example
 * ```typescript
 * // 使用 Fastify 适配器
 * import { NestFactory } from '@nestjs/core';
 * import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
 *
 * const app = await NestFactory.create<NestFastifyApplication>(
 *   AppModule,
 *   new FastifyAdapter()
 * );
 *
 * // Fastify 特有的配置
 * await app.listen(3000, '0.0.0.0');
 * ```
 *
 * @example
 * ```typescript
 * // 混合应用（HTTP + 微服务）
 * const app = await NestFactory.create(AppModule);
 *
 * // 连接微服务
 * app.connectMicroservice({
 *   transport: Transport.REDIS,
 *   options: { url: 'redis://localhost:6379' },
 * });
 *
 * // 启动所有微服务
 * await app.startAllMicroservices();
 *
 * // 启动 HTTP 服务器
 * await app.listen(3000);
 * ```
 *
 * @module NestApplication
 * @publicApi
 */
import {
  CanActivate,
  ExceptionFilter,
  HttpServer,
  INestApplication,
  INestMicroservice,
  NestHybridApplicationOptions,
  NestInterceptor,
  PipeTransform,
  VersioningOptions,
  VersioningType,
  WebSocketAdapter,
} from '@nestjs/common';
import {
  GlobalPrefixOptions,
  NestApplicationOptions,
} from '@nestjs/common/interfaces';
import { Logger } from '@nestjs/common/services/logger.service';
import { loadPackage } from '@nestjs/common/utils/load-package.util';
import {
  addLeadingSlash,
  isFunction,
  isObject,
  isString,
} from '@nestjs/common/utils/shared.utils';
import { iterate } from 'iterare';
import { platform } from 'os';
import { AbstractHttpAdapter } from './adapters';
import { ApplicationConfig } from './application-config';
import { MESSAGES } from './constants';
import { optionalRequire } from './helpers/optional-require';
import { NestContainer } from './injector/container';
import { Injector } from './injector/injector';
import { GraphInspector } from './inspector/graph-inspector';
import { MiddlewareContainer } from './middleware/container';
import { MiddlewareModule } from './middleware/middleware-module';
import { mapToExcludeRoute } from './middleware/utils';
import { NestApplicationContext } from './nest-application-context';
import { Resolver } from './router/interfaces/resolver.interface';
import { RoutesResolver } from './router/routes-resolver';

// 可选加载 WebSocket 和微服务模块
const { SocketModule } = optionalRequire(
  '@nestjs/websockets/socket-module',
  () => require('@nestjs/websockets/socket-module'),
);
const { MicroservicesModule } = optionalRequire(
  '@nestjs/microservices/microservices-module',
  () => require('@nestjs/microservices/microservices-module'),
);

/**
 * NestJS Web 应用类
 *
 * 这是创建 HTTP Web 应用的核心类，提供了完整的 Web 服务器功能。
 *
 * **架构说明：**
 *
 * ```
 * ┌─────────────────────────────────────────────┐
 * │              NestApplication                │
 * │  ┌───────────────────────────────────────┐  │
 * │  │        HTTP Adapter (Express)         │  │
 * │  │  ┌─────────────────────────────────┐  │  │
 * │  │  │         Middleware              │  │  │
 * │  │  ├─────────────────────────────────┤  │  │
 * │  │  │          Guards                 │  │  │
 * │  │  ├─────────────────────────────────┤  │  │
 * │  │  │        Interceptors             │  │  │
 * │  │  ├─────────────────────────────────┤  │  │
 * │  │  │           Pipes                 │  │  │
 * │  │  ├─────────────────────────────────┤  │  │
 * │  │  │      Route Handler              │  │  │
 * │  │  ├─────────────────────────────────┤  │  │
 * │  │  │    Exception Filters            │  │  │
 * │  │  └─────────────────────────────────┘  │  │
 * │  └───────────────────────────────────────┘  │
 * └─────────────────────────────────────────────┘
 * ```
 *
 * @publicApi
 */
export class NestApplication
  extends NestApplicationContext<NestApplicationOptions>
  implements INestApplication
{
  /** 应用日志实例 */
  protected readonly logger = new Logger(NestApplication.name, {
    timestamp: true,
  });

  /** 中间件模块 */
  private readonly middlewareModule: MiddlewareModule;

  /** 中间件容器 */
  private readonly middlewareContainer = new MiddlewareContainer(
    this.container,
  );

  /** 微服务模块（可选） */
  private readonly microservicesModule =
    MicroservicesModule && new MicroservicesModule();

  /** WebSocket 模块（可选） */
  private readonly socketModule = SocketModule && new SocketModule();

  /** 路由解析器 */
  private readonly routesResolver: Resolver;

  /** 已连接的微服务实例数组 */
  private readonly microservices: any[] = [];

  /** HTTP 服务器实例 */
  private httpServer: any;

  /** 标记服务器是否正在监听 */
  private isListening = false;

  /**
   * 创建 NestApplication 实例
   *
   * @param container - 依赖注入容器
   * @param httpAdapter - HTTP 服务器适配器
   * @param config - 应用配置
   * @param graphInspector - 依赖图检查器
   * @param appOptions - 应用选项
   */
  constructor(
    container: NestContainer,
    private readonly httpAdapter: HttpServer,
    private readonly config: ApplicationConfig,
    private readonly graphInspector: GraphInspector,
    appOptions: NestApplicationOptions = {},
  ) {
    super(container, appOptions);

    this.selectContextModule();
    this.registerHttpServer();
    this.injector = new Injector({
      preview: this.appOptions.preview!,
      instanceDecorator: appOptions.instrument?.instanceDecorator,
    });
    this.middlewareModule = new MiddlewareModule();
    this.routesResolver = new RoutesResolver(
      this.container,
      this.config,
      this.injector,
      this.graphInspector,
    );
  }

  /**
   * 释放资源
   *
   * 关闭 WebSocket、微服务和 HTTP 适配器。
   *
   * @protected
   */
  protected async dispose(): Promise<void> {
    // 关闭 WebSocket 模块
    this.socketModule && (await this.socketModule.close());
    // 关闭微服务模块
    this.microservicesModule && (await this.microservicesModule.close());
    // 关闭 HTTP 适配器
    this.httpAdapter && (await this.httpAdapter.close());

    // 关闭所有已连接的微服务
    await Promise.all(
      iterate(this.microservices).map(async microservice => {
        microservice.setIsTerminated(true);
        await microservice.close();
      }),
    );
  }

  /**
   * 获取 HTTP 适配器
   *
   * @returns HTTP 适配器实例
   *
   * @example
   * ```typescript
   * const httpAdapter = app.getHttpAdapter();
   *
   * // Express 特有的操作
   * const expressApp = httpAdapter.getInstance();
   * expressApp.set('trust proxy', true);
   * ```
   */
  public getHttpAdapter(): AbstractHttpAdapter {
    return this.httpAdapter as AbstractHttpAdapter;
  }

  /**
   * 注册 HTTP 服务器
   *
   * 创建并注册底层 HTTP 服务器实例。
   */
  public registerHttpServer() {
    this.httpServer = this.createServer();
  }

  /**
   * 获取底层 HTTP 服务器
   *
   * 返回原生的 HTTP 服务器实例（如 Node.js 的 http.Server）。
   *
   * @returns 底层 HTTP 服务器
   *
   * @example
   * ```typescript
   * const server = app.getUnderlyingHttpServer();
   *
   * // 配置 Socket.IO
   * const io = new Server(server);
   * ```
   */
  public getUnderlyingHttpServer<T>(): T {
    return this.httpAdapter.getHttpServer();
  }

  /**
   * 应用配置选项
   *
   * 根据应用选项启用 CORS 等功能。
   */
  public applyOptions() {
    if (!this.appOptions || !this.appOptions.cors) {
      return undefined;
    }
    const passCustomOptions =
      isObject(this.appOptions.cors) || isFunction(this.appOptions.cors);
    if (!passCustomOptions) {
      return this.enableCors();
    }
    return this.enableCors(this.appOptions.cors);
  }

  /**
   * 创建 HTTP 服务器
   *
   * @returns HTTP 服务器实例
   */
  public createServer<T = any>(): T {
    this.httpAdapter.initHttpServer(this.appOptions);
    return this.httpAdapter.getHttpServer() as T;
  }

  /**
   * 注册模块
   *
   * 注册 WebSocket、微服务和中间件模块。
   */
  public async registerModules() {
    this.registerWsModule();

    if (this.microservicesModule) {
      this.microservicesModule.register(
        this.container,
        this.graphInspector,
        this.config,
        this.appOptions,
      );
      this.microservicesModule.setupClients(this.container);
    }

    await this.middlewareModule.register(
      this.middlewareContainer,
      this.container,
      this.config,
      this.injector,
      this.httpAdapter,
      this.graphInspector,
      this.appOptions,
    );
  }

  /**
   * 注册 WebSocket 模块
   */
  public registerWsModule() {
    if (!this.socketModule) {
      return;
    }
    this.socketModule.register(
      this.container,
      this.config,
      this.graphInspector,
      this.appOptions,
      this.httpServer,
    );
  }

  /**
   * 初始化应用
   *
   * 执行完整的应用初始化流程：
   * 1. 应用配置选项
   * 2. 初始化 HTTP 适配器
   * 3. 注册 Body 解析器中间件
   * 4. 注册模块
   * 5. 注册路由
   * 6. 调用生命周期钩子
   *
   * @returns 当前实例
   *
   * @example
   * ```typescript
   * const app = await NestFactory.create(AppModule);
   *
   * // 手动初始化（通常由 listen() 自动调用）
   * await app.init();
   * ```
   */
  public async init(): Promise<this> {
    if (this.isInitialized) {
      return this;
    }

    this.applyOptions();
    await this.httpAdapter?.init?.();

    // 注册 Body 解析器中间件（除非明确禁用）
    const useBodyParser =
      this.appOptions && this.appOptions.bodyParser !== false;
    useBodyParser && this.registerParserMiddleware();

    await this.registerModules();
    await this.registerRouter();
    await this.callInitHook();
    await this.registerRouterHooks();
    await this.callBootstrapHook();

    this.isInitialized = true;
    this.logger.log(MESSAGES.APPLICATION_READY);
    return this;
  }

  /**
   * 注册 Body 解析器中间件
   *
   * 注册 JSON 和 URL 编码的 Body 解析器。
   */
  public registerParserMiddleware() {
    const prefix = this.config.getGlobalPrefix();
    const rawBody = !!this.appOptions?.rawBody;
    this.httpAdapter.registerParserMiddleware(prefix, rawBody);
  }

  /**
   * 注册路由
   *
   * 注册中间件并解析所有控制器路由。
   */
  public async registerRouter() {
    await this.registerMiddleware(this.httpAdapter);

    const prefix = this.config.getGlobalPrefix();
    const basePath = addLeadingSlash(prefix);
    this.routesResolver.resolve(this.httpAdapter, basePath);
  }

  /**
   * 注册路由钩子
   *
   * 注册 404 处理器和全局异常处理器。
   */
  public async registerRouterHooks() {
    this.routesResolver.registerNotFoundHandler();
    this.routesResolver.registerExceptionHandler();
  }

  /**
   * 连接微服务
   *
   * 将微服务传输层连接到当前应用，创建混合应用。
   *
   * @param microserviceOptions - 微服务配置选项
   * @param hybridAppOptions - 混合应用选项
   * @returns 微服务实例
   *
   * @example
   * ```typescript
   * import { Transport } from '@nestjs/microservices';
   *
   * const app = await NestFactory.create(AppModule);
   *
   * // 连接 Redis 微服务
   * app.connectMicroservice({
   *   transport: Transport.REDIS,
   *   options: {
   *     host: 'localhost',
   *     port: 6379,
   *   },
   * });
   *
   * // 连接 MQTT 微服务
   * app.connectMicroservice({
   *   transport: Transport.MQTT,
   *   options: {
   *     url: 'mqtt://localhost:1883',
   *   },
   * });
   *
   * // 启动所有微服务
   * await app.startAllMicroservices();
   * await app.listen(3000);
   * ```
   *
   * @example
   * ```typescript
   * // 继承主应用配置
   * app.connectMicroservice(
   *   { transport: Transport.TCP },
   *   { inheritAppConfig: true }
   * );
   * ```
   */
  public connectMicroservice<T extends object>(
    microserviceOptions: T,
    hybridAppOptions: NestHybridApplicationOptions = {},
  ): INestMicroservice {
    const { NestMicroservice } = loadPackage(
      '@nestjs/microservices',
      'NestFactory',
      () => require('@nestjs/microservices'),
    );
    const { inheritAppConfig } = hybridAppOptions;
    const applicationConfig = inheritAppConfig
      ? this.config
      : new ApplicationConfig();

    const instance = new NestMicroservice(
      this.container,
      microserviceOptions,
      this.graphInspector,
      applicationConfig,
    );

    if (!hybridAppOptions.deferInitialization) {
      instance.registerListeners();
      instance.setIsInitialized(true);
      instance.setIsInitHookCalled(true);
    }

    this.microservices.push(instance);
    return instance;
  }

  /**
   * 获取所有已连接的微服务
   *
   * @returns 微服务实例数组
   */
  public getMicroservices(): INestMicroservice[] {
    return this.microservices;
  }

  /**
   * 获取 HTTP 服务器实例
   *
   * @returns HTTP 服务器实例
   */
  public getHttpServer() {
    return this.httpServer;
  }

  /**
   * 启动所有微服务
   *
   * 启动所有通过 connectMicroservice() 连接的微服务。
   *
   * @returns 当前实例
   *
   * @example
   * ```typescript
   * const app = await NestFactory.create(AppModule);
   *
   * app.connectMicroservice({ transport: Transport.TCP });
   * app.connectMicroservice({ transport: Transport.REDIS });
   *
   * // 启动所有微服务
   * await app.startAllMicroservices();
   *
   * // 然后启动 HTTP 服务器
   * await app.listen(3000);
   * ```
   */
  public async startAllMicroservices(): Promise<this> {
    this.assertNotInPreviewMode('startAllMicroservices');
    await Promise.all(this.microservices.map(msvc => msvc.listen()));
    return this;
  }

  /**
   * 使用中间件
   *
   * 注册全局中间件函数。
   *
   * @param args - 中间件参数
   * @returns 当前实例
   *
   * @example
   * ```typescript
   * // 使用中间件函数
   * app.use((req, res, next) => {
   *   console.log('Request received');
   *   next();
   * });
   *
   * // 使用 helmet 中间件
   * import helmet from 'helmet';
   * app.use(helmet());
   *
   * // 带路径前缀的中间件
   * app.use('/api', cors());
   * ```
   */
  public use(...args: [any, any?]): this {
    this.httpAdapter.use(...args);
    return this;
  }

  /**
   * 使用 Body 解析器
   *
   * 配置特定的 Body 解析器中间件。
   *
   * @param args - 解析器类型和选项
   * @returns 当前实例
   *
   * @example
   * ```typescript
   * // 配置 JSON 解析器，增加大小限制
   * app.useBodyParser('json', { limit: '50mb' });
   *
   * // 配置 URL 编码解析器
   * app.useBodyParser('urlencoded', { extended: true });
   * ```
   */
  public useBodyParser(...args: [any, any?]): this {
    if (!('useBodyParser' in this.httpAdapter)) {
      this.logger.warn('Your HTTP Adapter does not support `.useBodyParser`.');
      return this;
    }

    const [parserType, ...otherArgs] = args;
    const rawBody = !!this.appOptions.rawBody;

    this.httpAdapter.useBodyParser?.(...[parserType, rawBody, ...otherArgs]);

    return this;
  }

  /**
   * 启用 CORS
   *
   * 启用跨域资源共享（CORS）支持。
   *
   * @param options - CORS 配置选项
   *
   * @example
   * ```typescript
   * // 启用默认 CORS
   * app.enableCors();
   *
   * // 自定义 CORS 配置
   * app.enableCors({
   *   origin: ['http://localhost:3000', 'https://example.com'],
   *   methods: ['GET', 'POST', 'PUT', 'DELETE'],
   *   credentials: true,
   *   allowedHeaders: ['Content-Type', 'Authorization'],
   * });
   *
   * // 动态 origin
   * app.enableCors({
   *   origin: (origin, callback) => {
   *     if (!origin || whitelist.includes(origin)) {
   *       callback(null, true);
   *     } else {
   *       callback(new Error('Not allowed by CORS'));
   *     }
   *   },
   * });
   * ```
   */
  public enableCors(options?: any): void {
    this.httpAdapter.enableCors(options);
  }

  /**
   * 启用 API 版本控制
   *
   * 为应用启用 API 版本控制功能。
   *
   * @param options - 版本控制选项
   * @returns 当前实例
   *
   * @example
   * ```typescript
   * // URI 版本控制（默认）
   * // 访问: /v1/users, /v2/users
   * app.enableVersioning({
   *   type: VersioningType.URI,
   * });
   *
   * // Header 版本控制
   * // 通过 X-API-Version 头指定版本
   * app.enableVersioning({
   *   type: VersioningType.HEADER,
   *   header: 'X-API-Version',
   * });
   *
   * // Media Type 版本控制
   * // Accept: application/json;v=1
   * app.enableVersioning({
   *   type: VersioningType.MEDIA_TYPE,
   *   key: 'v=',
   * });
   *
   * // 设置默认版本
   * app.enableVersioning({
   *   type: VersioningType.URI,
   *   defaultVersion: '1',
   * });
   * ```
   */
  public enableVersioning(
    options: VersioningOptions = { type: VersioningType.URI },
  ): this {
    this.config.enableVersioning(options);
    return this;
  }

  /**
   * 监听指定端口
   *
   * 启动 HTTP 服务器并监听传入连接。
   *
   * @param port - 端口号或命名管道
   * @param hostname - 可选的主机名
   * @returns Promise，解析后返回 HTTP 服务器
   *
   * @example
   * ```typescript
   * // 监听端口 3000
   * await app.listen(3000);
   *
   * // 监听所有网络接口
   * await app.listen(3000, '0.0.0.0');
   *
   * // 使用回调
   * await app.listen(3000, () => {
   *   console.log('Server is running');
   * });
   *
   * // 使用环境变量
   * await app.listen(process.env.PORT || 3000);
   * ```
   */
  public async listen(port: number | string): Promise<any>;
  public async listen(port: number | string, hostname: string): Promise<any>;
  public async listen(port: number | string, ...args: any[]): Promise<any> {
    this.assertNotInPreviewMode('listen');

    // 确保应用已初始化
    if (!this.isInitialized) {
      await this.init();
    }

    const httpAdapterHost = this.container.getHttpAdapterHostRef();
    return new Promise((resolve, reject) => {
      const errorHandler = (e: any) => {
        this.logger.error(e?.toString?.());
        reject(e);
      };
      this.httpServer.once('error', errorHandler);

      const isCallbackInOriginalArgs = isFunction(args[args.length - 1]);
      const listenFnArgs = isCallbackInOriginalArgs
        ? args.slice(0, args.length - 1)
        : args;

      this.httpAdapter.listen(
        port,
        ...listenFnArgs,
        (...originalCallbackArgs: unknown[]) => {
          // 自动刷新日志（除非明确禁用）
          if (this.appOptions?.autoFlushLogs ?? true) {
            this.flushLogs();
          }
          if (originalCallbackArgs[0] instanceof Error) {
            return reject(originalCallbackArgs[0]);
          }

          const address = this.httpServer.address();
          if (address) {
            this.httpServer.removeListener('error', errorHandler);
            this.isListening = true;

            httpAdapterHost.listening = true;
            resolve(this.httpServer);
          }
          if (isCallbackInOriginalArgs) {
            args[args.length - 1](...originalCallbackArgs);
          }
        },
      );
    });
  }

  /**
   * 获取应用 URL
   *
   * 返回应用正在监听的 URL。必须在 listen() 之后调用。
   *
   * @returns Promise 解析后的 URL 字符串
   *
   * @example
   * ```typescript
   * await app.listen(3000);
   * const url = await app.getUrl();
   * console.log(`Application is running on: ${url}`);
   * // 输出: Application is running on: http://127.0.0.1:3000
   * ```
   */
  public async getUrl(): Promise<string> {
    return new Promise((resolve, reject) => {
      if (!this.isListening) {
        this.logger.error(MESSAGES.CALL_LISTEN_FIRST);
        reject(MESSAGES.CALL_LISTEN_FIRST);
        return;
      }
      const address = this.httpServer.address();
      resolve(this.formatAddress(address));
    });
  }

  /**
   * 格式化地址
   *
   * 将服务器地址格式化为 URL 字符串。
   *
   * @param address - 服务器地址
   * @returns 格式化的 URL 字符串
   * @private
   */
  private formatAddress(address: any): string {
    if (isString(address)) {
      // Unix 套接字
      if (platform() === 'win32') {
        return address;
      }
      const basePath = encodeURIComponent(address);
      return `${this.getProtocol()}+unix://${basePath}`;
    }

    let host = this.host();
    if (address && address.family === 'IPv6') {
      if (host === '::') {
        host = '[::1]';
      } else {
        host = `[${host}]`;
      }
    } else if (host === '0.0.0.0') {
      host = '127.0.0.1';
    }

    return `${this.getProtocol()}://${host}:${address.port}`;
  }

  /**
   * 设置全局路由前缀
   *
   * 为所有路由添加前缀。
   *
   * @param prefix - 前缀字符串
   * @param options - 前缀选项
   * @returns 当前实例
   *
   * @example
   * ```typescript
   * // 所有路由添加 /api 前缀
   * app.setGlobalPrefix('api');
   *
   * // 排除特定路由
   * app.setGlobalPrefix('api', {
   *   exclude: [
   *     { path: 'health', method: RequestMethod.GET },
   *     { path: 'metrics', method: RequestMethod.GET },
   *   ],
   * });
   * ```
   */
  public setGlobalPrefix(prefix: string, options?: GlobalPrefixOptions): this {
    this.config.setGlobalPrefix(prefix);
    if (options) {
      const exclude = options?.exclude
        ? mapToExcludeRoute(options.exclude)
        : [];
      this.config.setGlobalPrefixOptions({
        ...options,
        exclude,
      });
    }
    return this;
  }

  /**
   * 使用 WebSocket 适配器
   *
   * 设置自定义的 WebSocket 适配器。
   *
   * @param adapter - WebSocket 适配器实例
   * @returns 当前实例
   *
   * @example
   * ```typescript
   * import { WsAdapter } from '@nestjs/platform-ws';
   *
   * app.useWebSocketAdapter(new WsAdapter(app));
   * ```
   */
  public useWebSocketAdapter(adapter: WebSocketAdapter): this {
    this.config.setIoAdapter(adapter);
    return this;
  }

  /**
   * 使用全局异常过滤器
   *
   * 注册全局异常过滤器，用于捕获和处理应用中的异常。
   *
   * @param filters - 异常过滤器实例
   * @returns 当前实例
   *
   * @example
   * ```typescript
   * app.useGlobalFilters(
   *   new HttpExceptionFilter(),
   *   new AllExceptionsFilter(),
   * );
   * ```
   */
  public useGlobalFilters(...filters: ExceptionFilter[]): this {
    filters = this.applyInstanceDecoratorIfRegistered<ExceptionFilter>(
      ...filters,
    );
    this.config.useGlobalFilters(...filters);
    filters.forEach(item =>
      this.graphInspector.insertOrphanedEnhancer({
        subtype: 'filter',
        ref: item,
      }),
    );
    return this;
  }

  /**
   * 使用全局管道
   *
   * 注册全局管道，用于数据转换和验证。
   *
   * @param pipes - 管道实例
   * @returns 当前实例
   *
   * @example
   * ```typescript
   * app.useGlobalPipes(
   *   new ValidationPipe({
   *     whitelist: true,
   *     forbidNonWhitelisted: true,
   *     transform: true,
   *   }),
   * );
   * ```
   */
  public useGlobalPipes(...pipes: PipeTransform<any>[]): this {
    pipes = this.applyInstanceDecoratorIfRegistered<PipeTransform<any>>(
      ...pipes,
    );
    this.config.useGlobalPipes(...pipes);
    pipes.forEach(item =>
      this.graphInspector.insertOrphanedEnhancer({
        subtype: 'pipe',
        ref: item,
      }),
    );
    return this;
  }

  /**
   * 使用全局拦截器
   *
   * 注册全局拦截器，用于请求/响应拦截。
   *
   * @param interceptors - 拦截器实例
   * @returns 当前实例
   *
   * @example
   * ```typescript
   * app.useGlobalInterceptors(
   *   new LoggingInterceptor(),
   *   new TransformInterceptor(),
   *   new TimeoutInterceptor(),
   * );
   * ```
   */
  public useGlobalInterceptors(...interceptors: NestInterceptor[]): this {
    interceptors = this.applyInstanceDecoratorIfRegistered<NestInterceptor>(
      ...interceptors,
    );
    this.config.useGlobalInterceptors(...interceptors);
    interceptors.forEach(item =>
      this.graphInspector.insertOrphanedEnhancer({
        subtype: 'interceptor',
        ref: item,
      }),
    );
    return this;
  }

  /**
   * 使用全局守卫
   *
   * 注册全局守卫，用于身份验证和授权。
   *
   * @param guards - 守卫实例
   * @returns 当前实例
   *
   * @example
   * ```typescript
   * app.useGlobalGuards(
   *   new AuthGuard(),
   *   new RolesGuard(),
   * );
   * ```
   */
  public useGlobalGuards(...guards: CanActivate[]): this {
    guards = this.applyInstanceDecoratorIfRegistered<CanActivate>(...guards);
    this.config.useGlobalGuards(...guards);
    guards.forEach(item =>
      this.graphInspector.insertOrphanedEnhancer({
        subtype: 'guard',
        ref: item,
      }),
    );
    return this;
  }

  /**
   * 使用静态资源
   *
   * 配置静态文件服务。
   *
   * @param pathOrOptions - 静态文件路径或选项
   * @param options - 额外选项
   * @returns 当前实例
   *
   * @example
   * ```typescript
   * // 服务 public 目录
   * app.useStaticAssets('public');
   *
   * // 带选项
   * app.useStaticAssets('public', {
   *   prefix: '/static',
   * });
   *
   * // Express 风格
   * app.useStaticAssets(join(__dirname, '..', 'public'), {
   *   prefix: '/static/',
   * });
   * ```
   */
  public useStaticAssets(options: any): this;
  public useStaticAssets(path: string, options?: any): this;
  public useStaticAssets(pathOrOptions: any, options?: any): this {
    this.httpAdapter.useStaticAssets &&
      this.httpAdapter.useStaticAssets(pathOrOptions, options);
    return this;
  }

  /**
   * 设置视图目录
   *
   * 设置模板引擎的视图文件目录。
   *
   * @param path - 视图目录路径
   * @returns 当前实例
   *
   * @example
   * ```typescript
   * app.setBaseViewsDir(join(__dirname, '..', 'views'));
   * ```
   */
  public setBaseViewsDir(path: string | string[]): this {
    this.httpAdapter.setBaseViewsDir && this.httpAdapter.setBaseViewsDir(path);
    return this;
  }

  /**
   * 设置视图引擎
   *
   * 配置模板引擎。
   *
   * @param engineOrOptions - 引擎名称或配置选项
   * @returns 当前实例
   *
   * @example
   * ```typescript
   * // 使用 Handlebars
   * app.setViewEngine('hbs');
   *
   * // 使用 EJS
   * app.setViewEngine('ejs');
   *
   * // 使用 Pug
   * app.setViewEngine('pug');
   * ```
   */
  public setViewEngine(engineOrOptions: any): this {
    this.httpAdapter.setViewEngine &&
      this.httpAdapter.setViewEngine(engineOrOptions);
    return this;
  }

  /**
   * 获取主机地址
   *
   * @returns 主机地址字符串
   * @private
   */
  private host(): string | undefined {
    const address = this.httpServer.address();
    if (isString(address)) {
      return undefined;
    }
    return address && address.address;
  }

  /**
   * 获取协议
   *
   * @returns 'http' 或 'https'
   * @private
   */
  private getProtocol(): 'http' | 'https' {
    return this.appOptions && this.appOptions.httpsOptions ? 'https' : 'http';
  }

  /**
   * 注册中间件
   *
   * @param instance - HTTP 适配器实例
   * @private
   */
  private async registerMiddleware(instance: any) {
    await this.middlewareModule.registerMiddleware(
      this.middlewareContainer,
      instance,
    );
  }

  /**
   * 应用实例装饰器（如果已注册）
   *
   * @param instances - 要装饰的实例
   * @returns 装饰后的实例
   * @private
   */
  private applyInstanceDecoratorIfRegistered<T>(...instances: T[]): T[] {
    if (this.appOptions.instrument?.instanceDecorator) {
      return instances.map(
        instance =>
          this.appOptions.instrument!.instanceDecorator(instance) as T,
      );
    }
    return instances;
  }
}
