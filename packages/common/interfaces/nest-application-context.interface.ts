import { ShutdownSignal } from '../enums/shutdown-signal.enum';
import { LoggerService, LogLevel } from '../services/logger.service';
import { DynamicModule } from './modules';
import { NestApplicationContextOptions } from './nest-application-context-options.interface';
import { ShutdownHooksOptions } from './shutdown-hooks-options.interface';
import { Type } from './type.interface';

/**
 * 选择选项类型
 *
 * 从 NestApplicationContextOptions 中提取的部分选项，用于模块选择操作。
 */
export type SelectOptions = Pick<NestApplicationContextOptions, 'abortOnError'>;

/**
 * 获取或解析选项接口
 *
 * 定义使用 `get()` 或 `resolve()` 方法时的配置选项。
 *
 * @example
 * ```typescript
 * // 获取单个实例
 * const userService = app.get(UserService);
 *
 * // 严格模式：只在当前模块中查找
 * const userService = app.get(UserService, { strict: true });
 *
 * // 获取所有实例
 * const allLoggers = app.get(LoggerService, { each: true });
 * ```
 */
export interface GetOrResolveOptions {
  /**
   * 是否启用严格模式
   *
   * 如果启用，查找将仅在宿主模块中执行。
   *
   * @default false
   */
  strict?: boolean;

  /**
   * 是否返回所有实例
   *
   * 如果启用，将返回在给定令牌下注册的所有实例列表，
   * 而不是只返回第一个实例。
   *
   * @default false
   */
  each?: boolean;
}

/**
 * NestJS 应用上下文接口
 *
 * 定义 NestApplicationContext 的核心功能。应用上下文是 NestJS 依赖注入容器的入口点，
 * 提供了获取和解析 Provider 实例、管理应用生命周期的方法。
 *
 * @remarks
 * 应用上下文是所有 NestJS 应用类型的基础接口：
 * - `INestApplication`: HTTP 应用程序
 * - `INestMicroservice`: 微服务
 * - 独立应用上下文
 *
 * 主要功能：
 * - 模块导航和 Provider 查找
 * - 依赖注入容器访问
 * - 应用生命周期管理
 * - 日志配置
 * - 关闭钩子管理
 *
 * @example
 * ```typescript
 * import { NestFactory } from '@nestjs/core';
 * import { AppModule } from './app.module';
 *
 * async function bootstrap() {
 *   // 创建独立应用上下文（不启动 HTTP 服务器）
 *   const appContext = await NestFactory.createApplicationContext(AppModule);
 *
 *   // 获取服务实例
 *   const userService = appContext.get(UserService);
 *
 *   // 执行一些操作
 *   const users = await userService.findAll();
 *   console.log(users);
 *
 *   // 关闭应用上下文
 *   await appContext.close();
 * }
 * bootstrap();
 * ```
 *
 * @example
 * ```typescript
 * // 在 CLI 工具或定时任务中使用
 * async function runTask() {
 *   const app = await NestFactory.createApplicationContext(AppModule);
 *
 *   const taskService = app.get(TaskService);
 *   await taskService.runScheduledTask();
 *
 *   await app.close();
 * }
 * ```
 *
 * @publicApi
 */
export interface INestApplicationContext {
  /**
   * 选择特定模块
   *
   * 允许在模块树中导航，例如从选定的模块中获取特定实例。
   * 这对于访问非导出的 Provider 或在不同模块中查找实例很有用。
   *
   * @typeParam T - 模块类型
   * @param module - 要选择的模块类或动态模块
   * @param options - 选择选项
   * @returns 新的应用上下文，作用域限定在选定的模块
   *
   * @example
   * ```typescript
   * // 从特定模块获取服务
   * const dbModule = app.select(DatabaseModule);
   * const connection = dbModule.get(DatabaseConnection);
   *
   * // 访问动态模块
   * const configModule = app.select(ConfigModule.forRoot({ isGlobal: true }));
   * const configService = configModule.get(ConfigService);
   * ```
   */
  select<T>(
    module: Type<T> | DynamicModule,
    options?: SelectOptions,
  ): INestApplicationContext;

