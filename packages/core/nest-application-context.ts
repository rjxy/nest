/**
 * NestJS 应用上下文
 *
 * NestApplicationContext 是 NestJS 应用的基础类，提供了依赖注入容器的访问能力，
 * 但不包含 HTTP 服务器功能。它是 NestApplication 的父类，可以独立使用于以下场景：
 *
 * - 命令行工具（CLI）应用
 * - 定时任务（Cron Jobs）
 * - 消息队列消费者
 * - 测试环境
 * - 任何不需要 HTTP 服务器的后台服务
 *
 * @example
 * ```typescript
 * // 创建一个独立的应用上下文（不启动 HTTP 服务器）
 * import { NestFactory } from '@nestjs/core';
 * import { AppModule } from './app.module';
 *
 * async function bootstrap() {
 *   // 使用 createApplicationContext 而不是 create
 *   const app = await NestFactory.createApplicationContext(AppModule);
 *
 *   // 获取服务实例
 *   const userService = app.get(UserService);
 *
 *   // 执行业务逻辑
 *   const users = await userService.findAll();
 *   console.log('Users:', users);
 *
 *   // 关闭应用
 *   await app.close();
 * }
 * bootstrap();
 * ```
 *
 * @example
 * ```typescript
 * // 在 CLI 命令中使用
 * async function runMigration() {
 *   const app = await NestFactory.createApplicationContext(AppModule);
 *
 *   const migrationService = app.get(MigrationService);
 *   await migrationService.runPendingMigrations();
 *
 *   await app.close();
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 解析请求作用域的提供者
 * const app = await NestFactory.createApplicationContext(AppModule);
 *
 * // 创建上下文 ID
 * const contextId = ContextIdFactory.create();
 *
 * // 注册请求对象到上下文
 * app.registerRequestByContextId({ userId: 1 }, contextId);
 *
 * // 解析请求作用域的服务
 * const scopedService = await app.resolve(RequestScopedService, contextId);
 * ```
 *
 * @module NestApplicationContext
 * @publicApi
 */
import {
  INestApplicationContext,
  Logger,
  LoggerService,
  LogLevel,
  ShutdownSignal,
} from '@nestjs/common';
import {
  Abstract,
  DynamicModule,
  GetOrResolveOptions,
  SelectOptions,
  ShutdownHooksOptions,
  Type,
} from '@nestjs/common/interfaces';
import { NestApplicationContextOptions } from '@nestjs/common/interfaces/nest-application-context-options.interface';
import { isEmpty } from '@nestjs/common/utils/shared.utils';
import { iterate } from 'iterare';
import { MESSAGES } from './constants';
import { UnknownModuleException } from './errors/exceptions';
import { createContextId } from './helpers/context-id-factory';
import {
  callAppShutdownHook,
  callBeforeAppShutdownHook,
  callModuleBootstrapHook,
  callModuleDestroyHook,
  callModuleInitHook,
} from './hooks';
import { AbstractInstanceResolver } from './injector/abstract-instance-resolver';
import { ModuleCompiler } from './injector/compiler';
import { NestContainer } from './injector/container';
import { Injector } from './injector/injector';
import { InstanceLinksHost } from './injector/instance-links-host';
import { ContextId } from './injector/instance-wrapper';
import { Module } from './injector/module';

