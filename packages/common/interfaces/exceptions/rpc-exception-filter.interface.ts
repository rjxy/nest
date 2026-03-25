import { Observable } from 'rxjs';
import { ArgumentsHost } from '../features/arguments-host.interface';

/**
 * RPC 异常过滤器接口
 *
 * 定义微服务（RPC）异常过滤器的实现规范。与 HTTP 异常过滤器类似，
 * 但专门用于处理微服务通信中的异常，返回值为 RxJS Observable。
 *
 * @typeParam T - 要处理的异常类型，默认为 `any`
 * @typeParam R - 返回的响应类型，默认为 `any`
 *
 * @remarks
 * RPC 异常过滤器与 HTTP 异常过滤器的主要区别：
 * - 返回 Observable 而不是直接发送响应
 * - 用于微服务间的通信而非 HTTP 请求
 * - 通过消息模式（Message Pattern）而非 HTTP 端点处理请求
 *
 * 支持的微服务传输层：
 * - TCP
 * - Redis
 * - MQTT
 * - NATS
 * - RabbitMQ
 * - Kafka
 * - gRPC
 *
 * @example
 * ```typescript
 * import {
 *   Catch,
 *   RpcExceptionFilter,
 *   ArgumentsHost,
 * } from '@nestjs/common';
 * import { RpcException } from '@nestjs/microservices';
 * import { Observable, throwError } from 'rxjs';
 *
 * @Catch(RpcException)
 * export class RpcExceptionHandler implements RpcExceptionFilter<RpcException> {
 *   catch(exception: RpcException, host: ArgumentsHost): Observable<any> {
 *     const error = exception.getError();
 *
 *     // 返回错误 Observable
 *     return throwError(() => ({
 *       status: 'error',
 *       message: typeof error === 'string' ? error : error.message,
 *       timestamp: new Date().toISOString(),
 *     }));
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 处理多种 RPC 异常
 * import { RpcException, TimeoutException } from '@nestjs/microservices';
 * import { of, throwError } from 'rxjs';
 *
 * @Catch(RpcException, TimeoutException)
 * export class MicroserviceExceptionFilter implements RpcExceptionFilter {
 *   catch(exception: RpcException | TimeoutException, host: ArgumentsHost): Observable<any> {
 *     const ctx = host.switchToRpc();
 *     const data = ctx.getData();
 *     const context = ctx.getContext();
 *
 *     console.error('微服务异常:', {
 *       exception: exception.message,
 *       data,
 *       pattern: context.getPattern?.(),
 *     });
 *
 *     if (exception instanceof TimeoutException) {
 *       return throwError(() => ({
 *         status: 'timeout',
 *         message: '服务响应超时',
 *       }));
 *     }
 *
 *     return throwError(() => ({
 *       status: 'error',
 *       message: exception.getError?.() || '未知错误',
 *     }));
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 在微服务控制器中使用
 * import { Controller, UseFilters } from '@nestjs/common';
 * import { MessagePattern, Payload } from '@nestjs/microservices';
 *
 * @Controller()
 * @UseFilters(RpcExceptionHandler)
 * export class OrdersController {
 *   @MessagePattern({ cmd: 'create_order' })
 *   createOrder(@Payload() data: CreateOrderDto) {
 *     if (!data.items?.length) {
 *       throw new RpcException('订单必须包含至少一个商品');
 *     }
 *     return this.ordersService.create(data);
 *   }
 * }
 * ```
 *
 * @see {@link https://docs.nestjs.com/microservices/exception-filters | 微服务异常过滤器文档}
 * @see ExceptionFilter - HTTP 异常过滤器接口
 * @see ArgumentsHost - 用于访问请求参数的接口
 * @publicApi
 */
export interface RpcExceptionFilter<T = any, R = any> {
  /**
   * 异常捕获处理方法
   *
   * 当指定类型的 RPC 异常被抛出时，此方法会被调用来处理异常。
   *
   * @param exception - 被捕获的异常实例
   * @param host - ArgumentsHost 对象，可以通过 `host.switchToRpc()` 获取 RPC 上下文
   * @returns 返回一个 Observable，用于发送错误响应或恢复的数据
   *
   * @example
   * ```typescript
   * catch(exception: RpcException, host: ArgumentsHost): Observable<any> {
   *   const rpcContext = host.switchToRpc();
   *   const data = rpcContext.getData();  // 获取请求数据
   *
   *   return throwError(() => ({
   *     error: exception.getError(),
   *     originalData: data,
   *   }));
   * }
   * ```
   */
  catch(exception: T, host: ArgumentsHost): Observable<R>;
}
