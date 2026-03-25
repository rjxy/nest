import { LoggerService, LogLevel } from '../services/logger.service';

/**
 * NestJS 应用上下文选项类
 *
 * 定义创建 NestJS 应用上下文时的配置选项。这些选项控制应用程序的核心行为，
 * 如日志记录、错误处理、预览模式等。
 *
 * @remarks
 * 应用上下文选项适用于所有类型的 NestJS 应用程序：
 * - HTTP 应用（NestFactory.create）
 * - 微服务（NestFactory.createMicroservice）
 * - 独立应用（NestFactory.createApplicationContext）
 *
 * @example
 * ```typescript
 * import { NestFactory } from '@nestjs/core';
 * import { AppModule } from './app.module';
 *
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule, {
 *     logger: ['error', 'warn'],  // 只记录错误和警告
 *     abortOnError: false,  // 不在错误时退出进程
 *     bufferLogs: true,  // 缓冲日志
 *   });
 *
 *   await app.listen(3000);
 * }
 * bootstrap();
 * ```
 *
 * @example
 * ```typescript
 * // 使用自定义日志服务
 * import { LoggerService } from '@nestjs/common';
 *
 * class MyLogger implements LoggerService {
 *   log(message: any, ...optionalParams: any[]) {
 *     console.log('[自定义]', message, ...optionalParams);
 *   }
 *   error(message: any, ...optionalParams: any[]) {
 *     console.error('[自定义错误]', message, ...optionalParams);
 *   }
 *   warn(message: any, ...optionalParams: any[]) {
 *     console.warn('[自定义警告]', message, ...optionalParams);
 *   }
 * }
 *
 * const app = await NestFactory.create(AppModule, {
 *   logger: new MyLogger(),
 * });
 * ```
 *
 * @example
 * ```typescript
 * // 在测试环境中使用
 * const app = await NestFactory.create(AppModule, {
 *   logger: false,  // 禁用日志
 *   forceConsole: true,  // 使用 console.log 而不是 process.stdout
 * });
 * ```
 *
 * @publicApi
 */
export class NestApplicationContextOptions {
  /**
   * 指定要使用的日志记录器
   *
   * 可以传入：
   * - `LoggerService` 实例：自定义日志服务
   * - `LogLevel[]`：日志级别数组，如 `['error', 'warn', 'log']`
   * - `false`：完全关闭日志记录
   *
   * @example
   * ```typescript
   * // 使用日志级别数组
   * logger: ['error', 'warn', 'log', 'debug', 'verbose']
   *
   * // 使用自定义日志服务
   * logger: new MyCustomLogger()
   *
   * // 禁用日志
   * logger: false
   * ```
   */
  logger?: LoggerService | LogLevel[] | false;

  /**
   * 是否在错误时中止进程
   *
   * 默认情况下，发生错误时进程会退出。
   * 设置为 `false` 可以覆盖默认行为，此时 Nest 不会退出应用程序，
   * 而是重新抛出异常。
   *
   * @default true
   *
   * @example
   * ```typescript
   * // 在测试环境中，可能希望捕获错误而不是退出
   * const app = await NestFactory.create(AppModule, {
   *   abortOnError: false,
   * });
   * ```
   */
  abortOnError?: boolean | undefined;

  /**
   * 是否缓冲日志
   *
   * 如果启用，日志将被缓冲，直到调用 `Logger#flush` 方法。
   * 这对于确保所有日志在应用程序完全初始化后一起输出很有用。
   *
   * @default false
   *
   * @example
   * ```typescript
   * const app = await NestFactory.create(AppModule, {
   *   bufferLogs: true,
   * });
   *
   * // 手动刷新日志
   * app.flushLogs();
   * ```
   */
  bufferLogs?: boolean;

  /**
   * 是否自动刷新日志
   *
   * 如果启用，当应用程序初始化过程完成或失败时，
   * 日志将自动刷新并分离缓冲区。
   *
   * @default true
   */
  autoFlushLogs?: boolean;

  /**
   * 是否以预览模式运行应用程序
   *
   * 在预览模式下，providers/controllers 不会被实例化和解析。
   * 这对于分析模块结构而不实际启动应用程序很有用。
   *
   * @default false
   *
   * @example
   * ```typescript
   * // 用于分析应用程序结构
   * const app = await NestFactory.create(AppModule, {
   *   preview: true,
   * });
   * ```
   */
  preview?: boolean;

  /**
   * 是否生成序列化的依赖图快照
   *
   * 启用后会生成应用程序的依赖关系图，可用于调试和可视化。
   *
   * @default false
   *
   * @example
   * ```typescript
   * const app = await NestFactory.create(AppModule, {
   *   snapshot: true,
   * });
   * ```
   */
  snapshot?: boolean;

  /**
   * 模块 ID 生成算法
   *
   * 决定使用什么算法来生成模块 ID：
   * - `deep-hash`：基于序列化的模块定义生成模块 ID
   * - `reference`：每个模块根据其引用获得唯一 ID
   *
   * @default 'reference'
   */
  moduleIdGeneratorAlgorithm?: 'deep-hash' | 'reference';

  /**
   * 应用上下文检测配置
   *
   * 此选项允许你为应用上下文添加自定义检测逻辑。
   */
  instrument?: {
    /**
     * 实例装饰器函数
     *
     * 用于装饰应用上下文创建的每个实例的函数。
     * 可以用于向实例添加自定义属性或方法。
     *
     * @param instance - 要装饰的实例
     * @returns 装饰后的实例
     *
     * @example
     * ```typescript
     * const app = await NestFactory.create(AppModule, {
     *   instrument: {
     *     instanceDecorator: (instance) => {
     *       // 添加追踪或监控逻辑
     *       return new Proxy(instance, {
     *         get(target, prop) {
     *           console.log(`访问属性: ${String(prop)}`);
     *           return target[prop];
     *         },
     *       });
     *     },
     *   },
     * });
     * ```
     */
    instanceDecorator: (instance: unknown) => unknown;
  };

  /**
   * 是否强制使用 console 输出
   *
   * 如果启用，将强制在默认 ConsoleLogger 中使用 console.log/console.error
   * 而不是 process.stdout/stderr.write。
   * 这对于像 Jest 这样可以缓冲控制台调用的测试环境很有用。
   *
   * @default false
   *
   * @example
   * ```typescript
   * // 在 Jest 测试中使用
   * const app = await NestFactory.create(AppModule, {
   *   forceConsole: true,
   * });
   * ```
   */
  forceConsole?: boolean;
}
