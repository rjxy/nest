/**
 * 外部异常处理器模块
 *
 * 本模块提供了外部场景（微服务、WebSocket、GraphQL）的异常处理器类。
 * ExternalExceptionsHandler 继承自 ExternalExceptionFilter，
 * 增加了对自定义异常过滤器的支持。
 *
 * 与 HTTP 场景的 ExceptionsHandler 类似，但有以下区别：
 * - ExceptionsHandler：处理 HTTP 请求异常，发送 HTTP 响应
 * - ExternalExceptionsHandler：处理外部请求异常，返回 Promise（让调用者决定如何响应）
 *
 * 执行流程：
 * 1. 异常被抛出
 * 2. next() 方法被调用
 * 3. 尝试匹配自定义过滤器
 * 4. 如果找到匹配的过滤器，执行并返回结果
 * 5. 如果没有匹配的过滤器，调用父类的 catch() 方法（记录日志后重新抛出）
 *
 * 使用示例：
 *
 * ```typescript
 * // 定义微服务异常过滤器
 * @Catch(RpcException)
 * export class RpcExceptionFilter implements ExceptionFilter {
 *   catch(exception: RpcException, host: ArgumentsHost) {
 *     return {
 *       error: true,
 *       code: 'RPC_ERROR',
 *       message: exception.getError(),
 *     };
 *   }
 * }
 *
 * @Catch(ValidationException)
 * export class ValidationExceptionFilter implements ExceptionFilter {
 *   catch(exception: ValidationException, host: ArgumentsHost) {
 *     return {
 *       error: true,
 *       code: 'VALIDATION_ERROR',
 *       details: exception.errors,
 *     };
 *   }
 * }
 *
 * // 在微服务控制器中使用
 * @UseFilters(RpcExceptionFilter, ValidationExceptionFilter)
 * @Controller()
 * export class OrdersController {
 *   @MessagePattern({ cmd: 'create_order' })
 *   async createOrder(data: CreateOrderDto) {
 *     // 验证失败时抛出 ValidationException
 *     // -> ValidationExceptionFilter 处理
 *
 *     // RPC 调用失败时抛出 RpcException
 *     // -> RpcExceptionFilter 处理
 *
 *     // 其他异常
 *     // -> ExternalExceptionFilter.catch() 处理（记录日志后重新抛出）
 *   }
 * }
 * ```
 *
 * @module ExternalExceptionsHandler
 */
import { ExceptionFilterMetadata } from '@nestjs/common/interfaces/exceptions';
import { ArgumentsHost } from '@nestjs/common/interfaces/features/arguments-host.interface';
import { selectExceptionFilterMetadata } from '@nestjs/common/utils/select-exception-filter-metadata.util';
import { isEmpty } from '@nestjs/common/utils/shared.utils';
import { InvalidExceptionFilterException } from '../errors/exceptions/invalid-exception-filter.exception';
import { ExternalExceptionFilter } from './external-exception-filter';

/**
 * 外部异常处理器类
 *
 * 用于处理外部场景（非 HTTP）的异常。它管理自定义过滤器列表，
 * 并根据异常类型选择合适的过滤器执行。
 *
 * 继承关系：
 * ExternalExceptionsHandler -> ExternalExceptionFilter
 *
 * 与 ExceptionsHandler 的区别：
 * - ExceptionsHandler.next() 返回 void
 * - ExternalExceptionsHandler.next() 返回 Promise<any>
 *
 * 这是因为外部场景（如微服务）通常需要返回响应给调用者，
 * 而不是像 HTTP 那样直接写入响应流。
 *
 * @example
 * // 框架内部使用（用户通常不直接使用此类）
 * const handler = new ExternalExceptionsHandler();
 * handler.setCustomFilters(filters);
 *
 * // 在消息处理中
 * try {
 *   return await messageHandler(data);
 * } catch (exception) {
 *   return handler.next(exception, host);
 * }
 */
export class ExternalExceptionsHandler extends ExternalExceptionFilter {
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
   * 这是异常处理的入口方法。它首先尝试使用自定义过滤器处理异常，
   * 如果没有匹配的过滤器，则调用父类的 catch 方法。
   *
   * @param exception 捕获到的异常
   * @param host ArgumentsHost 上下文对象
   * @returns Promise 包含过滤器的处理结果
   *
   * @example
   * // 处理 RpcException
   * const result = await handler.next(
   *   new RpcException('服务不可用'),
   *   argumentsHost,
   * );
   * // 如果有匹配的 RpcExceptionFilter，result 是该过滤器的返回值
   * // 如果没有匹配的过滤器，异常会被记录并重新抛出
   *
   * @example
   * // 在微服务适配器中使用
   * async handleMessage(pattern: string, data: any) {
   *   try {
   *     const handler = this.getMessageHandler(pattern);
   *     return await handler(data);
   *   } catch (error) {
   *     // 使用异常处理器处理错误
   *     return this.exceptionsHandler.next(error, host);
   *   }
   * }
   */
  public next(exception: Error, host: ArgumentsHost): Promise<any> {
    const result = this.invokeCustomFilters(exception, host);
    if (result) {
      return result;
    }
    return super.catch(exception, host);
  }

  /**
   * 设置自定义过滤器
   *
   * 用于注册自定义异常过滤器列表。
   *
   * @param filters 异常过滤器元数据数组
   * @throws InvalidExceptionFilterException 如果参数不是数组
   *
   * @example
   * const filters: ExceptionFilterMetadata[] = [
   *   {
   *     func: rpcFilter.catch.bind(rpcFilter),
   *     exceptionMetatypes: [RpcException],
   *   },
   *   {
   *     func: allFilter.catch.bind(allFilter),
   *     exceptionMetatypes: [], // 捕获所有异常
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
   *
   * @template T 异常类型
   * @param exception 捕获到的异常
   * @param host ArgumentsHost 上下文对象
   * @returns 如果找到匹配的过滤器，返回其执行结果的 Promise；否则返回 null
   *
   * @example
   * // 有匹配的过滤器
   * const result = this.invokeCustomFilters(new RpcException('错误'), host);
   * // result = Promise<{ error: true, message: '错误' }>
   *
   * // 没有匹配的过滤器
   * const result = this.invokeCustomFilters(new Error('未知错误'), host);
   * // result = null
   */
  public invokeCustomFilters<T = any>(
    exception: T,
    host: ArgumentsHost,
  ): Promise<any> | null {
    if (isEmpty(this.filters)) {
      return null;
    }

    const filter = selectExceptionFilterMetadata(this.filters, exception);
    return filter ? filter.func(exception, host) : null;
  }
}
