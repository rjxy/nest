/**
 * @module @nestjs/core/errors/exception-handler
 * @description 异常处理器 - NestJS 框架内部的异常处理基础类
 *
 * ExceptionHandler 是框架内部用于处理异常的基础组件，它通过 Logger 服务
 * 将异常信息输出到控制台。主要用于 ExceptionsZone 中捕获的异常。
 *
 * @example 基本用法
 * ```typescript
 * import { ExceptionHandler } from '@nestjs/core/errors/exception-handler';
 *
 * const handler = new ExceptionHandler();
 *
 * try {
 *   // 可能抛出异常的代码
 *   throw new Error('Something went wrong');
 * } catch (error) {
 *   handler.handle(error);
 * }
 * ```
 *
 * @example 在自定义启动逻辑中使用
 * ```typescript
 * async function bootstrap() {
 *   const handler = new ExceptionHandler();
 *
 *   try {
 *     const app = await NestFactory.create(AppModule);
 *     await app.listen(3000);
 *   } catch (error) {
 *     handler.handle(error);
 *     process.exit(1);
 *   }
 * }
 * ```
 */
import { Logger } from '@nestjs/common/services/logger.service';

/**
 * 异常处理器类
 *
 * 提供统一的异常处理机制，将异常信息通过 Logger 服务输出。
 * 这是 NestJS 框架内部异常处理的基础组件。
 *
 * @remarks
 * - 使用静态 Logger 实例，所有异常处理器共享同一个日志记录器
 * - 日志上下文名称为 'ExceptionHandler'
 * - 主要被 ExceptionsZone 使用来处理应用启动阶段的异常
 *
 * @example 异常处理流程
 * ```typescript
 * // 1. 创建处理器实例
 * const exceptionHandler = new ExceptionHandler();
 *
 * // 2. 处理异常
 * try {
 *   await someAsyncOperation();
 * } catch (error) {
 *   // 输出格式: [Nest] PID - ERROR [ExceptionHandler] Error: 错误消息
 *   exceptionHandler.handle(error);
 * }
 * ```
 *
 * @example 与 ExceptionsZone 配合使用
 * ```typescript
 * // ExceptionsZone 内部使用 ExceptionHandler
 * ExceptionsZone.run(
 *   () => {
 *     // 应用初始化代码
 *   },
 *   (err) => {
 *     // 清理代码
 *     process.exit(1);
 *   },
 *   true, // autoFlushLogs
 * );
 * ```
 */
export class ExceptionHandler {
  /**
   * 静态日志记录器实例
   *
   * 使用 'ExceptionHandler' 作为上下文名称，便于在日志中识别异常来源。
   * 所有 ExceptionHandler 实例共享此日志记录器。
   */
  private static readonly logger = new Logger(ExceptionHandler.name);

  /**
   * 处理异常
   *
   * 将异常信息通过 Logger.error() 方法输出到控制台。
   * 异常对象会被完整记录，包括错误消息和堆栈跟踪。
   *
   * @param exception - 需要处理的异常对象
   *
   * @example
   * ```typescript
   * const handler = new ExceptionHandler();
   *
   * // 处理标准 Error
   * handler.handle(new Error('Database connection failed'));
   *
   * // 处理自定义异常
   * handler.handle(new RuntimeException('Invalid configuration'));
   *
   * // 处理 NestJS HTTP 异常
   * handler.handle(new HttpException('Not Found', 404));
   * ```
   */
  public handle(exception: Error) {
    ExceptionHandler.logger.error(exception);
  }
}