  /**
   * 获取 Provider 实例
   *
   * 检索可注入的服务或控制器实例。如果未找到，则抛出异常。
   *
   * @typeParam TInput - 输入类型
   * @typeParam TResult - 返回类型
   * @param typeOrToken - 类型、函数、字符串或符号令牌
   * @returns 请求的实例
   *
   * @example
   * ```typescript
   * // 通过类获取
   * const userService = app.get(UserService);
   *
   * // 通过字符串令牌获取
   * const config = app.get<DatabaseConfig>('DATABASE_CONFIG');
   *
   * // 通过符号令牌获取
   * const logger = app.get<LoggerService>(LOGGER_TOKEN);
   * ```
   */
  get<TInput = any, TResult = TInput>(
    typeOrToken: Type<TInput> | Function | string | symbol,
  ): TResult;

  /**
   * 获取 Provider 实例（带选项）
   *
   * @param typeOrToken - 类型或令牌
   * @param options - 获取选项，strict 为严格模式，each 为 false 或 undefined
   * @returns 单个实例
   */
  get<TInput = any, TResult = TInput>(
    typeOrToken: Type<TInput> | Function | string | symbol,
    options: { strict?: boolean; each?: undefined | false },
  ): TResult;

  /**
   * 获取所有 Provider 实例
   *
   * @param typeOrToken - 类型或令牌
   * @param options - 获取选项，each 为 true 时返回数组
   * @returns 实例数组
   *
   * @example
   * ```typescript
   * // 获取所有实现某接口的实例
   * const allHandlers = app.get(EVENT_HANDLER, { each: true });
   * ```
   */
  get<TInput = any, TResult = TInput>(
    typeOrToken: Type<TInput> | Function | string | symbol,
    options: { strict?: boolean; each: true },
  ): Array<TResult>;

  /**
   * 获取 Provider 实例（通用方法）
   *
   * @param typeOrToken - 类型或令牌
   * @param options - 获取或解析选项
   * @returns 单个实例或实例数组
   */
  get<TInput = any, TResult = TInput>(
    typeOrToken: Type<TInput> | Function | string | symbol,
    options?: GetOrResolveOptions,
  ): TResult | Array<TResult>;

  /**
   * 解析瞬态或请求作用域的 Provider 实例
   *
   * 与 `get()` 不同，`resolve()` 每次调用都会返回一个新实例（对于瞬态作用域）
   * 或特定请求上下文的实例（对于请求作用域）。
   *
   * @typeParam TInput - 输入类型
   * @typeParam TResult - 返回类型
   * @param typeOrToken - 类型、函数、字符串或符号令牌
   * @returns Promise，解析为请求的实例
   *
   * @example
   * ```typescript
   * // 解析瞬态作用域的服务
   * const instance1 = await app.resolve(TransientService);
   * const instance2 = await app.resolve(TransientService);
   * console.log(instance1 === instance2);  // false
   * ```
   */
  resolve<TInput = any, TResult = TInput>(
    typeOrToken: Type<TInput> | Function | string | symbol,
  ): Promise<TResult>;

  /**
   * 解析特定上下文 ID 的 Provider 实例
   *
   * @param typeOrToken - 类型或令牌
   * @param contextId - 上下文 ID
   * @returns Promise，解析为请求的实例
   *
   * @example
   * ```typescript
   * import { ContextIdFactory } from '@nestjs/core';
   *
   * const contextId = ContextIdFactory.create();
   * const requestService = await app.resolve(RequestScopedService, contextId);
   * ```
   */
  resolve<TInput = any, TResult = TInput>(
    typeOrToken: Type<TInput> | Function | string | symbol,
    contextId?: { id: number },
  ): Promise<TResult>;

  /**
   * 解析 Provider 实例（带选项）
   */
  resolve<TInput = any, TResult = TInput>(
    typeOrToken: Type<TInput> | Function | string | symbol,
    contextId?: { id: number },
    options?: { strict?: boolean; each?: undefined | false },
  ): Promise<TResult>;

  /**
   * 解析所有 Provider 实例
   */
  resolve<TInput = any, TResult = TInput>(
    typeOrToken: Type<TInput> | Function | string | symbol,
    contextId?: { id: number },
    options?: { strict?: boolean; each: true },
  ): Promise<Array<TResult>>;

