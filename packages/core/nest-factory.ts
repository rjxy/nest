/**
 * NestJS 工厂类
 *
 * NestFactory 是 NestJS 应用的核心入口点，提供创建各种类型 Nest 应用的静态方法。
 * 它是启动任何 NestJS 应用的第一步，负责初始化依赖注入容器、扫描模块、
 * 实例化提供者，并返回可运行的应用实例。
 *
 * **支持的应用类型：**
 *
 * 1. **NestApplication** - 标准 HTTP Web 应用
 * 2. **NestMicroservice** - 微服务应用
 * 3. **NestApplicationContext** - 独立应用上下文（无 HTTP 服务器）
 *
 * @example
 * ```typescript
 * // 创建标准 HTTP 应用
 * import { NestFactory } from '@nestjs/core';
 * import { AppModule } from './app.module';
 *
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule);
 *   await app.listen(3000);
 * }
 * bootstrap();
 * ```
 *
 * @example
 * ```typescript
 * // 创建 HTTPS 应用
 * import { NestFactory } from '@nestjs/core';
 * import * as fs from 'fs';
 *
 * const httpsOptions = {
 *   key: fs.readFileSync('./secrets/private-key.pem'),
 *   cert: fs.readFileSync('./secrets/public-certificate.pem'),
 * };
 *
 * const app = await NestFactory.create(AppModule, { httpsOptions });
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
 * ```
 *
 * @example
 * ```typescript
 * // 创建微服务
 * import { NestFactory } from '@nestjs/core';
 * import { Transport, MicroserviceOptions } from '@nestjs/microservices';
 *
 * const app = await NestFactory.createMicroservice<MicroserviceOptions>(
 *   AppModule,
 *   {
 *     transport: Transport.TCP,
 *     options: { port: 3001 },
 *   }
 * );
 * await app.listen();
 * ```
 *
 * @module NestFactory
 * @publicApi
 */
import {
  DynamicModule,
  ForwardReference,
  HttpServer,
  INestApplication,
  INestApplicationContext,
  INestMicroservice,
  Type,
} from '@nestjs/common';
import { NestMicroserviceOptions } from '@nestjs/common/interfaces/microservices/nest-microservice-options.interface';
import { NestApplicationContextOptions } from '@nestjs/common/interfaces/nest-application-context-options.interface';
import { NestApplicationOptions } from '@nestjs/common/interfaces/nest-application-options.interface';
import { ConsoleLogger } from '@nestjs/common/services/console-logger.service';
import { Logger } from '@nestjs/common/services/logger.service';
import { loadPackage } from '@nestjs/common/utils/load-package.util';
import { isFunction, isNil } from '@nestjs/common/utils/shared.utils';
import { AbstractHttpAdapter } from './adapters/http-adapter';
import { ApplicationConfig } from './application-config';
import { MESSAGES } from './constants';
import { ExceptionsZone } from './errors/exceptions-zone';
import { loadAdapter } from './helpers/load-adapter';
import { rethrow } from './helpers/rethrow';
import { NestContainer } from './injector/container';
import { Injector } from './injector/injector';
import { InstanceLoader } from './injector/instance-loader';
import { GraphInspector } from './inspector/graph-inspector';
import { NoopGraphInspector } from './inspector/noop-graph-inspector';
import { UuidFactory, UuidFactoryMode } from './inspector/uuid-factory';
import { MetadataScanner } from './metadata-scanner';
import { NestApplication } from './nest-application';
import { NestApplicationContext } from './nest-application-context';
import { DependenciesScanner } from './scanner';

/**
 * 入口模块类型
 *
 * 可以是：
 * - 普通模块类
 * - 动态模块
 * - 前向引用
 * - 返回上述类型的 Promise
 */
type IEntryNestModule =
  | Type<any>
  | DynamicModule
  | ForwardReference
  | Promise<IEntryNestModule>;

/**
 * NestFactory 静态类
 *
 * 提供创建 NestJS 应用的工厂方法。
 *
 * **初始化流程：**
 *
 * ```
 * NestFactory.create(AppModule)
 *     │
 *     ├── 1. 创建 NestContainer（依赖注入容器）
 *     │
 *     ├── 2. 创建 DependenciesScanner（依赖扫描器）
 *     │
 *     ├── 3. 扫描模块树
 *     │       ├── 解析 @Module() 装饰器
 *     │       ├── 注册 providers
 *     │       ├── 注册 controllers
 *     │       └── 处理 imports/exports
 *     │
 *     ├── 4. 创建 InstanceLoader（实例加载器）
 *     │
 *     ├── 5. 实例化所有依赖
 *     │       ├── 解析依赖图
 *     │       ├── 按拓扑顺序实例化
 *     │       └── 注入依赖
 *     │
 *     ├── 6. 创建 NestApplication 实例
 *     │
 *     └── 7. 返回应用实例
 * ```
 *
 * @publicApi
 */