/**
 * NestJS 应用上下文类
 *
 * 这是 NestJS 应用的核心类之一，提供了对 IoC 容器的完整访问能力。
 *
 * **主要功能：**
 *
 * 1. **依赖获取**
 *    - `get()`: 获取单例作用域的提供者实例
 *    - `resolve()`: 解析请求/瞬态作用域的提供者实例
 *
 * 2. **模块导航**
 *    - `select()`: 选择特定模块的上下文
 *
 * 3. **生命周期管理**
 *    - `init()`: 初始化应用
 *    - `close()`: 关闭应用
 *    - `enableShutdownHooks()`: 启用进程信号监听
 *
 * 4. **日志管理**
 *    - `useLogger()`: 设置自定义日志服务
 *    - `flushLogs()`: 刷新缓冲的日志
 *
 * @typeParam TOptions - 应用选项类型
 *
 * @example
 * ```typescript
 * // 基本使用 - 获取提供者
 * const app = await NestFactory.createApplicationContext(AppModule);
 *
 * // 获取单例服务
 * const configService = app.get(ConfigService);
 * const databaseUrl = configService.get('DATABASE_URL');
 *
 * // 获取多个同类型的提供者
 * const allLoggers = app.get(Logger, { each: true });
 * ```
 *
 * @publicApi
 */
export class NestApplicationContext<
  TOptions extends NestApplicationContextOptions =
    NestApplicationContextOptions,