  /**
   * 解析 Provider 实例（通用方法）
   */
  resolve<TInput = any, TResult = TInput>(
    typeOrToken: Type<TInput> | Function | string | symbol,
    contextId?: { id: number },
    options?: GetOrResolveOptions,
  ): Promise<TResult | Array<TResult>>;

  /**
   * 为给定的上下文 ID 注册请求/上下文对象
   *
   * 用于在 DI 容器子树中注册请求对象，使请求作用域的 Provider 可以访问它。
   *
   * @typeParam T - 请求对象类型
   * @param request - 要注册的请求对象
   * @param contextId - 上下文 ID
   *
   * @example
   * ```typescript
   * import { ContextIdFactory } from '@nestjs/core';
   *
   * const contextId = ContextIdFactory.create();
   * app.registerRequestByContextId({ user: { id: 1 } }, contextId);
   *
   * const userService = await app.resolve(UserService, contextId);
   * ```
   */
  registerRequestByContextId<T = any>(
    request: T,
    contextId: { id: number },
  ): void;

  /**
   * 终止应用程序
   *
   * 关闭应用程序，触发所有关闭生命周期钩子。
   *
   * @returns Promise，在关闭完成后解析
   *
   * @example
   * ```typescript
   * // 优雅关闭
   * process.on('SIGTERM', async () => {
   *   await app.close();
   *   process.exit(0);
   * });
   * ```
   */
  close(): Promise<void>;

  /**
   * 设置自定义日志服务
   *
   * 如果启用了自动刷新，则会刷新缓冲的日志。
   *
   * @param logger - 日志服务实例、日志级别数组或 false（禁用日志）
   *
   * @example
   * ```typescript
   * // 使用自定义日志服务
   * app.useLogger(new MyCustomLogger());
   *
   * // 设置日志级别
   * app.useLogger(['error', 'warn']);
   *
   * // 禁用日志
   * app.useLogger(false);
   * ```
   */
  useLogger(logger: LoggerService | LogLevel[] | false): void;

  /**
   * 刷新缓冲的日志并分离缓冲区
   *
   * 当使用 `bufferLogs: true` 选项时，调用此方法输出所有缓冲的日志。
   *
   * @example
   * ```typescript
   * const app = await NestFactory.create(AppModule, {
   *   bufferLogs: true,
   * });
   *
   * // 初始化完成后刷新日志
   * await app.init();
   * app.flushLogs();
   * ```
   */
  flushLogs(): void;

  /**
   * 启用关闭钩子
   *
   * 启用后，当进程接收到关闭信号时，将调用 Provider 的 `onApplicationShutdown` 方法。
   *
   * @param signals - 要监听的系统信号，如 SIGTERM、SIGINT
   * @param options - 关闭钩子行为的配置选项
   * @returns 应用上下文实例（支持链式调用）
   *
   * @example
   * ```typescript
   * // 启用默认信号处理
   * app.enableShutdownHooks();
   *
   * // 指定要监听的信号
   * app.enableShutdownHooks(['SIGTERM', 'SIGINT']);
   *
   * // 带选项的配置
   * app.enableShutdownHooks(['SIGTERM'], {
   *   useProcessExit: true,  // 使用 process.exit() 而不是 process.kill()
   * });
   * ```
   */
  enableShutdownHooks(
    signals?: ShutdownSignal[] | string[],
    options?: ShutdownHooksOptions,
  ): this;

  /**
   * 初始化 Nest 应用程序
   *
   * 调用 Nest 生命周期事件。通常不需要直接调用此方法，
   * 因为 `listen()` 会自动调用它。
   *
   * @returns Promise，解析为 NestApplicationContext 实例
   *
   * @example
   * ```typescript
   * const app = await NestFactory.create(AppModule);
   *
   * // 手动初始化（通常不需要）
   * await app.init();
   *
   * // 执行一些初始化后的操作
   * const userService = app.get(UserService);
   * await userService.seedDatabase();
   *
   * await app.listen(3000);
   * ```
   */
  init(): Promise<this>;
}
