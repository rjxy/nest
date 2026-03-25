import { Observable } from 'rxjs';

/**
 * WebSocket 消息处理器接口
 *
 * 定义 WebSocket 消息处理器的结构，包含消息模式、回调函数和确认处理方式。
 *
 * @typeParam T - 消息类型，默认为 `string`
 *
 * @remarks
 * 此接口用于 WebSocket 适配器内部管理消息处理器。
 * 每个处理器对应一个 @SubscribeMessage() 装饰的方法。
 *
 * @example
 * ```typescript
 * // 对应的网关方法
 * @SubscribeMessage('events')
 * handleEvent(@MessageBody() data: string): Observable<WsResponse<string>> {
 *   return from(['event1', 'event2']).pipe(
 *     map(item => ({ event: 'events', data: item })),
 *   );
 * }
 *
 * // 内部会创建如下的 WsMessageHandler
 * const handler: WsMessageHandler = {
 *   message: 'events',
 *   callback: this.handleEvent.bind(this),
 *   isAckHandledManually: false,
 * };
 * ```
 *
 * @publicApi
 */
export interface WsMessageHandler<T = string> {
  /**
   * 消息模式/事件名称
   *
   * 用于匹配传入 WebSocket 消息的事件名称。
   *
   * @example 'events', 'chat', 'notification'
   */
  message: T;

  /**
   * 消息处理回调函数
   *
   * 当收到匹配的消息时调用的函数。
   * 可以返回 Observable 或 Promise。
   *
   * @param args - 传递给处理器的参数（通常是客户端和消息数据）
   * @returns Observable 或 Promise，包含要发送回客户端的响应
   */
  callback: (...args: any[]) => Observable<any> | Promise<any>;

  /**
   * 是否手动处理确认
   *
   * 对于某些 WebSocket 库（如 Socket.io），可以手动处理消息确认。
   * 如果设置为 `true`，框架不会自动发送确认。
   *
   * @default false
   */
  isAckHandledManually: boolean;
}

/**
 * WebSocket 适配器接口
 *
 * 定义 WebSocket 适配器必须实现的方法。适配器是 NestJS WebSocket 网关
 * 与底层 WebSocket 库之间的桥梁。
 *
 * @typeParam TServer - WebSocket 服务器类型
 * @typeParam TClient - WebSocket 客户端类型
 * @typeParam TOptions - 服务器选项类型
 *
 * @remarks
 * NestJS 默认使用 Socket.io 作为 WebSocket 适配器。
 * 你可以通过实现此接口来使用其他 WebSocket 库，如：
 * - ws（原生 WebSocket）
 * - µWebSockets.js
 * - 自定义实现
 *
 * @example
 * ```typescript
 * import { WebSocketAdapter } from '@nestjs/common';
 * import { Server, WebSocket } from 'ws';
 * import { Observable, fromEvent, EMPTY } from 'rxjs';
 * import { mergeMap, filter } from 'rxjs/operators';
 *
 * export class WsAdapter implements WebSocketAdapter {
 *   create(port: number, options?: any): Server {
 *     return new Server({ port, ...options });
 *   }
 *
 *   bindClientConnect(server: Server, callback: Function) {
 *     server.on('connection', callback);
 *   }
 *
 *   bindClientDisconnect(client: WebSocket, callback: Function) {
 *     client.on('close', callback);
 *   }
 *
 *   bindMessageHandlers(
 *     client: WebSocket,
 *     handlers: WsMessageHandler[],
 *     transform: (data: any) => Observable<any>,
 *   ) {
 *     fromEvent(client, 'message')
 *       .pipe(
 *         mergeMap(data => this.bindMessageHandler(data, handlers, transform)),
 *         filter(result => result !== undefined),
 *       )
 *       .subscribe(response => client.send(JSON.stringify(response)));
 *   }
 *
 *   close(server: Server) {
 *     server.close();
 *   }
 *
 *   private bindMessageHandler(
 *     buffer: any,
 *     handlers: WsMessageHandler[],
 *     transform: (data: any) => Observable<any>,
 *   ): Observable<any> {
 *     const message = JSON.parse(buffer.data);
 *     const handler = handlers.find(h => h.message === message.event);
 *
 *     if (!handler) {
 *       return EMPTY;
 *     }
 *
 *     return transform(handler.callback(message.data));
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 在应用中使用自定义适配器
 * import { NestFactory } from '@nestjs/core';
 * import { AppModule } from './app.module';
 * import { WsAdapter } from './ws-adapter';
 *
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule);
 *
 *   // 使用自定义 WebSocket 适配器
 *   app.useWebSocketAdapter(new WsAdapter(app));
 *
 *   await app.listen(3000);
 * }
 * bootstrap();
 * ```
 *
 * @example
 * ```typescript
 * // 使用 @nestjs/platform-ws 包中的 WsAdapter
 * import { WsAdapter } from '@nestjs/platform-ws';
 *
 * app.useWebSocketAdapter(new WsAdapter(app));
 * ```
 *
 * @see {@link https://docs.nestjs.com/websockets/adapter | WebSocket 适配器文档}
 * @publicApi
 */
