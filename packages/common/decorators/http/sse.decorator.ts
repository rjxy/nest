/**
 * @fileoverview SSE 服务端推送装饰器
 *
 * @Sse() 装饰器用于声明一个 Server-Sent Events (SSE) 端点。
 * SSE 是一种服务器向客户端单向推送数据的技术。
 *
 * 核心概念:
 * - Server-Sent Events (SSE): HTTP 长连接，服务器可持续推送数据
 * - 单向通信: 只能服务器向客户端推送，不能反向
 * - 自动重连: 浏览器会自动处理断线重连
 * - 事件流: 以 text/event-stream 格式传输
 *
 * SSE vs WebSocket:
 * - SSE: 单向、基于 HTTP、自动重连、更简单
 * - WebSocket: 双向、独立协议、需手动重连、更灵活
 *
 * 元数据存储:
 * - SSE_METADATA: 标记为 SSE 端点
 * - PATH_METADATA: 路由路径
 * - METHOD_METADATA: HTTP 方法（通常为 GET）
 */

import { METHOD_METADATA, PATH_METADATA, SSE_METADATA } from '../../constants';
import { RequestMethod } from '../../enums/request-method.enum';

/**
 * @Sse() 装饰器
 *
 * 将方法声明为 Server-Sent Events 端点。
 * 方法应返回 Observable<MessageEvent>。
 *
 * @param path 路由路径（可选，默认为 '/'）
 * @param options 配置选项（可选）
 * @returns MethodDecorator 方法装饰器
 *
 * @example
 * ```typescript
 * import { Controller, Sse, MessageEvent } from '@nestjs/common';
 * import { Observable, interval, map } from 'rxjs';
 *
 * @Controller('events')
 * export class EventsController {
 *   // 基本 SSE 端点 - 每秒发送一条消息
 *   @Sse('stream')
 *   stream(): Observable<MessageEvent> {
 *     return interval(1000).pipe(
 *       map((num) => ({
 *         data: { message: `Message ${num}`, timestamp: Date.now() },
 *       })),
 *     );
 *   }
 * }
 *
 * // 客户端使用示例
 * // const eventSource = new EventSource('/events/stream');
 * // eventSource.onmessage = (event) => {
 * //   console.log(JSON.parse(event.data));
 * // };
 * ```
 *
 * @example
 * ```typescript
 * // 带事件类型的 SSE
 * @Controller('notifications')
 * export class NotificationsController {
 *   constructor(private readonly notificationService: NotificationService) {}
 *
 *   @Sse('subscribe')
 *   subscribe(@Query('userId') userId: string): Observable<MessageEvent> {
 *     return this.notificationService.getNotifications(userId).pipe(
 *       map((notification) => ({
 *         type: notification.type,  // 事件类型
 *         data: notification,
 *         id: notification.id,      // 事件 ID（用于重连恢复）
 *         retry: 10000,             // 重连间隔（毫秒）
 *       })),
 *     );
 *   }
 * }
 *
 * // 客户端监听特定事件类型
 * // eventSource.addEventListener('message', handler);
 * // eventSource.addEventListener('alert', alertHandler);
 * ```
 *
 * @example
 * ```typescript
 * // 实时股票价格推送
 * @Controller('stocks')
 * export class StocksController {
 *   constructor(private readonly stockService: StockService) {}
 *
 *   @Sse('prices')
 *   getPrices(@Query('symbols') symbols: string): Observable<MessageEvent> {
 *     const symbolList = symbols.split(',');
 *
 *     return this.stockService.watchPrices(symbolList).pipe(
 *       map((price) => ({
 *         type: 'price-update',
 *         data: {
 *           symbol: price.symbol,
 *           price: price.value,
 *           change: price.change,
 *           timestamp: new Date().toISOString(),
 *         },
 *       })),
 *     );
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 文件处理进度推送
 * @Controller('upload')
 * export class UploadController {
 *   @Sse('progress/:jobId')
 *   watchProgress(@Param('jobId') jobId: string): Observable<MessageEvent> {
 *     return this.uploadService.watchJob(jobId).pipe(
 *       map((progress) => ({
 *         type: progress.status,
 *         data: {
 *           jobId,
 *           progress: progress.percentage,
 *           status: progress.status,
 *           message: progress.message,
 *         },
 *       })),
 *       takeWhile((event) => event.data.status !== 'completed', true),
 *     );
 *   }
 * }
 *
 * // 客户端使用
 * // const eventSource = new EventSource(`/upload/progress/${jobId}`);
 * // eventSource.addEventListener('processing', (e) => {
 * //   updateProgressBar(JSON.parse(e.data).progress);
 * // });
 * // eventSource.addEventListener('completed', (e) => {
 * //   showSuccess();
 * //   eventSource.close();
 * // });
 * ```
 *
 * @example
 * ```typescript
 * // 带认证的 SSE（需要传递 token）
 * @Controller('private')
 * export class PrivateEventsController {
 *   @Sse('events')
 *   @UseGuards(AuthGuard)
 *   getEvents(@Req() req: Request): Observable<MessageEvent> {
 *     const userId = req.user.id;
 *     return this.eventsService.getUserEvents(userId);
 *   }
 * }
 *
 * // 客户端需要使用 EventSourcePolyfill 或其他方式传递认证
 * // const eventSource = new EventSourcePolyfill('/private/events', {
 * //   headers: { Authorization: 'Bearer xxx' },
 * // });
 * ```
 *
 * @example
 * ```typescript
 * // MessageEvent 接口说明
 * interface MessageEvent {
 *   data: string | object;  // 事件数据（对象会被 JSON 序列化）
 *   type?: string;          // 事件类型（客户端用 addEventListener 监听）
 *   id?: string;            // 事件 ID（用于 Last-Event-ID）
 *   retry?: number;         // 重连间隔毫秒数
 * }
 * ```
 */
export function Sse(
  path?: string,
  options: { [METHOD_METADATA]?: RequestMethod } = {
    [METHOD_METADATA]: RequestMethod.GET,
  },
): MethodDecorator {
  return (
    target: object,
    key: string | symbol,
    descriptor: TypedPropertyDescriptor<any>,
  ) => {
    // 设置路由路径，默认为 '/'
    path = path && path.length ? path : '/';

    // 存储路径元数据
    Reflect.defineMetadata(PATH_METADATA, path, descriptor.value);

    // 存储 HTTP 方法（默认为 GET）
    Reflect.defineMetadata(
      METHOD_METADATA,
      options[METHOD_METADATA],
      descriptor.value,
    );

    // 标记为 SSE 端点
    // NestJS 会根据此标记设置正确的响应头并处理事件流
    Reflect.defineMetadata(SSE_METADATA, true, descriptor.value);

    return descriptor;
  };
}
