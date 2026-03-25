/**
 * 异常处理器模块
 *
 * 本模块提供了 HTTP 场景下的异常处理器类。ExceptionsHandler 继承自 BaseExceptionFilter，
 * 增加了对自定义异常过滤器的支持，实现了异常处理的完整流水线。
 *
 * 核心概念：
 * - 异常处理器（ExceptionsHandler）：负责协调和执行异常过滤器的核心类
 * - 自定义过滤器（Custom Filters）：用户定义的异常过滤器，用于特定异常类型的处理
 * - 过滤器链：多个过滤器按顺序执行，直到找到匹配的处理器
 *
 * 执行流程：
 * 1. 异常被抛出
 * 2. ExceptionsHandler.next() 被调用
 * 3. 尝试匹配自定义过滤器
 * 4. 如果找到匹配的过滤器，执行它
 * 5. 如果没有匹配的过滤器，使用父类的默认处理
 *
 * 使用示例：
 *
 * ```typescript
 * // 定义多个异常过滤器
 * @Catch(HttpException)
 * export class HttpExceptionFilter implements ExceptionFilter {
 *   catch(exception: HttpException, host: ArgumentsHost) {
 *     const ctx = host.switchToHttp();
 *     const response = ctx.getResponse<Response>();
 *     const status = exception.getStatus();
 *
 *     response.status(status).json({
 *       statusCode: status,
 *       message: exception.message,
 *     });
 *   }
 * }
 *
 * @Catch(ValidationException)
 * export class ValidationExceptionFilter implements ExceptionFilter {
 *   catch(exception: ValidationException, host: ArgumentsHost) {
 *     const ctx = host.switchToHttp();
 *     const response = ctx.getResponse<Response>();
 *
 *     response.status(400).json({
 *       statusCode: 400,
 *       errors: exception.errors,
 *     });
 *   }
 * }
 *
 * // 在控制器中使用多个过滤器
 * @UseFilters(HttpExceptionFilter, ValidationExceptionFilter)
 * @Controller('users')
 * export class UsersController {
 *   @Post()
 *   create(@Body() dto: CreateUserDto) {
 *     // 抛出验证异常会被 ValidationExceptionFilter 处理
 *     // 抛出 HTTP 异常会被 HttpExceptionFilter 处理
 *   }
 * }
 * ```
 *
 * @module ExceptionsHandler
 */
import { HttpException } from '@nestjs/common';
import { ExceptionFilterMetadata } from '@nestjs/common/interfaces/exceptions/exception-filter-metadata.interface';
import { ArgumentsHost } from '@nestjs/common/interfaces/features/arguments-host.interface';
import { selectExceptionFilterMetadata } from '@nestjs/common/utils/select-exception-filter-metadata.util';
import { isEmpty } from '@nestjs/common/utils/shared.utils';
import { InvalidExceptionFilterException } from '../errors/exceptions/invalid-exception-filter.exception';
import { BaseExceptionFilter } from './base-exception-filter';

/**
 * HTTP 异常处理器类
 *
 * 这是 NestJS HTTP 应用中的核心异常处理器。它负责：
 * 1. 管理自定义异常过滤器列表
 * 2. 根据异常类型选择合适的过滤器
 * 3. 执行过滤器或回退到默认处理
 *
 * 继承关系：
 * ExceptionsHandler -> BaseExceptionFilter -> ExceptionFilter
 *
 * @example
 * // 框架内部使用方式（用户通常不直接使用此类）
 * const handler = new ExceptionsHandler();
 * handler.setCustomFilters(filters);
 *
 * // 在路由处理中
 * try {
 *   await routeHandler(request, response);
 * } catch (exception) {
 *   handler.next(exception, host);
 * }
 */
export class ExceptionsHandler extends BaseExceptionFilter {
  /**
   * 自定义异常过滤器列表
   * 每个元素包含：
   * - func: 过滤器的 catch 方法
   * - exceptionMetatypes: 该过滤器处理的异常类型
   */
  private filters: ExceptionFilterMetadata[] = [];

  /**
   * 处理下一个异常
   *
   * 这是异常处理的入口方法。当异常发生时，框架会调用此方法。
   * 它首先尝试使用自定义过滤器处理异常，如果没有匹配的过滤器，
   * 则调用父类的 catch 方法进行默认处理。
   *
   * @param exception 捕获到的异常（Error 或 HttpException）
   * @param ctx ArgumentsHost 上下文对象
   *
   * @example
   * // 假设注册了以下过滤器：
   * // 1. HttpExceptionFilter - 处理 HttpException
   * // 2. ValidationFilter - 处理 ValidationException
   *
   * // 抛出 ValidationException
   * handler.next(new ValidationException('验证失败'), host);
   * // -> ValidationFilter.catch() 被调用
   *
   * // 抛出 HttpException
   * handler.next(new HttpException('禁止访问', 403), host);
   * // -> HttpExceptionFilter.catch() 被调用
   *
   * // 抛出普通 Error
   * handler.next(new Error('未知错误'), host);
   * // -> 没有匹配的过滤器，调用 super.catch()
   */
  public next(exception: Error | HttpException, ctx: ArgumentsHost) {
    if (this.invokeCustomFilters(exception, ctx)) {
      return;
    }
    super.catch(exception, ctx);
  }

  /**
   * 设置自定义过滤器
   *
   * 用于注册自定义异常过滤器列表。这些过滤器会在处理异常时被优先检查。
   *
   * @param filters 异常过滤器元数据数组
   * @throws InvalidExceptionFilterException 如果参数不是数组
   *
   * @example
   * const filters: ExceptionFilterMetadata[] = [
   *   {
   *     func: httpExceptionFilter.catch.bind(httpExceptionFilter),
   *     exceptionMetatypes: [HttpException],
   *   },
   *   {
   *     func: allExceptionsFilter.catch.bind(allExceptionsFilter),
   *     exceptionMetatypes: [], // 空数组表示捕获所有异常
   *   },
   * ];
   *
   * handler.setCustomFilters(filters);
   */
  public setCustomFilters(filters: ExceptionFilterMetadata[]) {
    if (!Array.isArray(filters)) {
      throw new InvalidExceptionFilterException();
    }
    this.filters = filters;
  }

  /**
   * 调用自定义过滤器
   *
   * 根据异常类型从已注册的过滤器中选择匹配的过滤器并执行。
   * 过滤器选择逻辑：
   * 1. 遍历所有过滤器
   * 2. 检查异常是否是过滤器指定类型的实例
   * 3. 空的 exceptionMetatypes 数组表示匹配所有异常
   *
   * @template T 异常类型
   * @param exception 捕获到的异常
   * @param ctx ArgumentsHost 上下文对象
   * @returns 如果找到并执行了匹配的过滤器返回 true，否则返回 false
   *
   * @example
   * // 内部调用示例
   * const handled = this.invokeCustomFilters(
   *   new HttpException('错误', 400),
   *   argumentsHost,
   * );
   *
   * if (!handled) {
   *   // 没有匹配的过滤器，需要使用默认处理
   *   super.catch(exception, ctx);
   * }
   */
  public invokeCustomFilters<T = any>(
    exception: T,
    ctx: ArgumentsHost,
  ): boolean {
    if (isEmpty(this.filters)) {
      return false;
    }

    const filter = selectExceptionFilterMetadata(this.filters, exception);
    filter && filter.func(exception, ctx);
    return !!filter;
  }
}