export interface WebSocketAdapter<
  TServer = any,
  TClient = any,
  TOptions = any,
> {
  /**
   * 创建 WebSocket 服务器
   *
   * @param port - 服务器监听的端口号
   * @param options - 可选的服务器配置选项
   * @returns WebSocket 服务器实例
   *
   * @example
   * ```typescript
   * create(port: number, options?: ServerOptions): Server {
   *   return new Server({ port, ...options });
   * }
   * ```
   */
  create(port: number, options?: TOptions): TServer;

  /**
   * 绑定客户端连接事件
   *
   * 当有新客户端连接到 WebSocket 服务器时，调用回调函数。
   *
   * @param server - WebSocket 服务器实例
   * @param callback - 连接回调函数，接收客户端实例作为参数
   *
   * @example
   * ```typescript
   * bindClientConnect(server: Server, callback: Function) {
   *   server.on('connection', (client) => {
   *     callback(client);
   *   });
   * }
   * ```
   */
  bindClientConnect(server: TServer, callback: Function): any;

  /**
   * 绑定客户端断开连接事件（可选）
   *
   * 当客户端断开连接时，调用回调函数。
   *
   * @param client - WebSocket 客户端实例
   * @param callback - 断开连接回调函数
   *
   * @example
   * ```typescript
   * bindClientDisconnect(client: WebSocket, callback: Function) {
   *   client.on('close', callback);
   * }
   * ```
   */
  bindClientDisconnect?(client: TClient, callback: Function): any;

  /**
   * 绑定消息处理器
   *
   * 将消息处理器绑定到客户端，以便处理传入的消息。
   *
   * @param client - WebSocket 客户端实例
   * @param handlers - 消息处理器数组
   * @param transform - 转换函数，用于处理处理器的返回值
   *
   * @example
   * ```typescript
   * bindMessageHandlers(
   *   client: WebSocket,
   *   handlers: WsMessageHandler[],
   *   transform: (data: any) => Observable<any>,
   * ) {
   *   client.on('message', (rawData) => {
   *     const { event, data } = JSON.parse(rawData);
   *     const handler = handlers.find(h => h.message === event);
   *
   *     if (handler) {
   *       const response$ = transform(handler.callback(data));
   *       response$.subscribe(response => {
   *         client.send(JSON.stringify(response));
   *       });
   *     }
   *   });
   * }
   * ```
   */
  bindMessageHandlers(
    client: TClient,
    handlers: WsMessageHandler[],
    transform: (data: any) => Observable<any>,
  ): any;

  /**
   * 关闭 WebSocket 服务器
   *
   * @param server - 要关闭的 WebSocket 服务器实例
   *
   * @example
   * ```typescript
   * close(server: Server) {
   *   server.close(() => {
   *     console.log('WebSocket 服务器已关闭');
   *   });
   * }
   * ```
   */
  close(server: TServer): any;
}
