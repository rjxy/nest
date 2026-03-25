/**
 * @module @nestjs/core/errors/exceptions-zone
 * @description 异常区域 - NestJS 框架的异常安全执行环境
 *
 * ExceptionsZone 提供了一个安全的执行环境，用于包装可能抛出异常的代码。
 * 它确保异常被正确捕获、记录，并执行清理操作。主要用于应用启动阶段。
 *
 * @remarks
 * 异常区域的核心功能：
 * 1. 捕获同步和异步代码中的异常
 * 2. 通过 ExceptionHandler 记录异常信息
 * 3. 可选地刷新日志缓冲区
 * 4. 执行自定义清理回调（如进程退出）
 *
 * @example 基本用法
 * ```typescript
 * import { ExceptionsZone } from '@nestjs/core/errors/exceptions-zone';
 *
 * // 同步执行
 * ExceptionsZone.run(
 *   () => {
 *     // 应用初始化代码
 *     const app = new Application();
 *     app.init();
 *   },
 *   (err) => process.exit(1), // 发生错误时退出进程
 *   true, // 自动刷新日志
 * );
 *
 * // 异步执行
 * await ExceptionsZone.asyncRun(
 *   async () => {
 *     const app = await NestFactory.create(AppModule);
 *     await app.listen(3000);
 *   },
 *   (err) => process.exit(1),
 *   true,
 * );
 * ```
 */
import { Logger } from '@nestjs/common';
import { ExceptionHandler } from './exception-handler';

/**
 * 默认清理函数
 *
 * 当发生异常且未提供自定义清理函数时，默认执行进程退出。
 * 退出代码为 1，表示异常终止。
 */
const DEFAULT_TEARDOWN = () => process.exit(1);

/**
 * 异常区域类
 *
 * 提供静态方法来安全地执行可能抛出异常的代码。
 * 所有异常都会被捕获并通过统一的处理流程进行处理。
 *
 * @remarks
 * 使用场景：
 * - 应用启动阶段的初始化代码
 * - 需要确保异常被正确记录和处理的关键代码路径
 * - 需要在异常发生时执行清理操作的场景
 *
 * @example 自定义清理逻辑
 * ```typescript
 * ExceptionsZone.run(
 *   () => initializeApplication(),
 *   (error) => {
 *     // 自定义清理逻辑
 *     console.error('Fatal error:', error.message);
 *     closeDatabase();
 *     closeConnections();
 *     process.exit(1);
 *   },
 *   true,
 * );
 * ```
 *
 * @example 不退出进程的异常处理
 * ```typescript
 * ExceptionsZone.run(
 *   () => riskyOperation(),
 *   (error) => {
 *     // 记录错误但不退出进程
 *     sendAlertToAdmin(error);
 *   },
 *   false, // 不自动刷新日志
 * );
 * ```
 */
export class ExceptionsZone {
  /**
   * 静态异常处理器实例
   *
   * 用于处理在异常区域内捕获的所有异常。
   */
  private static readonly exceptionHandler = new ExceptionHandler();

  /**
   * 在异常安全区域中同步执行回调函数
   *
   * 该方法包装同步代码，捕获可能抛出的异常，并执行相应的处理流程。
   *
   * @param callback - 需要执行的同步回调函数
   * @param teardown - 异常发生时的清理回调，默认为退出进程
   * @param autoFlushLogs - 是否在异常发生后自动刷新日志缓冲区
   *
   * @example 同步初始化
   * ```typescript
   * ExceptionsZone.run(
   *   () => {
   *     // 同步初始化代码
   *     validateConfiguration();
   *     setupMiddleware();
   *     registerRoutes();
   *   },
   *   (err) => {
   *     console.error('Initialization failed');
   *     process.exit(1);
   *   },
   *   true,
   * );
   * ```
   *
   * @example 配置验证
   * ```typescript
   * ExceptionsZone.run(
   *   () => {
   *     const config = loadConfig();
   *     if (!config.databaseUrl) {
   *       throw new Error('DATABASE_URL is required');
   *     }
   *   },
   *   () => process.exit(1),
   *   true,
   * );
   * ```
   */
  public static run(
    callback: () => void,
    teardown: (err: any) => void = DEFAULT_TEARDOWN,
    autoFlushLogs: boolean,
  ) {
    try {
      callback();
    } catch (e) {
      this.exceptionHandler.handle(e);
      if (autoFlushLogs) {
        Logger.flush();
      }
      teardown(e);
    }
  }

  /**
   * 在异常安全区域中异步执行回调函数
   *
   * 该方法包装异步代码，捕获 Promise 拒绝和抛出的异常，
   * 并执行相应的处理流程。
   *
   * @param callback - 需要执行的异步回调函数
   * @param teardown - 异常发生时的清理回调，默认为退出进程
   * @param autoFlushLogs - 是否在异常发生后自动刷新日志缓冲区
   *
   * @example 异步应用启动
   * ```typescript
   * await ExceptionsZone.asyncRun(
   *   async () => {
   *     const app = await NestFactory.create(AppModule);
   *
   *     // 配置应用
   *     app.useGlobalPipes(new ValidationPipe());
   *     app.enableCors();
   *
   *     // 启动监听
   *     await app.listen(3000);
   *     console.log('Application is running on port 3000');
   *   },
   *   (err) => {
   *     console.error('Failed to start application:', err);
   *     process.exit(1);
   *   },
   *   true,
   * );
   * ```
   *
   * @example 数据库连接
   * ```typescript
   * await ExceptionsZone.asyncRun(
   *   async () => {
   *     await mongoose.connect(process.env.MONGODB_URI);
   *     console.log('Connected to MongoDB');
   *   },
   *   async (err) => {
   *     console.error('Database connection failed');
   *     await cleanup();
   *     process.exit(1);
   *   },
   *   true,
   * );
   * ```
   *
   * @example 带重试机制的启动
   * ```typescript
   * let retries = 3;
   *
   * while (retries > 0) {
   *   try {
   *     await ExceptionsZone.asyncRun(
   *       async () => {
   *         await connectToService();
   *       },
   *       () => {
   *         retries--;
   *         if (retries === 0) process.exit(1);
   *       },
   *       false,
   *     );
   *     break; // 成功连接，退出循环
   *   } catch {
   *     await delay(1000); // 等待后重试
   *   }
   * }
   * ```
   */
  public static async asyncRun(
    callback: () => Promise<void>,
    teardown: (err: any) => void = DEFAULT_TEARDOWN,
    autoFlushLogs: boolean,
  ) {
    try {
      await callback();
    } catch (e) {
      this.exceptionHandler.handle(e);
      if (autoFlushLogs) {
        Logger.flush();
      }
      teardown(e);
    }
  }
}
