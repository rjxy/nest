/**
 * @fileoverview Catch 异常捕获装饰器
 *
 * @Catch() 装饰器用于将一个类标记为异常过滤器（Exception Filter）。
 * 异常过滤器负责处理应用中抛出的异常，可以自定义异常响应格式。
 *
 * 核心概念:
 * - 异常过滤器（Exception Filter）: 捕获和处理异常的处理器
 * - 异常类型（Exception Types）: 指定过滤器要捕获的异常类型
 * - 异常层（Exception Layer）: NestJS 请求处理管道的最后一环
 *
 * 工作原理:
 * 1. @Catch() 标记类为异常过滤器
 * 2. 指定要捕获的异常类型（可以捕获多种类型）
 * 3. 实现 ExceptionFilter 接口的 catch() 方法
 * 4. 使用 @UseFilters() 应用到控制器或方法
 *
 * 元数据存储:
 * - CATCH_WATERMARK: 标记类为异常过滤器
 * - FILTER_CATCH_EXCEPTIONS: 存储要捕获的异常类型列表
 */

import { CATCH_WATERMARK, FILTER_CATCH_EXCEPTIONS } from '../../constants';
import { Type, Abstract } from '../../interfaces';

/**
 * @Catch() 装饰器
 *
 * 将一个类标记为 NestJS 异常过滤器。
 * 被装饰的类必须实现 ExceptionFilter 接口。
 *
 * @param exceptions 要捕获的异常类型列表（可选）
 *                   - 不传参数: 捕获所有异常
 *                   - 传入异常类型: 只捕获指定类型的异常
 *
 * @returns ClassDecorator 类装饰器
 *
 * @example
 * ```typescript
 * // 场景1: 捕获特定类型的异常
 *
 * import {
 *   ExceptionFilter,
 *   Catch,
 *   ArgumentsHost,
 *   HttpException,
 *   HttpStatus,
 * } from '@nestjs/common';
 * import { Response } from 'express';
 *
 * @Catch(HttpException)
 * export class HttpExceptionFilter implements ExceptionFilter {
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
 *
 * // 使用方式
 * @Controller('users')
 * @UseFilters(HttpExceptionFilter)
 * export class UsersController {}
 * ```
 *
 * @example
 * ```typescript
 * // 场景2: 捕获所有异常（全局异常处理）
 *
 * @Catch()
 * export class AllExceptionsFilter implements ExceptionFilter {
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
 *     const message =
 *       exception instanceof HttpException
 *         ? exception.message
 *         : '服务器内部错误';
 *
 *     // 记录错误日志
 *     console.error('Exception caught:', exception);
 *
 *     response.status(status).json({
 *       statusCode: status,
 *       timestamp: new Date().toISOString(),
 *       path: request.url,
 *       message,
 *     });
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景3: 捕获多种类型的异常
 *
 * import { QueryFailedError } from 'typeorm';
 *
 * @Catch(HttpException, QueryFailedError)
 * export class DatabaseExceptionFilter implements ExceptionFilter {
 *   catch(exception: HttpException | QueryFailedError, host: ArgumentsHost) {
 *     const ctx = host.switchToHttp();
 *     const response = ctx.getResponse<Response>();
 *
 *     if (exception instanceof QueryFailedError) {
 *       // 处理数据库错误
 *       response.status(500).json({
 *         statusCode: 500,
 *         message: '数据库操作失败',
 *         error: 'Database Error',
 *       });
 *     } else {
 *       // 处理 HTTP 异常
 *       response.status(exception.getStatus()).json(exception.getResponse());
 *     }
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景4: 自定义业务异常
 *
 * // 自定义异常类
 * export class BusinessException extends Error {
 *   constructor(
 *     public readonly code: string,
 *     public readonly message: string,
 *   ) {
 *     super(message);
 *   }
 * }
 *
 * // 业务异常过滤器
 * @Catch(BusinessException)
 * export class BusinessExceptionFilter implements ExceptionFilter {
 *   catch(exception: BusinessException, host: ArgumentsHost) {
 *     const ctx = host.switchToHttp();
 *     const response = ctx.getResponse<Response>();
 *
 *     response.status(400).json({
 *       success: false,
 *       code: exception.code,
 *       message: exception.message,
 *       timestamp: new Date().toISOString(),
 *     });
 *   }
 * }
 *
 * // 使用
 * @Controller('orders')
 * @UseFilters(BusinessExceptionFilter)
 * export class OrdersController {
 *   @Post()
 *   createOrder() {
 *     throw new BusinessException('INSUFFICIENT_STOCK', '库存不足');
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景5: 全局注册异常过滤器
 *
 * // main.ts
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule);
 *
 *   // 方式1: 直接实例化（不能注入依赖）
 *   app.useGlobalFilters(new AllExceptionsFilter());
 *
 *   // 方式2: 通过模块注册（可以注入依赖）
 *   // 在 AppModule 中注册
 *   await app.listen(3000);
 * }
 *
 * // app.module.ts - 可注入的全局过滤器
 * @Module({
 *   providers: [
 *     {
 *       provide: APP_FILTER,
 *       useClass: AllExceptionsFilter,
 *     },
 *   ],
 * })
 * export class AppModule {}
 * ```
 *
 * @example
 * ```typescript
 * // 场景6: 在过滤器中注入依赖
 *
 * @Catch()
 * export class LoggingExceptionFilter implements ExceptionFilter {
 *   constructor(
 *     private readonly logger: LoggerService,
 *     private readonly configService: ConfigService,
 *   ) {}
 *
 *   catch(exception: unknown, host: ArgumentsHost) {
 *     const ctx = host.switchToHttp();
 *     const response = ctx.getResponse<Response>();
 *
 *     // 使用注入的日志服务
 *     this.logger.error('Exception caught', {
 *       exception,
 *       stack: exception instanceof Error ? exception.stack : undefined,
 *     });
 *
 *     const isDev = this.configService.get('NODE_ENV') === 'development';
 *
 *     response.status(500).json({
 *       message: '服务器错误',
 *       // 开发环境下返回详细错误信息
 *       ...(isDev && { debug: String(exception) }),
 *     });
 *   }
 * }
 * ```
 */
export function Catch(
  ...exceptions: Array<Type<any> | Abstract<any>>
): ClassDecorator {
  return (target: object) => {
    // 标记该类为异常过滤器（WATERMARK 水印标记）
    // IoC 容器和异常处理器会识别这个标记
    Reflect.defineMetadata(CATCH_WATERMARK, true, target);

    // 存储要捕获的异常类型列表
    // 如果为空数组，表示捕获所有异常
    Reflect.defineMetadata(FILTER_CATCH_EXCEPTIONS, exceptions, target);
  };
}
