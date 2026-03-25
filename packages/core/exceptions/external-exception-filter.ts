/**
 * 外部异常过滤器模块
 *
 * 本模块提供了外部场景（微服务、WebSocket、GraphQL）的基础异常过滤器类。
 * 与 HTTP 场景的 BaseExceptionFilter 不同，ExternalExceptionFilter 的默认行为是
 * 记录异常后重新抛出，让上层调用者决定如何处理。
 *
 * 设计理念：
 * - HTTP 场景：异常需要转换为 HTTP 响应，所以 BaseExceptionFilter 会发送响应
 * - 外部场景：异常处理方式取决于具体协议，所以 ExternalExceptionFilter 只记录日志后重新抛出
 *
 * 应用场景：
 * - 微服务（TCP、Redis、RabbitMQ、Kafka、NATS、gRPC 等）
 * - WebSocket 网关
 * - GraphQL 解析器
 * - 自定义传输层
 *
 * 使用示例：
 *
 * ```typescript
 * // 微服务场景 - 异常会被传播给客户端
 * @Controller()
 * export class MathController {
 *   @MessagePattern({ cmd: 'divide' })
 *   divide(data: { a: number; b: number }): number {
 *     if (data.b === 0) {
 *       // 异常被 ExternalExceptionFilter 记录后重新抛出
 *       // 微服务框架会将其转换为错误响应发送给客户端
 *       throw new RpcException('除数不能为零');
 *     }
 *     return data.a / data.b;
 *   }
 * }
 * ```
 *
 * ```typescript
 * // WebSocket 场景
 * @WebSocketGateway()
 * export class EventsGateway {
 *   @SubscribeMessage('events')
 *   handleEvent(client: Socket, data: unknown) {
 *     if (!data) {
 *       // 异常被记录后重新抛出
 *       // WebSocket 适配器决定如何处理（如发送错误事件给客户端）
 *       throw new WsException('无效的数据');
 *     }
 *     return { event: 'events', data };
 *   }
 * }
 * ```
 *
 * @module ExternalExceptionFilter
 */
import { ArgumentsHost, IntrinsicException, Logger } from '@nestjs/common';

/**
 * 外部异常过滤器类
 *
 * 这是外部场景（非 HTTP）的基础异常过滤器。
 * 它的默认行为是记录异常日志后重新抛出异常，让上层调用者（如微服务适配器）处理。
 *
 * 与 BaseExceptionFilter 的区别：
 * - BaseExceptionFilter：捕获异常 -> 转换为 HTTP 响应 -> 发送响应
 * - ExternalExceptionFilter：捕获异常 -> 记录日志 -> 重新抛出
 *
 * 日志记录规则：
 * - 普通 Error 实例：记录到日志
 * - IntrinsicException 实例：不记录（这是框架内部使用的异常类型）
 * - 非 Error 类型：直接抛出，不记录
 *
 * @template T 异常类型，默认为 any
 * @template R 返回类型，默认为 any（通常是 Promise）
 *
 * @example
 * // 继承并自定义外部异常过滤器
 * @Catch(RpcException)
 * export class AllRpcExceptionsFilter extends ExternalExceptionFilter {
 *   catch(exception: RpcException, host: ArgumentsHost) {
 *     // 自定义日志格式
 *     console.error('RPC 异常:', exception.getError());
 *
 *     // 返回自定义错误响应而不是重新抛出
 *     return {
 *       error: true,
 *       message: exception.message,
 *       code: 'RPC_ERROR',
 *     };
 *   }
 * }
 *
 * @example
 * // 在微服务模块中使用
 * @Module({
 *   providers: [
 *     {
 *       provide: APP_FILTER,
 *       useClass: AllRpcExceptionsFilter,
 *     },
 *   ],
 * })
 * export class MicroserviceModule {}
 */
export class ExternalExceptionFilter<T = any, R = any> {
  /**
   * 静态日志记录器实例
   * 用于记录外部场景中发生的异常
   */
  private static readonly logger = new Logger('ExceptionsHandler');

  /**
   * 捕获并处理异常
   *
   * 默认实现会检查异常类型：
   * - 如果是 Error 且不是 IntrinsicException，则记录日志
   * - 无论如何都重新抛出异常
   *
   * 子类可以重写此方法来提供自定义的异常处理逻辑。
   *
   * @param exception 捕获到的异常
   * @param host ArgumentsHost 对象，提供对底层上下文的访问
   * @returns 返回值或 Promise（通常在重写时使用）
   * @throws 总是重新抛出传入的异常
   *
   * @example
   * // 默认行为演示
   *
   * // 普通 Error - 会被记录并重新抛出
   * filter.catch(new Error('数据库错误'), host);
   * // 日志: [ExceptionsHandler] Error: 数据库错误
   * // 抛出: Error: 数据库错误
   *
   * // RpcException (继承自 Error) - 会被记录并重新抛出
   * filter.catch(new RpcException('RPC 调用失败'), host);
   * // 日志: [ExceptionsHandler] RpcException: RPC 调用失败
   * // 抛出: RpcException: RPC 调用失败
   *
   * // IntrinsicException - 不记录日志，直接重新抛出
   * filter.catch(new IntrinsicException(), host);
   * // 抛出: IntrinsicException
   *
   * // 非 Error 类型 - 直接重新抛出，不记录
   * filter.catch('字符串错误', host);
   * // 抛出: '字符串错误'
   */
  catch(exception: T, host: ArgumentsHost): R | Promise<R> {
    if (
      exception instanceof Error &&
      !(exception instanceof IntrinsicException)
    ) {
      ExternalExceptionFilter.logger.error(exception);
    }

    throw exception;
  }
}