>
  extends AbstractInstanceResolver
  implements INestApplicationContext
{
  /** 标记应用是否已初始化 */
  protected isInitialized = false;

  /** 依赖注入器实例 */
  protected injector: Injector;

  /** 应用上下文的日志实例 */
  protected readonly logger = new Logger(NestApplicationContext.name, {
    timestamp: true,
  });

  /** 是否在覆盖日志器时刷新日志 */
  private shouldFlushLogsOnOverride = false;

  /** 已激活的关闭信号列表 */
  private readonly activeShutdownSignals = new Array<string>();

  /** 模块编译器实例 */
  private readonly moduleCompiler: ModuleCompiler;

  /** 关闭清理函数引用 */
  private shutdownCleanupRef?: (...args: unknown[]) => unknown;

  /** 实例链接宿主（懒加载） */
  private _instanceLinksHost: InstanceLinksHost;

  /** 用于触发钩子的模块引用数组（按距离排序） */
  private _moduleRefsForHooksByDistance?: Array<Module>;

  /** 初始化 Promise，用于确保初始化完成后再执行关闭 */
  private initializationPromise?: Promise<void>;

  /**
   * 获取实例链接宿主
   *
   * 懒加载方式获取 InstanceLinksHost，用于快速查找容器中的实例。
   */
  protected get instanceLinksHost() {
    if (!this._instanceLinksHost) {
      this._instanceLinksHost = new InstanceLinksHost(this.container);
    }
    return this._instanceLinksHost;
  }

  /**
   * 创建应用上下文实例
   *
   * @param container - NestJS 依赖注入容器
   * @param appOptions - 应用配置选项
   * @param contextModule - 当前上下文所属的模块（用于 select() 后的子上下文）
   * @param scope - 模块作用域链
   */
  constructor(
    protected readonly container: NestContainer,
    protected readonly appOptions: TOptions = {} as TOptions,
    private contextModule: Module | null = null,
    private readonly scope = new Array<Type<any>>(),
  ) {
    super();
    this.injector = new Injector();
    this.moduleCompiler = container.getModuleCompiler();

    // 如果在预览模式下运行，打印警告
    if (this.appOptions.preview) {
      this.printInPreviewModeWarning();
    }
  }

  /**
   * 选择上下文模块
   *
   * 将第一个注册的模块设置为当前上下文模块（通常是根模块）。
   *
   * @internal
   */
  public selectContextModule() {
    const modules = this.container.getModules().values();
    this.contextModule = modules.next().value!;
  }

  /**
   * 选择指定模块的上下文
   *
   * 允许在模块树中导航，以便从特定模块获取提供者实例。
   * 这在需要访问非全局模块中的提供者时非常有用。
   *
   * @param moduleType - 目标模块类或动态模块
   * @param selectOptions - 选择选项
   * @returns 新的应用上下文，作用域限定在指定模块
   *
   * @example
   * ```typescript
   * const app = await NestFactory.createApplicationContext(AppModule);
   *
   * // 选择 UsersModule 的上下文
   * const usersContext = app.select(UsersModule);
   *
   * // 从 UsersModule 获取 UserService
   * // 即使 UserService 没有被导出，也可以获取
   * const userService = usersContext.get(UserService);
   * ```
   *
   * @example
   * ```typescript
   * // 选择动态模块
   * const configContext = app.select(ConfigModule.forRoot({
   *   isGlobal: true,
   * }));
   * const configService = configContext.get(ConfigService);
   * ```
   */
  public select<T>(
    moduleType: Type<T> | DynamicModule,
    selectOptions?: SelectOptions,
  ): INestApplicationContext {
    const modulesContainer = this.container.getModules();
    const contextModuleCtor = this.contextModule!.metatype;
    const scope = this.scope.concat(contextModuleCtor);

    const moduleTokenFactory = this.container.getModuleTokenFactory();
    const { type, dynamicMetadata } =
      this.moduleCompiler.extractMetadata(moduleType);
    const token = dynamicMetadata
      ? moduleTokenFactory.createForDynamic(
          type,
          dynamicMetadata,
          moduleType as DynamicModule,
        )
      : moduleTokenFactory.createForStatic(type, moduleType as Type);

    const selectedModule = modulesContainer.get(token);
    if (!selectedModule) {
      throw new UnknownModuleException(type.name);
    }

    const options =
      typeof selectOptions?.abortOnError !== 'undefined'
        ? {
            ...this.appOptions,
            ...selectOptions,
          }
        : this.appOptions;

    return new NestApplicationContext(
      this.container,
      options,
      selectedModule,
      scope,
    );
  }

  /**
   * 获取提供者实例
   *
   * 从依赖注入容器中检索单例作用域的提供者实例。
   * 如果提供者不存在，将抛出异常。
   *
   * @param typeOrToken - 提供者类型、注入令牌或字符串/Symbol 标识符
   * @returns 提供者实例
   *
   * @example
   * ```typescript
   * // 通过类获取
   * const userService = app.get(UserService);
   *
   * // 通过字符串令牌获取
   * const connection = app.get('DATABASE_CONNECTION');
   *
   * // 通过 Symbol 获取
   * const logger = app.get(LOGGER_TOKEN);
   *
   * // 使用抽象类获取
   * const cache = app.get<CacheService>(CacheService);
   * ```
   */
  public get<TInput = any, TResult = TInput>(
    typeOrToken: Type<TInput> | Function | string | symbol,
  ): TResult;
  /**
   * 获取提供者实例
   *
   * @param typeOrToken - 提供者类型或注入令牌
   * @param options - 获取选项
   * @returns 提供者实例
   *
   * @example
   * ```typescript
   * // 使用 strict 模式 - 只在当前模块中查找
   * const service = app.select(UsersModule).get(UserService, { strict: true });
   * ```
   */
  public get<TInput = any, TResult = TInput>(
    typeOrToken: Type<TInput> | Function | string | symbol,
    options: {
      strict?: boolean;
      each?: undefined | false;
    },
  ): TResult;
  /**
   * 获取所有匹配的提供者实例
   *
   * 当同一个令牌有多个提供者时，返回所有实例的数组。
   *
   * @param typeOrToken - 提供者类型或注入令牌
   * @param options - 获取选项，each: true 表示返回数组
   * @returns 提供者实例数组
   *
   * @example
   * ```typescript
   * // 获取所有 Logger 实例
   * const allLoggers = app.get(Logger, { each: true });
   * allLoggers.forEach(logger => logger.log('Hello'));
   * ```
   */
  public get<TInput = any, TResult = TInput>(
    typeOrToken: Type<TInput> | Function | string | symbol,
    options: {
      strict?: boolean;
      each: true;
    },
  ): Array<TResult>;
  /**
   * 获取提供者实例（内部实现）
   */
  public get<TInput = any, TResult = TInput>(
    typeOrToken: Type<TInput> | Abstract<TInput> | string | symbol,
    options: GetOrResolveOptions = { strict: false },
  ): TResult | Array<TResult> {
    return !(options && options.strict)
      ? this.find<TInput, TResult>(typeOrToken, options)
      : this.find<TInput, TResult>(typeOrToken, {
          moduleId: this.contextModule?.id,
          each: options.each,
        });
  }

  /**
   * 解析瞬态或请求作用域的提供者
   *
   * 与 get() 不同，resolve() 用于获取非单例作用域的提供者实例。
   * 每次调用都会创建新实例（TRANSIENT）或返回同一请求上下文的实例（REQUEST）。
   *
   * @param typeOrToken - 提供者类型或注入令牌
   * @returns Promise 解析后的提供者实例
   *
   * @example
   * ```typescript
   * // 解析瞬态作用域的服务（每次调用都是新实例）
   * const instance1 = await app.resolve(TransientService);
   * const instance2 = await app.resolve(TransientService);
   * console.log(instance1 === instance2); // false
   * ```
   */
  public resolve<TInput = any, TResult = TInput>(
    typeOrToken: Type<TInput> | Function | string | symbol,
  ): Promise<TResult>;
  /**
   * 在指定上下文中解析提供者
   *
   * @param typeOrToken - 提供者类型或注入令牌
   * @param contextId - 上下文标识符
   * @returns Promise 解析后的提供者实例
   *
   * @example
   * ```typescript
   * // 在特定请求上下文中解析
   * import { ContextIdFactory } from '@nestjs/core';
   *
   * const contextId = ContextIdFactory.create();
   * const service = await app.resolve(RequestScopedService, contextId);
   * ```
   */
  public resolve<TInput = any, TResult = TInput>(
    typeOrToken: Type<TInput> | Function | string | symbol,
    contextId?: {
      id: number;
    },
  ): Promise<TResult>;
  /**
   * 在指定上下文中解析提供者（带选项）
   */
  public resolve<TInput = any, TResult = TInput>(
    typeOrToken: Type<TInput> | Function | string | symbol,
    contextId?: {
      id: number;
    },
    options?: {
      strict?: boolean;
      each?: undefined | false;
    },
  ): Promise<TResult>;
  /**
   * 解析所有匹配的提供者实例
   */
  public resolve<TInput = any, TResult = TInput>(
    typeOrToken: Type<TInput> | Function | string | symbol,
    contextId?: {
      id: number;
    },
    options?: {
      strict?: boolean;
      each: true;
    },
  ): Promise<Array<TResult>>;
  /**
   * 解析提供者实例（内部实现）
   */
  public resolve<TInput = any, TResult = TInput>(
    typeOrToken: Type<TInput> | Abstract<TInput> | string | symbol,
    contextId = createContextId(),
    options: GetOrResolveOptions = { strict: false },
  ): Promise<TResult | Array<TResult>> {
    return this.resolvePerContext<TInput, TResult>(
      typeOrToken,
      this.contextModule!,
      contextId,
      options,
    );
  }

  /**
   * 为指定上下文 ID 注册请求对象
   *
   * 这允许在手动创建的上下文中注入请求对象，
   * 使得请求作用域的提供者能够访问请求数据。
   *
   * @param request - 请求对象
   * @param contextId - 上下文标识符
   *
   * @example
   * ```typescript
   * import { ContextIdFactory } from '@nestjs/core';
   *
   * // 创建自定义上下文
   * const contextId = ContextIdFactory.create();
   *
   * // 注册请求对象
   * const mockRequest = { userId: 123, headers: {} };
   * app.registerRequestByContextId(mockRequest, contextId);
   *
   * // 解析请求作用域的服务
   * const service = await app.resolve(RequestScopedService, contextId);
   * // service 现在可以通过 @Inject(REQUEST) 访问 mockRequest
   * ```
   */
  public registerRequestByContextId<T = any>(request: T, contextId: ContextId) {
    this.container.registerRequestProvider(request, contextId);
  }

  /**
   * 初始化应用
   *
   * 调用所有模块的生命周期钩子：
   * 1. onModuleInit - 模块初始化时调用
   * 2. onApplicationBootstrap - 应用启动时调用
   *
   * @returns Promise 返回当前实例
   *
   * @example
   * ```typescript
   * const app = await NestFactory.createApplicationContext(AppModule);
   *
   * // 手动初始化（通常由框架自动调用）
   * await app.init();
   *
   * // 现在可以安全地使用所有服务
   * const service = app.get(MyService);
   * ```
   */
  public async init(): Promise<this> {
    if (this.isInitialized) {
      return this;
    }
    /* eslint-disable-next-line no-async-promise-executor */
    this.initializationPromise = new Promise(async (resolve, reject) => {
      try {
        await this.callInitHook();
        await this.callBootstrapHook();
        resolve();
      } catch (err) {
        reject(err);
      }
    });
    await this.initializationPromise;

    this.isInitialized = true;
    return this;
  }

  /**
   * 关闭应用
   *
   * 优雅地关闭应用，依次调用生命周期钩子：
   * 1. onModuleDestroy - 模块销毁时调用
   * 2. beforeApplicationShutdown - 应用关闭前调用（可接收信号）
   * 3. 释放资源
   * 4. onApplicationShutdown - 应用关闭时调用（可接收信号）
   *
   * @param signal - 可选的关闭信号（如 'SIGTERM'）
   *
   * @example
   * ```typescript
   * const app = await NestFactory.createApplicationContext(AppModule);
   *
   * // 执行一些操作...
   * const result = await app.get(MyService).doSomething();
   *
   * // 关闭应用
   * await app.close();
   * ```
   */
  public async close(signal?: string): Promise<void> {
    // 等待初始化完成
    await this.initializationPromise;
    await this.callDestroyHook();
    await this.callBeforeShutdownHook(signal);
    await this.dispose();
    await this.callShutdownHook(signal);
    this.unsubscribeFromProcessSignals();
  }

  /**
   * 设置自定义日志服务
   *
   * 覆盖默认的日志实现，可以使用自定义日志服务或禁用日志。
   *
   * @param logger - 日志服务、日志级别数组或 false（禁用）
   *
   * @example
   * ```typescript
   * // 使用自定义日志服务
   * app.useLogger(new MyCustomLogger());
   *
   * // 只启用特定级别的日志
   * app.useLogger(['error', 'warn']);
   *
   * // 禁用所有日志
   * app.useLogger(false);
   * ```
   */
  public useLogger(logger: LoggerService | LogLevel[] | false) {
    Logger.overrideLogger(logger);

    if (this.shouldFlushLogsOnOverride) {
      this.flushLogs();
    }
  }

  /**
   * 刷新缓冲的日志
   *
   * 将缓冲区中的日志立即输出，并断开缓冲区。
   */
  public flushLogs() {
    Logger.flush();
  }

  /**
   * 启用在覆盖日志器时自动刷新日志
   *
   * 设置后，当调用 useLogger() 时会自动刷新之前缓冲的日志。
   */
  public flushLogsOnOverride() {
    this.shouldFlushLogsOnOverride = true;
  }

  /**
   * 启用关闭钩子
   *
   * 监听进程信号（如 SIGTERM、SIGINT），在接收到信号时优雅地关闭应用。
   * 这会触发所有提供者的 onApplicationShutdown 生命周期钩子。
   *
   * @param signals - 要监听的信号数组，默认监听所有标准信号
   * @param options - 关闭钩子选项
   * @returns 当前实例
   *
   * @example
   * ```typescript
   * const app = await NestFactory.createApplicationContext(AppModule);
   *
   * // 启用所有默认信号的监听
   * app.enableShutdownHooks();
   *
   * // 或者只监听特定信号
   * app.enableShutdownHooks(['SIGINT', 'SIGTERM']);
   *
   * // 使用 process.exit() 而不是重新发送信号
   * app.enableShutdownHooks([], { useProcessExit: true });
   * ```
   *
   * @example
   * ```typescript
   * // 在提供者中响应关闭信号
   * @Injectable()
   * class DatabaseService implements OnApplicationShutdown {
   *   async onApplicationShutdown(signal?: string) {
   *     console.log(`Received ${signal}, closing database connection...`);
   *     await this.connection.close();
   *   }
   * }
   * ```
   */
  public enableShutdownHooks(
    signals: (ShutdownSignal | string)[] = [],
    options: ShutdownHooksOptions = {},
  ): this {
    // 如果没有指定信号，使用所有默认信号
    if (isEmpty(signals)) {
      signals = Object.keys(ShutdownSignal).map(
        (key: string) => ShutdownSignal[key],
      );
    } else {
      // 去除重复的信号
      signals = Array.from(new Set(signals));
    }

    // 过滤出尚未监听的信号
    signals = iterate(signals)
      .map((signal: string) => signal.toString().toUpperCase().trim())
      .filter(signal => !this.activeShutdownSignals.includes(signal))
      .toArray();

    this.listenToShutdownSignals(signals, options);
    return this;
  }

  /**
   * 释放资源
   *
   * 子类可以覆盖此方法来释放特定资源（如关闭服务器连接）。
   *
   * @protected
   */
  protected async dispose(): Promise<void> {
    // NestApplicationContext 没有服务器需要释放
    return Promise.resolve();
  }

  /**
   * 监听关闭信号
   *
   * 注册进程信号监听器，在接收到信号时执行清理逻辑。
   *
   * @param signals - 要监听的信号数组
   * @param options - 关闭钩子选项
   * @protected
   */
  protected listenToShutdownSignals(
    signals: string[],
    options: ShutdownHooksOptions = {},
  ) {
    let receivedSignal = false;
    const cleanup = async (signal: string) => {
      try {
        // 如果已经接收到信号，忽略后续信号
        if (receivedSignal) {
          return;
        }
        receivedSignal = true;
        // 等待初始化完成
        await this.initializationPromise;
        await this.callDestroyHook();
        await this.callBeforeShutdownHook(signal);
        await this.dispose();
        await this.callShutdownHook(signal);
        signals.forEach(sig => process.removeListener(sig, cleanup));

        if (options.useProcessExit) {
          // 使用 process.exit() 确保 'exit' 事件被正确触发
          // 这对于异步日志器（如 Pino）在进程终止前刷新缓冲区是必要的
          process.exit(0);
        } else {
          // 重新发送信号以允许默认行为
          process.kill(process.pid, signal);
        }
      } catch (err) {
        Logger.error(
          MESSAGES.ERROR_DURING_SHUTDOWN,
          (err as Error)?.stack,
          NestApplicationContext.name,
        );
        process.exit(1);
      }
    };
    this.shutdownCleanupRef = cleanup as (...args: unknown[]) => unknown;

    // 为每个信号注册监听器
    signals.forEach((signal: string) => {
      this.activeShutdownSignals.push(signal);
      process.on(signal as any, cleanup);
    });
  }

  /**
   * 取消订阅进程信号
   *
   * 移除所有已注册的信号监听器。
   *
   * @protected
   */
  protected unsubscribeFromProcessSignals() {
    if (!this.shutdownCleanupRef) {
      return;
    }
    this.activeShutdownSignals.forEach(signal => {
      process.removeListener(signal, this.shutdownCleanupRef!);
    });
  }

  /**
   * 调用模块初始化钩子
   *
   * 按照模块距离顺序调用所有模块的 onModuleInit 方法。
   *
   * @protected
   */
  protected async callInitHook(): Promise<void> {
    const modulesSortedByDistance = this.getModulesToTriggerHooksOn();
    for (const module of modulesSortedByDistance) {
      await callModuleInitHook(module);
    }
  }

  /**
   * 调用模块销毁钩子
   *
   * 按照模块距离的逆序调用所有模块的 onModuleDestroy 方法。
   *
   * @protected
   */
  protected async callDestroyHook(): Promise<void> {
    const modulesSortedByDistance = [
      ...this.getModulesToTriggerHooksOn(),
    ].reverse();

    for (const module of modulesSortedByDistance) {
      await callModuleDestroyHook(module);
    }
  }

  /**
   * 调用应用启动钩子
   *
   * 按照模块距离顺序调用所有模块的 onApplicationBootstrap 方法。
   *
   * @protected
   */
  protected async callBootstrapHook(): Promise<void> {
    const modulesSortedByDistance = this.getModulesToTriggerHooksOn();
    for (const module of modulesSortedByDistance) {
      await callModuleBootstrapHook(module);
    }
  }

  /**
   * 调用应用关闭钩子
   *
   * 按照模块距离的逆序调用所有模块的 onApplicationShutdown 方法。
   *
   * @param signal - 触发关闭的信号
   * @protected
   */
  protected async callShutdownHook(signal?: string): Promise<void> {
    const modulesSortedByDistance = [
      ...this.getModulesToTriggerHooksOn(),
    ].reverse();

    for (const module of modulesSortedByDistance) {
      await callAppShutdownHook(module, signal);
    }
  }

  /**
   * 调用应用关闭前钩子
   *
   * 按照模块距离的逆序调用所有模块的 beforeApplicationShutdown 方法。
   *
   * @param signal - 触发关闭的信号
   * @protected
   */
  protected async callBeforeShutdownHook(signal?: string): Promise<void> {
    const modulesSortedByDistance = [
      ...this.getModulesToTriggerHooksOn(),
    ].reverse();

    for (const module of modulesSortedByDistance) {
      await callBeforeAppShutdownHook(module, signal);
    }
  }

  /**
   * 断言不在预览模式
   *
   * 如果在预览模式下调用不支持的方法，抛出错误。
   *
   * @param methodName - 被调用的方法名
   * @protected
   */
  protected assertNotInPreviewMode(methodName: string) {
    if (this.appOptions.preview) {
      const error = `Calling the "${methodName}" in the preview mode is not supported.`;
      this.logger.error(error);
      throw new Error(error);
    }
  }

  /**
   * 获取需要触发钩子的模块列表
   *
   * 返回按距离排序的模块数组，用于按正确顺序调用生命周期钩子。
   *
   * @returns 按距离排序的模块数组
   * @private
   */
  private getModulesToTriggerHooksOn(): Module[] {
    if (this._moduleRefsForHooksByDistance) {
      return this._moduleRefsForHooksByDistance;
    }
    const modulesContainer = this.container.getModules();
    // 按距离降序排序（远的模块先处理）
    const compareFn = (a: Module, b: Module) => b.distance - a.distance;
    const modulesSortedByDistance = Array.from(modulesContainer.values()).sort(
      compareFn,
    );

    // 在预览模式下，只处理标记为 initOnPreview 的模块
    this._moduleRefsForHooksByDistance = this.appOptions?.preview
      ? modulesSortedByDistance.filter(moduleRef => moduleRef.initOnPreview)
      : modulesSortedByDistance;
    return this._moduleRefsForHooksByDistance;
  }

  /**
   * 打印预览模式警告
   *
   * 在预览模式下运行时显示警告信息。
   *
   * @private
   */
  private printInPreviewModeWarning() {
    this.logger.warn('------------------------------------------------');
    this.logger.warn('Application is running in the PREVIEW mode!');
    this.logger.warn('Providers/controllers will not be instantiated.');
    this.logger.warn('------------------------------------------------');
  }
}