export class NestFactoryStatic {
  /** 工厂日志实例 */
  private readonly logger = new Logger('NestFactory', {
    timestamp: true,
  });

  /** 是否在错误时中止进程 */
  private abortOnError = true;

  /** 是否自动刷新日志 */
  private autoFlushLogs = false;

  /**
   * 创建 NestApplication 实例
   *
   * 这是创建标准 HTTP Web 应用的主要方法。
   *
   * @param module - 入口（根）应用模块类
   * @param options - 应用初始化选项
   * @returns Promise，解析后包含 NestApplication 实例的引用
   *
   * @example
   * ```typescript
   * // 基本使用
   * const app = await NestFactory.create(AppModule);
   * await app.listen(3000);
   * ```
   *
   * @example
   * ```typescript
   * // 带选项
   * const app = await NestFactory.create(AppModule, {
   *   logger: ['error', 'warn'],     // 只显示错误和警告
   *   cors: true,                     // 启用 CORS
   *   bodyParser: true,               // 启用 Body 解析器
   *   abortOnError: false,            // 错误时不中止
   * });
   * ```
   */
  public async create<T extends INestApplication = INestApplication>(
    module: IEntryNestModule,
    options?: NestApplicationOptions,
  ): Promise<T>;
  /**
   * 使用指定的 HTTP 适配器创建 NestApplication 实例
   *
   * @param module - 入口（根）应用模块类
   * @param httpAdapter - 用于代理请求/响应的 HTTP 服务器适配器
   * @param options - 应用初始化选项
   * @returns Promise，解析后包含 NestApplication 实例的引用
   *
   * @example
   * ```typescript
   * // 使用 Fastify 适配器
   * import { FastifyAdapter } from '@nestjs/platform-fastify';
   *
   * const app = await NestFactory.create(
   *   AppModule,
   *   new FastifyAdapter(),
   *   { logger: false }
   * );
   * ```
   */
  public async create<T extends INestApplication = INestApplication>(
    module: IEntryNestModule,
    httpAdapter: AbstractHttpAdapter,
    options?: NestApplicationOptions,
  ): Promise<T>;
  /**
   * create 方法的内部实现
   */
  public async create<T extends INestApplication = INestApplication>(
    moduleCls: IEntryNestModule,
    serverOrOptions?: AbstractHttpAdapter | NestApplicationOptions,
    options?: NestApplicationOptions,
  ): Promise<T> {
    // 解析参数：区分是否传入了 HTTP 适配器
    const [httpServer, appOptions] = this.isHttpServer(serverOrOptions!)
      ? [serverOrOptions, options]
      : [this.createHttpAdapter(), serverOrOptions];

    // 创建应用配置和容器
    const applicationConfig = new ApplicationConfig();
    const container = new NestContainer(applicationConfig, appOptions);
    const graphInspector = this.createGraphInspector(appOptions!, container);

    // 设置错误处理和日志配置
    this.setAbortOnError(serverOrOptions, options);
    this.registerLoggerConfiguration(appOptions);

    // 初始化应用（扫描模块、实例化依赖）
    await this.initialize(
      moduleCls,
      container,
      graphInspector,
      applicationConfig,
      appOptions,
      httpServer,
    );

    // 创建 NestApplication 实例
    const instance = new NestApplication(
      container,
      httpServer,
      applicationConfig,
      graphInspector,
      appOptions,
    );
    const target = this.createNestInstance(instance);
    // 创建代理以支持适配器方法的直接调用
    return this.createAdapterProxy<T>(target, httpServer);
  }

