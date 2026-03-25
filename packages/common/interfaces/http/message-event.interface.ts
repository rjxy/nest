/**
 * Server-Sent Events (SSE) 消息事件接口
 *
 * @description
 * 定义服务器发送事件（Server-Sent Events）的消息结构。SSE 是一种服务器向
 * 客户端单向推送实时数据的技术，基于 HTTP 协议，比 WebSocket 更轻量。
 *
 * ## SSE 技术特点
 *
 * - **单向通信**: 服务器 → 客户端
 * - **自动重连**: 浏览器内置断线重连机制
 * - **事件类型**: 支持自定义事件类型
 * - **文本传输**: 基于文本格式（通常是 JSON）
 * - **HTTP 兼容**: 使用标准 HTTP 连接，防火墙友好
 *
 * ## 使用场景
 *
 * 1. **实时通知**: 推送系统通知、消息提醒
 * 2. **数据仪表板**: 实时更新图表、统计数据
 * 3. **股票行情**: 推送实时价格变动
 * 4. **日志监控**: 实时推送服务器日志
 * 5. **进度更新**: 长时间任务的进度推送
 * 6. **社交动态**: 推送新的帖子、评论、点赞
 *
 * @example
 * ```typescript
 * import { Controller, Get, Sse, MessageEvent } from '@nestjs/common';
 * import { Observable, interval, map } from 'rxjs';
 *
 * @Controller('events')
 * export class EventsController {
 *
 *   // 示例1: 基础 SSE 端点 - 每秒推送当前时间
 *   @Sse('time')
 *   sendTimeUpdates(): Observable<MessageEvent> {
 *     return interval(1000).pipe(
 *       map(() => ({
 *         data: { timestamp: new Date().toISOString() }
 *       }))
 *     );
 *   }
 *
 *   // 示例2: 带事件类型的 SSE - 区分不同类型的消息
 *   @Sse('notifications')
 *   sendNotifications(): Observable<MessageEvent> {
 *     return this.notificationService.getStream().pipe(
 *       map((notification) => ({
 *         data: notification,
 *         type: notification.category,  // 'info', 'warning', 'error'
 *         id: notification.id
 *       }))
 *     );
 *   }
 *
 *   // 示例3: 带 ID 的 SSE - 支持断线重连后续传
 *   @Sse('feed')
 *   sendFeed(): Observable<MessageEvent> {
 *     let eventId = 0;
 *     return interval(5000).pipe(
 *       map(() => {
 *         eventId++;
 *         return {
 *           data: { content: `事件 ${eventId}` },
 *           id: eventId.toString(),
 *           retry: 3000  // 重连间隔 3 秒
 *         };
 *       })
 *     );
 *   }
 *
 *   // 示例4: 股票行情推送
 *   @Sse('stocks')
 *   sendStockUpdates(): Observable<MessageEvent> {
 *     return this.stockService.getPriceStream().pipe(
 *       map((stock) => ({
 *         data: {
 *           symbol: stock.symbol,
 *           price: stock.price,
 *           change: stock.change
 *         },
 *         type: 'stock-update',
 *         id: `${stock.symbol}-${Date.now()}`
 *       }))
 *     );
 *   }
 *
 *   // 示例5: 文件上传进度
 *   @Sse('upload-progress/:taskId')
 *   sendUploadProgress(@Param('taskId') taskId: string): Observable<MessageEvent> {
 *     return this.uploadService.getProgressStream(taskId).pipe(
 *       map((progress) => ({
 *         data: {
 *           taskId,
 *           percentage: progress.percentage,
 *           status: progress.status
 *         },
 *         type: progress.percentage === 100 ? 'complete' : 'progress'
 *       }))
 *     );
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 客户端代码示例（浏览器 JavaScript）
 *
 * // 基础连接
 * const eventSource = new EventSource('/events/time');
 *
 * // 监听默认消息事件
 * eventSource.onmessage = (event) => {
 *   const data = JSON.parse(event.data);
 *   console.log('收到数据:', data);
 * };
 *
 * // 监听特定类型事件
 * eventSource.addEventListener('stock-update', (event) => {
 *   const stock = JSON.parse(event.data);
 *   console.log(`股票更新: ${stock.symbol} - ${stock.price}`);
 * });
 *
 * // 错误处理
 * eventSource.onerror = (error) => {
 *   console.error('SSE 连接错误:', error);
 *   // 浏览器会自动尝试重连
 * };
 *
 * // 关闭连接
 * eventSource.close();
 * ```
 *
 * ## SSE 协议格式
 *
 * SSE 使用特定的文本格式传输数据：
 *
 * ```
 * data: {"message": "Hello"}\n\n
 * event: custom-event\ndata: {"type": "custom"}\n\n
 * id: 123\ndata: {"seq": 123}\n\n
 * retry: 3000\ndata: {"reconnect": true}\n\n
 * ```
 *
 * @see Sse 装饰器
 * @see https://developer.mozilla.org/zh-CN/docs/Web/API/Server-sent_events
 * @publicApi
 */
