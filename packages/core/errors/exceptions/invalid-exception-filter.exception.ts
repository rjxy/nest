/**
 * @module @nestjs/core/errors/exceptions/invalid-exception-filter.exception
 * @description 无效异常过滤器异常 - 当 @UseFilters 接收无效参数时抛出
 *
 * InvalidExceptionFilterException 在使用 @UseFilters() 装饰器时
 * 传入无效的异常过滤器时被抛出。
 *
 * @remarks
 * 有效的异常过滤器必须：
 * - 实现 ExceptionFilter 接口
 * - 包含 catch(exception, host) 方法
 * - 使用 @Catch() 装饰器指定要捕获的异常类型
 *
 * @example 错误用法
 * ```typescript
 * // ❌ 错误: 普通类没有实现 ExceptionFilter 接口
 * class NotAFilter {}
 *
 * @UseFilters(NotAFilter)
 * @Controller()
 * class AppController {}
 * // 抛出: InvalidExceptionFilterException
 * ```
 *
 * @example 正确用法
 * ```typescript
 * import {
 *   Catch,
 *   ExceptionFilter,
 *   ArgumentsHost,
 *   HttpException,
 * } from '@nestjs/common';
 *
 * // ✅ 正确: 实现 ExceptionFilter 接口
 * @Catch(HttpException)
 * class HttpExceptionFilter implements ExceptionFilter {
 *   catch(exception: HttpException, host: ArgumentsHost) {
 *     const ctx = host.switchToHttp();
 *     const response = ctx.getResponse();
 *     const status = exception.getStatus();
 *
 *     response.status(status).json({
 *       statusCode: status,
 *       message: exception.message,
 *     });
 *   }
 * }
 *
 * @UseFilters(HttpExceptionFilter)
 * @Controller()
 * class AppController {}
 * ```
 */
import { RuntimeException } from './runtime.exception';
import { INVALID_EXCEPTION_FILTER } from '../messages';

/**
 * 无效异常过滤器异常类
 *
 * 当 @UseFilters() 装饰器接收到无效的异常过滤器时抛出。
 *
 * @extends RuntimeException
 *
 * @remarks
 * 异常过滤器的作用：
 * - 捕获应用中抛出的异常
 * - 转换异常为用户友好的响应
 * - 记录异常日志
 * - 实现自定义错误处理逻辑
 *
 * @example 完整的异常过滤器示例
 * ```typescript
 * import {
 *   ExceptionFilter,
 *   Catch,
 *   ArgumentsHost,
 *   HttpException,
 *   HttpStatus,
 *   Logger,
 * } from '@nestjs/common';
 * import { Request, Response } from 'express';
 *
 * @Catch(HttpException)
 * export class HttpExceptionFilter implements ExceptionFilter {
 *   private readonly logger = new Logger(HttpExceptionFilter.name);
 *
 *   catch(exception: HttpException, host: ArgumentsHost) {
 *     const ctx = host.switchToHttp();
 *     const response = ctx.getResponse<Response>();
 *     const request = ctx.getRequest<Request>();
 *     const status = exception.getStatus();
 *     const exceptionResponse = exception.getResponse();
 *
 *     // 记录错误日志
 *     this.logger.error(
 *       `${request.method} ${request.url} - ${status}`,
 *       exception.stack,
 *     );
 *
 *     // 返回格式化的错误响应
 *     response.status(status).json({
 *       statusCode: status,
 *       timestamp: new Date().toISOString(),
 *       path: request.url,
 *       message: typeof exceptionResponse === 'string'
 *         ? exceptionResponse
 *         : (exceptionResponse as any).message,
 *     });
 *   }
 * }
 * ```
 *
 * @example 全局异常过滤器
 * ```typescript
 * // 在 main.ts 中注册全局过滤器
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule);
 *
 *   // 方式1: 直接实例化
 *   app.useGlobalFilters(new HttpExceptionFilter());
 *
 *   // 方式2: 通过依赖注入（推荐）
 *   // 在模块中注册
 *   // providers: [
 *   //   { provide: APP_FILTER, useClass: HttpExceptionFilter },
 *   // ]
 *
 *   await app.listen(3000);
 * }
 * ```
 *
 * @example 捕获所有异常
 * ```typescript
 * @Catch()  // 不指定类型，捕获所有异常
 * export class AllExceptionsFilter implements ExceptionFilter {
 *   catch(exception: unknown, host: ArgumentsHost) {
 *     const ctx = host.switchToHttp();
 *     const response = ctx.getResponse();
 *
 *     const status = exception instanceof HttpException
 *       ? exception.getStatus()
 *       : HttpStatus.INTERNAL_SERVER_ERROR;
 *
 *     const message = exception instanceof Error
 *       ? exception.message
 *       : 'Internal server error';
 *
 *     response.status(status).json({
 *       statusCode: status,
 *       message,
 *     });
 *   }
 * }
 * ```
 */
export class InvalidExceptionFilterException extends RuntimeException {
  /**
   * 创建无效异常过滤器异常实例
   *
   * @example
   * ```typescript
   * throw new InvalidExceptionFilterException();
   * // 消息: "Invalid exception filters (@UseFilters())."
   * ```
   */
  constructor() {
    super(INVALID_EXCEPTION_FILTER);
  }
}
