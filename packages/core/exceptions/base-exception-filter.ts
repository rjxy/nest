/**
 * 基础异常过滤器模块
 *
 * 本模块提供了 NestJS 框架中处理 HTTP 异常的核心基础类。
 * BaseExceptionFilter 是所有异常过滤器的基类，负责捕获和处理应用程序中抛出的异常，
 * 并将它们转换为适当的 HTTP 响应。
 *
 * 核心概念：
 * - 异常过滤器（Exception Filter）：拦截应用中抛出的异常，进行统一处理
 * - HttpException：NestJS 内置的 HTTP 异常类，包含状态码和响应消息
 * - ArgumentsHost：提供访问底层请求/响应对象的抽象接口
 *
 * 使用示例：
 *
 * 1. 直接使用默认的异常处理：
 * ```typescript
 * // NestJS 默认会使用 BaseExceptionFilter 处理未捕获的异常
 * @Controller('users')
 * export class UsersController {
 *   @Get(':id')
 *   findOne(@Param('id') id: string) {
 *     throw new HttpException('用户不存在', HttpStatus.NOT_FOUND);
 *   }
 * }
 * ```
 *
 * 2. 继承 BaseExceptionFilter 创建自定义异常过滤器：
 * ```typescript
 * import { Catch, ArgumentsHost, HttpException } from '@nestjs/common';
 * import { BaseExceptionFilter } from '@nestjs/core';
 *
 * @Catch()
 * export class AllExceptionsFilter extends BaseExceptionFilter {
 *   catch(exception: unknown, host: ArgumentsHost) {
 *     // 自定义日志记录
 *     console.log('捕获到异常:', exception);
 *     // 调用父类处理
 *     super.catch(exception, host);
 *   }
 * }
 * ```
 *
 * 3. 在应用启动时全局注册：
 * ```typescript
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule);
 *   const httpAdapter = app.get(HttpAdapterHost);
 *   app.useGlobalFilters(new AllExceptionsFilter(httpAdapter.httpAdapter));
 *   await app.listen(3000);
 * }
 * ```
 *
 * @module BaseExceptionFilter
 */
import {
  ArgumentsHost,
  ExceptionFilter,
  HttpException,
  HttpServer,
  HttpStatus,
  Inject,
  IntrinsicException,
  Logger,
  Optional,
} from '@nestjs/common';
import { isObject } from '@nestjs/common/utils/shared.utils';
import { AbstractHttpAdapter } from '../adapters';
import { MESSAGES } from '../constants';
import { HttpAdapterHost } from '../helpers/http-adapter-host';

/**
 * 基础异常过滤器类
 *
 * 这是 NestJS 中处理 HTTP 异常的核心基类。它实现了 ExceptionFilter 接口，
 * 提供了默认的异常处理逻辑，能够：
 * - 处理 HttpException 类型的异常，返回相应的状态码和消息
 * - 处理未知异常，返回 500 内部服务器错误
 * - 记录错误日志（对于非内置异常）
 *
 * 工作流程：
 * 1. 接收异常和 ArgumentsHost
 * 2. 判断异常类型（HttpException 或未知异常）
 * 3. 构建响应消息体
 * 4. 检查响应头是否已发送
 * 5. 发送 HTTP 响应或结束响应流
 *
 * @template T 异常类型，默认为 any
 *
 * @example
 * // 创建一个扩展的异常过滤器，添加自定义错误响应格式
 * @Catch()
 * export class CustomExceptionFilter extends BaseExceptionFilter {
 *   catch(exception: unknown, host: ArgumentsHost) {
 *     const ctx = host.switchToHttp();
 *     const response = ctx.getResponse();
 *     const request = ctx.getRequest();
 *
 *     const status = exception instanceof HttpException
 *       ? exception.getStatus()
 *       : HttpStatus.INTERNAL_SERVER_ERROR;
 *
 *     const errorResponse = {
 *       code: status,
 *       timestamp: new Date().toISOString(),
 *       path: request.url,
 *       message: exception instanceof HttpException
 *         ? exception.message
 *         : '服务器内部错误',
 *     };
 *
 *     response.status(status).json(errorResponse);
 *   }
 * }
 */
export class BaseExceptionFilter<T = any> implements ExceptionFilter<T> {
  /**
   * 静态日志记录器实例
   * 用于记录异常处理过程中的错误信息
   */
  private static readonly logger = new Logger('ExceptionsHandler');

  /**
   * HTTP 适配器宿主
   * 通过依赖注入获取，用于在没有直接传入 applicationRef 时获取 HTTP 适配器
   * @Optional 装饰器表示这是一个可选依赖
   */
  @Optional()
  @Inject()
  protected readonly httpAdapterHost?: HttpAdapterHost;

  /**
   * 构造函数
   * @param applicationRef 可选的 HTTP 服务器引用，用于发送响应
   *
   * @example
   * // 方式1：通过 HttpAdapterHost 创建
   * const httpAdapterHost = app.get(HttpAdapterHost);
   * const filter = new BaseExceptionFilter(httpAdapterHost.httpAdapter);
   *
   * // 方式2：依赖注入自动获取 httpAdapterHost
   * @Module({
   *   providers: [
   *     {
   *       provide: APP_FILTER,
   *       useClass: MyExceptionFilter,
   *     },
   *   ],
   * })
   * export class AppModule {}
   */
  constructor(protected readonly applicationRef?: HttpServer) {}