export interface MessageEvent {
  /**
   * 事件数据
   *
   * @description
   * 发送给客户端的数据内容。可以是字符串或对象。
   * 如果是对象，NestJS 会自动将其序列化为 JSON 字符串。
   *
   * @example
   * ```typescript
   * // 字符串数据
   * { data: 'Hello, World!' }
   *
   * // 对象数据（自动 JSON 序列化）
   * { data: { userId: 1, message: '新消息' } }
   *
   * // 数组数据
   * { data: [1, 2, 3, 4, 5] }
   * ```
   */
  data: string | object;

  /**
   * 事件 ID
   *
   * @description
   * 事件的唯一标识符。客户端断线重连时，会通过 `Last-Event-ID` 请求头
   * 发送最后接收的事件 ID，服务器可据此决定从哪个事件开始续传。
   *
   * 这对于确保消息不丢失非常重要，特别是在网络不稳定的环境中。
   *
   * @example
   * ```typescript
   * // 使用递增数字作为 ID
   * { data: { seq: 100 }, id: '100' }
   *
   * // 使用 UUID
   * { data: { content: '消息' }, id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890' }
   *
   * // 使用时间戳
   * { data: { event: 'update' }, id: Date.now().toString() }
   * ```
   */
  id?: string;

  /**
   * 事件类型
   *
   * @description
   * 自定义事件类型名称。客户端可以使用 `addEventListener()` 监听特定类型的事件。
   * 如果不指定，客户端需要使用 `onmessage` 处理器接收消息。
   *
   * 使用事件类型可以在同一个 SSE 连接中区分不同种类的消息。
   *
   * @example
   * ```typescript
   * // 通知类型事件
   * { data: { content: '新订单' }, type: 'notification' }
   *
   * // 不同业务事件
   * { data: { user: 'Tom' }, type: 'user-online' }
   * { data: { user: 'Tom' }, type: 'user-offline' }
   *
   * // 系统事件
   * { data: { version: '2.0' }, type: 'system-update' }
   * ```
   *
   * @example
   * ```typescript
   * // 客户端监听特定事件类型
   * eventSource.addEventListener('notification', (event) => {
   *   console.log('收到通知:', event.data);
   * });
   *
   * eventSource.addEventListener('user-online', (event) => {
   *   console.log('用户上线:', event.data);
   * });
   * ```
   */
  type?: string;

  /**
   * 重连间隔时间（毫秒）
   *
   * @description
   * 告知浏览器在连接断开后等待多少毫秒再尝试重新连接。
   * 浏览器会记住这个值，用于后续的断线重连。
   *
   * 如果不指定，浏览器使用默认的重连间隔（通常是 3 秒）。
   *
   * @example
   * ```typescript
   * // 5 秒后重连
   * { data: { message: '心跳' }, retry: 5000 }
   *
   * // 快速重连（网络不稳定时的关键数据）
   * { data: { critical: true }, retry: 1000 }
   *
   * // 较长重连间隔（降低服务器压力）
   * { data: { message: '普通消息' }, retry: 10000 }
   * ```
   */
  retry?: number;
}