  /**
   * 创建 NestMicroservice 实例
   *
   * 用于创建微服务应用，支持多种传输层协议。
   *
   * @param moduleCls - 入口（根）应用模块类
   * @param options - 可选的微服务配置
   * @returns Promise，解析后包含 NestMicroservice 实例的引用
   *
   * @example
   * ```typescript
   * import { Transport, MicroserviceOptions } from '@nestjs/microservices';
   *
   * // TCP 微服务
   * const app = await NestFactory.createMicroservice<MicroserviceOptions>(
   *   AppModule,
   *   {
   *     transport: Transport.TCP,
   *     options: {
   *       host: '127.0.0.1',
   *       port: 3001,
   *     },
   *   }
   * );
   *
   * await app.listen();
   * ```
   *
   * @example
   * ```typescript
   * // Redis 微服务
   * const app = await NestFactory.createMicroservice<MicroserviceOptions>(
   *   AppModule,
   *   {
   *     transport: Transport.REDIS,
   *     options: {
   *       host: 'localhost',
   *       port: 6379,
   *     },
   *   }
   * );
   * ```
   *
   * @example
   * ```typescript
   * // gRPC 微服务
   * const app = await NestFactory.createMicroservice<MicroserviceOptions>(
   *   AppModule,
   *   {
   *     transport: Transport.GRPC,
   *     options: {
   *       package: 'hero',
   *       protoPath: join(__dirname, 'hero/hero.proto'),
   *     },
   *   }
   * );
   * ```
   */
  public async createMicroservice<T extends object>(
    moduleCls: IEntryNestModule,
    options?: NestMicroserviceOptions & T,
  ): Promise<INestMicroservice> {
    // 动态加载微服务模块
    const { NestMicroservice } = loadPackage(
      '@nestjs/microservices',
      'NestFactory',
      () => require('@nestjs/microservices'),
    );
    const applicationConfig = new ApplicationConfig();
    const container = new NestContainer(applicationConfig, options);
    const graphInspector = this.createGraphInspector(options!, container);

    this.setAbortOnError(options);
    this.registerLoggerConfiguration(options);

    await this.initialize(
      moduleCls,
      container,
      graphInspector,
      applicationConfig,
      options,
    );
    return this.createNestInstance<INestMicroservice>(
      new NestMicroservice(
        container,
        options,
        graphInspector,
        applicationConfig,
      ),
    );
  }

  /**
   * 创建 NestApplicationContext 实例
   *
   * 创建一个独立的应用上下文，不包含 HTTP 服务器。
   * 适用于 CLI 工具、定时任务、消息队列消费者等场景。
   *
   * @param moduleCls - 入口（根）应用模块类
   * @param options - 可选的应用配置
   * @returns Promise，解析后包含 NestApplicationContext 实例的引用
   *
   * @example
   * ```typescript
   * // 创建独立应用上下文
   * const app = await NestFactory.createApplicationContext(AppModule);
   *
   * // 获取服务并执行
   * const taskService = app.get(TaskService);
   * await taskService.runScheduledTasks();
   *
   * // 关闭应用
   * await app.close();
   * ```
   *
   * @example
   * ```typescript
   * // 用于 CLI 命令
   * async function runMigration() {
   *   const app = await NestFactory.createApplicationContext(AppModule, {
   *     logger: ['error', 'warn'],
   *   });
   *
   *   const migrationService = app.get(MigrationService);
   *   await migrationService.migrate();
   *
   *   await app.close();
   *   process.exit(0);
   * }
   * ```
   *
   * @example
   * ```typescript
   * // 用于测试
   * describe('UserService', () => {
   *   let app: INestApplicationContext;
   *   let userService: UserService;
   *
   *   beforeAll(async () => {
   *     app = await NestFactory.createApplicationContext(TestModule);
   *     userService = app.get(UserService);
   *   });
   *
   *   afterAll(async () => {
   *     await app.close();
   *   });
   *
   *   it('should find user', async () => {
   *     const user = await userService.findOne(1);
   *     expect(user).toBeDefined();
   *   });
   * });
   * ```
   */
  public async createApplicationContext(
    moduleCls: IEntryNestModule,
    options?: NestApplicationContextOptions,
  ): Promise<INestApplicationContext> {
    const applicationConfig = new ApplicationConfig();
    const container = new NestContainer(applicationConfig, options);
    const graphInspector = this.createGraphInspector(options!, container);

    this.setAbortOnError(options);
    this.registerLoggerConfiguration(options);

    await this.initialize(
      moduleCls,
      container,
      graphInspector,
      applicationConfig,
      options,
    );

    // 获取根模块
    const modules = container.getModules().values();
    const root = modules.next().value;

    const context = this.createNestInstance<NestApplicationContext>(
      new NestApplicationContext(container, options, root),
    );
    if (this.autoFlushLogs) {
      context.flushLogsOnOverride();
    }
    return context.init();
  }

  /**
   * 创建 Nest 实例并包装代理
   *
   * @param instance - 原始实例
   * @returns 包装后的实例
   * @private
   */
  private createNestInstance<T>(instance: T): T {
    return this.createProxy(instance);
  }