  /**
   * 捕获并处理异常
   *
   * 这是 ExceptionFilter 接口的核心方法。当异常被抛出时，
   * NestJS 框架会调用此方法来处理异常。
   *
   * 处理逻辑：
   * 1. 如果异常不是 HttpException，则作为未知异常处理
   * 2. 如果是 HttpException，提取响应内容和状态码
   * 3. 检查响应头是否已发送，决定发送新响应还是结束响应流
   *
   * @param exception 捕获到的异常对象
   * @param host ArgumentsHost 对象，提供对请求/响应对象的访问
   *
   * @example
   * // 在控制器中抛出异常，会自动被此方法捕获处理
   * @Get('protected')
   * getData() {
   *   throw new UnauthorizedException('请先登录');
   *   // 响应: { statusCode: 401, message: '请先登录' }
   * }
   *
   * @example
   * // 抛出自定义响应对象
   * throw new HttpException({
   *   status: HttpStatus.FORBIDDEN,
   *   error: '禁止访问',
   *   details: '您没有权限访问此资源'
   * }, HttpStatus.FORBIDDEN);
   * // 响应: { status: 403, error: '禁止访问', details: '您没有权限访问此资源' }
   */
  catch(exception: T, host: ArgumentsHost) {
    const applicationRef =
      this.applicationRef ||
      (this.httpAdapterHost && this.httpAdapterHost.httpAdapter)!;

    if (!(exception instanceof HttpException)) {
      return this.handleUnknownError(exception, host, applicationRef);
    }
    const res = exception.getResponse();
    const message = isObject(res)
      ? res
      : {
          statusCode: exception.getStatus(),
          message: res,
        };

    const response = host.getArgByIndex(1);
    if (!applicationRef.isHeadersSent(response)) {
      applicationRef.reply(response, message, exception.getStatus());
    } else {
      applicationRef.end(response);
    }
  }

  /**
   * 处理未知错误
   *
   * 当捕获到的异常不是 HttpException 类型时，调用此方法进行处理。
   * 未知错误通常会返回 500 内部服务器错误状态码。
   *
   * 特殊处理：
   * - 如果异常来自 http-errors 库（包含 statusCode 和 message），
   *   则使用异常自带的状态码和消息
   * - 否则返回通用的内部服务器错误消息
   * - IntrinsicException 类型的异常不会被记录日志
   *
   * @param exception 未知异常对象
   * @param host ArgumentsHost 对象
   * @param applicationRef HTTP 适配器或服务器引用
   *
   * @example
   * // 假设在服务中抛出普通 Error
   * @Injectable()
   * export class UsersService {
   *   findOne(id: string) {
   *     // 这将触发 handleUnknownError
   *     throw new Error('数据库连接失败');
   *     // 响应: { statusCode: 500, message: 'Internal server error' }
   *   }
   * }
   */
  public handleUnknownError(
    exception: T,
    host: ArgumentsHost,
    applicationRef: AbstractHttpAdapter | HttpServer,
  ) {
    const body = this.isHttpError(exception)
      ? {
          statusCode: exception.statusCode,
          message: exception.message,
        }
      : {
          statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
          message: MESSAGES.UNKNOWN_EXCEPTION_MESSAGE,
        };

    const response = host.getArgByIndex(1);
    if (!applicationRef.isHeadersSent(response)) {
      applicationRef.reply(response, body, body.statusCode);
    } else {
      applicationRef.end(response);
    }

    if (!(exception instanceof IntrinsicException)) {
      BaseExceptionFilter.logger.error(exception);
    }
  }

  /**
   * 判断是否为异常对象
   *
   * 检查给定的错误是否是一个有效的异常对象（即包含 message 属性的对象）。
   *
   * @param err 待检查的错误
   * @returns 如果 err 是有效的 Error 对象则返回 true
   *
   * @example
   * this.isExceptionObject(new Error('test')); // true
   * this.isExceptionObject({ message: 'test' }); // true
   * this.isExceptionObject('string error'); // false
   * this.isExceptionObject(null); // false
   */
  public isExceptionObject(err: any): err is Error {
    return isObject(err) && !!(err as Error).message;
  }

  /**
   * 检查是否为 HTTP 错误
   *
   * 判断抛出的错误是否来自 "http-errors" 库。
   * http-errors 库生成的错误对象包含 statusCode 和 message 属性。
   *
   * @param err 待检查的错误对象
   * @returns 如果包含 statusCode 和 message 属性则返回 true
   *
   * @example
   * // 来自 http-errors 库的错误
   * import createError from 'http-errors';
   * const error = createError(404, '资源未找到');
   * this.isHttpError(error); // true，error.statusCode = 404
   *
   * @example
   * // 普通 Error 对象
   * const error = new Error('普通错误');
   * this.isHttpError(error); // false
   */
  public isHttpError(err: any): err is { statusCode: number; message: string } {
    return err?.statusCode && err?.message;
  }
}
