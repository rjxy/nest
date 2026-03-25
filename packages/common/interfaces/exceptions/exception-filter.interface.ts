import { ArgumentsHost } from '../features/arguments-host.interface';

/**
 * 异常过滤器接口
 *
 * 定义异常过滤器的实现规范。异常过滤器用于处理应用程序中抛出的异常，
 * 提供统一的异常处理机制，可以自定义异常响应格式、记录日志等。
 *
 * @typeParam T - 要处理的异常类型，默认为 `any`
 *
 * @remarks
 * 异常过滤器是 NestJS 异常处理层的核心组件，具有以下特点：
 * - 可以捕获特定类型的异常或所有异常
 * - 可以访问请求/响应对象进行自定义处理
 * - 可以通过 `@Catch()` 装饰器指定要捕获的异常类型
 * - 可以应用于方法、控制器或全局级别
 *
 * 异常处理的执行顺序：
 * 1. 方法级异常过滤器
 * 2. 控制器级异常过滤器
 * 3. 全局异常过滤器
 *
 * @example
 * ```typescript
 * import {
 *   ExceptionFilter,
 *   Catch,
 *   ArgumentsHost,
 *   HttpException,
 *   HttpStatus,
 * } from '@nestjs/common';
 * import { Request, Response } from 'express';
 *
 * // 捕获所有 HttpException
 * @Catch(HttpException)
 * export class HttpExceptionFilter implements ExceptionFilter<HttpException> {
 *   catch(exception: HttpException, host: ArgumentsHost) {
 *     const ctx = host.switchToHttp();
 *     const response = ctx.getResponse<Response>();
 *     const request = ctx.getRequest<Request>();
 *     const status = exception.getStatus();
 *
 *     response.status(status).json({
 *       statusCode: status,
 *       timestamp: new Date().toISOString(),
 *       path: request.url,
 *       message: exception.message,
 *     });
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 捕获所有异常（全局异常过滤器）
 * @Catch()
 * export class AllExceptionsFilter implements ExceptionFilter {
 *   constructor(private readonly logger: LoggerService) {}
 *
 *   catch(exception: unknown, host: ArgumentsHost) {
 *     const ctx = host.switchToHttp();
 *     const response = ctx.getResponse<Response>();
 *     const request = ctx.getRequest<Request>();
 *
 *     const status =
 *       exception instanceof HttpException
 *         ? exception.getStatus()
 *         : HttpStatus.INTERNAL_SERVER_ERROR;
 *
 *     // 记录错误日志
 *     this.logger.error(
 *       `${request.method} ${request.url}`,
 *       exception instanceof Error ? exception.stack : '未知错误',
 *     );
 *
 *     response.status(status).json({
 *       statusCode: status,
 *       timestamp: new Date().toISOString(),
 *       path: request.url,
 *     });
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 在控制器或方法上使用异常过滤器
 * @Controller('users')
 * @UseFilters(HttpExceptionFilter)  // 控制器级别
 * export class UsersController {
 *   @Get(':id')
 *   @UseFilters(new CustomFilter())  // 方法级别
 *   findOne(@Param('id') id: string) {
 *     throw new NotFoundException(`用户 ${id} 不存在`);
 *   }
 * }
 *
 * // 全局注册异常过滤器
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule);
 *   app.useGlobalFilters(new AllExceptionsFilter());
 *   await app.listen(3000);
 * }
 * ```
 *
 * @see {@link https://docs.nestjs.com/exception-filters | 异常过滤器文档}
 * @see ArgumentsHost - 用于访问请求参数的接口
 * @publicApi
 */
export interface ExceptionFilter<T = any> {
  /**
   * 异常捕获处理方法
   *
   * 当指定类型的异常被抛出时，此方法会被调用来处理异常。
   *
   * @param exception - 被捕获的异常实例
   * @param host - ArgumentsHost 对象，用于访问当前请求的参数
   *               可以通过它获取 Request、Response 等对象
   * @returns 可以返回任意类型的值，通常是 void 或 Promise<void>
   *
   * @example
   * ```typescript
   * catch(exception: HttpException, host: ArgumentsHost) {
   *   const ctx = host.switchToHttp();
   *   const response = ctx.getResponse();
   *   const status = exception.getStatus();
   *
   *   response.status(status).json({
   *     message: exception.message,
   *   });
   * }
   * ```
   */
  catch(exception: T, host: ArgumentsHost): any;
}