  /**
   * 初始化应用
   *
   * 执行完整的应用初始化流程：
   * 1. 配置 UUID 工厂模式
   * 2. 创建依赖注入器和实例加载器
   * 3. 扫描模块依赖
   * 4. 实例化所有依赖
   * 5. 应用全局提供者
   *
   * @param module - 入口模块
   * @param container - 依赖注入容器
   * @param graphInspector - 依赖图检查器
   * @param config - 应用配置
   * @param options - 应用选项
   * @param httpServer - HTTP 服务器（可选）
   * @private
   */
  private async initialize(
    module: any,
    container: NestContainer,
    graphInspector: GraphInspector,
    config = new ApplicationConfig(),
    options: NestApplicationContextOptions = {},
    httpServer: HttpServer | null = null,
  ) {
    // 配置 UUID 生成模式（快照模式使用确定性 UUID）
    UuidFactory.mode = options.snapshot
      ? UuidFactoryMode.Deterministic
      : UuidFactoryMode.Random;

    // 创建注入器和实例加载器
    const injector = new Injector({
      preview: options.preview!,
      instanceDecorator: options.instrument?.instanceDecorator,
    });
    const instanceLoader = new InstanceLoader(
      container,
      injector,
      graphInspector,
    );
    // 创建元数据扫描器和依赖扫描器
    const metadataScanner = new MetadataScanner();
    const dependenciesScanner = new DependenciesScanner(
      container,
      metadataScanner,
      graphInspector,
      config,
    );
    container.setHttpAdapter(httpServer);

    // 设置错误处理函数
    const teardown = this.abortOnError === false ? rethrow : undefined;
    await httpServer?.init?.();
    try {
      this.logger.log(MESSAGES.APPLICATION_START);

      // 在异常安全区域中执行初始化
      await ExceptionsZone.asyncRun(
        async () => {
          // 扫描所有模块
          await dependenciesScanner.scan(module);
          // 创建所有依赖实例
          await instanceLoader.createInstancesOfDependencies();
          // 应用全局提供者（APP_GUARD、APP_PIPE 等）
          dependenciesScanner.applyApplicationProviders();
        },
        teardown,
        this.autoFlushLogs,
      );
    } catch (e) {
      this.handleInitializationError(e);
    }
  }

  /**
   * 处理初始化错误
   *
   * @param err - 错误对象
   * @private
   */
  private handleInitializationError(err: unknown) {
    if (this.abortOnError) {
      process.abort();
    }
    rethrow(err);
  }

  /**
   * 创建代理
   *
   * 为实例创建代理以添加异常处理能力。
   *
   * @param target - 目标实例
   * @returns 代理实例
   * @private
   */
  private createProxy(target: any) {
    const proxy = this.createExceptionProxy();
    return new Proxy(target, {
      get: proxy,
      set: proxy,
    });
  }

  /**
   * 创建异常代理处理器
   *
   * @returns 代理处理器函数
   * @private
   */
  private createExceptionProxy() {
    return (receiver: Record<string, any>, prop: string) => {
      if (!(prop in receiver)) {
        return;
      }
      if (isFunction(receiver[prop])) {
        return this.createExceptionZone(receiver, prop);
      }
      return receiver[prop];
    };
  }

  /**
   * 创建异常安全区域
   *
   * 包装方法调用以在异常安全区域中执行。
   *
   * @param receiver - 接收者对象
   * @param prop - 属性名
   * @returns 包装后的函数
   * @private
   */
  private createExceptionZone(
    receiver: Record<string, any>,
    prop: string,
  ): Function {
    const teardown = this.abortOnError === false ? rethrow : undefined;

    return (...args: unknown[]) => {
      let result: unknown;
      ExceptionsZone.run(
        () => {
          result = receiver[prop](...args);
        },
        teardown,
        this.autoFlushLogs,
      );

      return result;
    };
  }

  /**
   * 注册日志配置
   *
   * 根据选项配置日志系统。
   *
   * @param options - 应用选项
   * @private
   */
  private registerLoggerConfiguration(
    options: NestApplicationContextOptions | undefined,
  ) {
    if (!options) {
      return;
    }
    const { logger, bufferLogs, autoFlushLogs, forceConsole } = options;
    if ((logger as boolean) !== true && !isNil(logger)) {
      // 使用自定义日志器
      Logger.overrideLogger(logger);
    } else if (forceConsole) {
      // 如果没有提供自定义日志器但设置了 forceConsole，
      // 创建一个带有 forceConsole 选项的 ConsoleLogger
      const consoleLogger = new ConsoleLogger({ forceConsole: true });
      Logger.overrideLogger(consoleLogger);
    }
    if (bufferLogs) {
      // 启用日志缓冲
      Logger.attachBuffer();
    }
    this.autoFlushLogs = autoFlushLogs ?? true;
  }

