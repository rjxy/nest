import { ArgumentsHost } from '../features/arguments-host.interface';

/**
 * WebSocket 异常过滤器接口
 *
 * 定义 WebSocket 异常过滤器的实现规范。用于处理 WebSocket 网关中抛出的异常，
 * 提供 WebSocket 通信的统一异常处理机制。
 *
 * @typeParam T - 要处理的异常类型，默认为 `any`
 *
 * @remarks
 * WebSocket 异常过滤器与 HTTP 异常过滤器的主要区别：
 * - 处理的是 WebSocket 消息而非 HTTP 请求
 * - 通过 `host.switchToWs()` 获取 WebSocket 上下文
 * - 可以访问客户端 Socket 和消息数据
 * - 响应通过 WebSocket 连接发送而非 HTTP 响应
 *
 * 支持的 WebSocket 适配器：
 * - Socket.io（默认）
 * - ws
 * - 自定义 WebSocket 适配器
 *
 * @example
 * ```typescript
 * import {
 *   Catch,
 *   ArgumentsHost,
 *   WsExceptionFilter,
 * } from '@nestjs/common';
 * import { WsException } from '@nestjs/websockets';
 *
 * @Catch(WsException)
 * export class WebSocketExceptionFilter implements WsExceptionFilter<WsException> {
 *   catch(exception: WsException, host: ArgumentsHost) {
 *     const wsContext = host.switchToWs();
 *     const client = wsContext.getClient();
 *     const data = wsContext.getData();
 *
 *     // 向客户端发送错误消息
 *     client.emit('error', {
 *       event: 'error',
 *       data: {
 *         message: exception.getError(),
 *         timestamp: new Date().toISOString(),
 *       },
 *     });
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 处理所有 WebSocket 异常
 * @Catch()
 * export class AllWsExceptionsFilter implements WsExceptionFilter {
 *   constructor(private readonly logger: LoggerService) {}
 *
 *   catch(exception: unknown, host: ArgumentsHost) {
 *     const wsContext = host.switchToWs();
 *     const client = wsContext.getClient();
 *
 *     // 记录错误日志
 *     this.logger.error('WebSocket 异常', exception);
 *
 *     const errorMessage =
 *       exception instanceof WsException
 *         ? exception.getError()
 *         : '内部服务器错误';
 *
 *     // 发送错误响应
 *     client.emit('exception', {
 *       status: 'error',
 *       message: errorMessage,
 *     });
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 在 WebSocket 网关中使用
 * import { UseFilters } from '@nestjs/common';
 * import {
 *   WebSocketGateway,
 *   SubscribeMessage,
 *   MessageBody,
 *   ConnectedSocket,
 * } from '@nestjs/websockets';
 * import { Socket } from 'socket.io';
 *
 * @WebSocketGateway()
 * @UseFilters(WebSocketExceptionFilter)
 * export class ChatGateway {
 *   @SubscribeMessage('message')
 *   handleMessage(
 *     @MessageBody() data: { content: string },
 *     @ConnectedSocket() client: Socket,
 *   ) {
 *     if (!data.content) {
 *       throw new WsException('消息内容不能为空');
 *     }
 *     // 广播消息
 *     client.broadcast.emit('message', data);
 *     return { event: 'message', data: '消息已发送' };
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 带重连建议的异常处理
 * @Catch(WsException)
 * export class WsReconnectFilter implements WsExceptionFilter<WsException> {
 *   catch(exception: WsException, host: ArgumentsHost) {
 *     const wsContext = host.switchToWs();
 *     const client = wsContext.getClient();
 *     const error = exception.getError();
 *
 *     // 检查是否是需要重连的错误
 *     const shouldReconnect = this.isReconnectableError(error);
 *
 *     client.emit('error', {
 *       message: typeof error === 'string' ? error : error.message,
 *       shouldReconnect,
 *       retryAfter: shouldReconnect ? 5000 : undefined,
 *     });
 *   }
 *
 *   private isReconnectableError(error: any): boolean {
 *     // 判断逻辑
 *     return error.code === 'SESSION_EXPIRED';
 *   }
 * }
 * ```
 *
 * @see {@link https://docs.nestjs.com/websockets/exception-filters | WebSocket 异常过滤器文档}
 * @see ExceptionFilter - HTTP 异常过滤器接口
 * @see ArgumentsHost - 用于访问请求参数的接口
 * @publicApi
 */
export interface WsExceptionFilter<T = any> {
  /**
   * 异常捕获处理方法
   *
   * 当指定类型的 WebSocket 异常被抛出时，此方法会被调用来处理异常。
   *
   * @param exception - 被捕获的异常实例
   * @param host - ArgumentsHost 对象，可以通过 `host.switchToWs()` 获取 WebSocket 上下文，
   *               从而访问客户端 Socket 和消息数据
   * @returns 可以返回任意类型的值，通常是 void
   *
   * @example
   * ```typescript
   * catch(exception: WsException, host: ArgumentsHost) {
   *   const wsContext = host.switchToWs();
   *   const client = wsContext.getClient<Socket>();
   *   const data = wsContext.getData();
   *
   *   client.emit('error', {
   *     originalData: data,
   *     error: exception.getError(),
   *   });
   * }
   * ```
   */
  catch(exception: T, host: ArgumentsHost): any;
}