  /**
   * 创建 HTTP 适配器
   *
   * 默认使用 Express 适配器。
   *
   * @param httpServer - 可选的 HTTP 服务器实例
   * @returns HTTP 适配器实例
   * @private
   */
  private createHttpAdapter<T = any>(httpServer?: T): AbstractHttpAdapter {
    const { ExpressAdapter } = loadAdapter(
      '@nestjs/platform-express',
      'HTTP',
      () => require('@nestjs/platform-express'),
    );
    return new ExpressAdapter(httpServer);
  }

  /**
   * 检查是否为 HTTP 服务器
   *
   * @param serverOrOptions - 服务器或选项
   * @returns 是否为 HTTP 服务器
   * @private
   */
  private isHttpServer(
    serverOrOptions: AbstractHttpAdapter | NestApplicationOptions,
  ): serverOrOptions is AbstractHttpAdapter {
    return !!(
      serverOrOptions && (serverOrOptions as AbstractHttpAdapter).patch
    );
  }

  /**
   * 设置错误时中止行为
   *
   * @param serverOrOptions - 服务器或选项
   * @param options - 应用选项
   * @private
   */
  private setAbortOnError(
    serverOrOptions?: AbstractHttpAdapter | NestApplicationOptions,
    options?: NestApplicationContextOptions | NestApplicationOptions,
  ) {
    this.abortOnError = this.isHttpServer(serverOrOptions!)
      ? !(options && options.abortOnError === false)
      : !(serverOrOptions && serverOrOptions.abortOnError === false);
  }

  /**
   * 创建适配器代理
   *
   * 创建代理以支持直接在 NestApplication 上调用适配器方法。
   *
   * @param app - NestApplication 实例
   * @param adapter - HTTP 服务器适配器
   * @returns 代理实例
   * @private
   */
  private createAdapterProxy<T>(app: NestApplication, adapter: HttpServer): T {
    const proxy = new Proxy(app, {
      get: (receiver: Record<string, any>, prop: string) => {
        const mapToProxy = (result: unknown) => {
          return result instanceof Promise
            ? result.then(mapToProxy)
            : result instanceof NestApplication
              ? proxy
              : result;
        };

        // 如果属性不在 app 上但在 adapter 上，代理到 adapter
        if (!(prop in receiver) && prop in adapter) {
          return (...args: unknown[]) => {
            const result = this.createExceptionZone(adapter, prop)(...args);
            return mapToProxy(result);
          };
        }
        if (isFunction(receiver[prop])) {
          return (...args: unknown[]) => {
            const result = receiver[prop](...args);
            return mapToProxy(result);
          };
        }
        return receiver[prop];
      },
    });
    return proxy as unknown as T;
  }

  /**
   * 创建依赖图检查器
   *
   * @param appOptions - 应用选项
   * @param container - 依赖注入容器
   * @returns 依赖图检查器实例
   * @private
   */
  private createGraphInspector(
    appOptions: NestApplicationContextOptions,
    container: NestContainer,
  ) {
    // 只有在快照模式下才创建真正的 GraphInspector
    return appOptions?.snapshot
      ? new GraphInspector(container)
      : NoopGraphInspector;
  }
}

/**
 * NestFactory 单例
 *
 * 使用 NestFactory 来创建应用实例。
 *
 * **指定入口模块**
 *
 * 通过 module 参数传递应用所需的*根模块*。
 * 按照惯例，它通常被称为 `ApplicationModule`。从这个模块开始，
 * Nest 会组装依赖关系图，开始依赖注入过程，并实例化启动应用所需的类。
 *
 * @example
 * ```typescript
 * import { NestFactory } from '@nestjs/core';
 * import { AppModule } from './app.module';
 *
 * async function bootstrap() {
 *   // 创建 HTTP 应用
 *   const app = await NestFactory.create(AppModule);
 *
 *   // 配置应用
 *   app.setGlobalPrefix('api');
 *   app.enableCors();
 *
 *   // 启动服务器
 *   await app.listen(3000);
 *   console.log(`Application is running on: ${await app.getUrl()}`);
 * }
 *
 * bootstrap();
 * ```
 *
 * @publicApi
 */
export const NestFactory = new NestFactoryStatic();
