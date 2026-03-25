import { Observable } from 'rxjs';
import { ExceptionFilter } from './exceptions/exception-filter.interface';
import { CanActivate } from './features/can-activate.interface';
import { NestInterceptor } from './features/nest-interceptor.interface';
import { PipeTransform } from './features/pipe-transform.interface';
import { INestApplicationContext } from './nest-application-context.interface';
import { WebSocketAdapter } from './websockets/web-socket-adapter.interface';

/**
 * NestJS 微服务接口
 *
 * 定义 NestJS 微服务的核心接口。继承自 INestApplicationContext，
 * 提供了微服务特有的功能，如消息监听、全局过滤器/管道/拦截器/守卫等。
 *
 * @remarks
 * 微服务是一种独立运行的应用程序，通过消息传递与其他服务通信。
 * NestJS 支持多种微服务传输层：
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
 * import { NestFactory } from '@nestjs/core';
 * import { Transport, MicroserviceOptions } from '@nestjs/microservices';
 * import { AppModule } from './app.module';
 *
 * async function bootstrap() {
 *   const app = await NestFactory.createMicroservice<MicroserviceOptions>(
 *     AppModule,
 *     {
 *       transport: Transport.TCP,
 *       options: {
 *         host: '127.0.0.1',
 *         port: 3001,
 *       },
 *     },
 *   );
 *
 *   // 注册全局管道
 *   app.useGlobalPipes(new ValidationPipe());
 *
 *   // 启动微服务
 *   await app.listen();
 *   console.log('微服务正在监听...');
 * }
 * bootstrap();
 * ```
 *
 * @example
 * ```typescript
 * // 在微服务控制器中处理消息
 * @Controller()
 * export class MathController {
 *   @MessagePattern({ cmd: 'sum' })
 *   sum(@Payload() data: number[]): number {
 *     return data.reduce((a, b) => a + b, 0);
 *   }
 *
 *   @EventPattern('user_created')
 *   handleUserCreated(@Payload() data: UserCreatedEvent) {
 *     console.log('用户创建事件:', data);
 *   }
 * }
 * ```
 *
 * @publicApi
 */
export interface INestMicroservice extends INestApplicationContext {
  /**
   * 启动微服务
   *
   * 开始监听传入的消息。
   *
   * @returns Promise，在微服务启动后解析
   *
   * @example
   * ```typescript
   * await app.listen();
   * console.log('微服务已启动并正在监听消息');
   * ```
   */
  listen(): Promise<any>;

  /**
   * 注册 WebSocket 适配器
   *
   * 用于在网关中使用的 WebSocket 适配器。
   * 当你想要覆盖默认的 `socket.io` 库时使用。
   *
   * @param adapter - WebSocket 适配器实例
   * @returns 微服务实例（支持链式调用）
   *
   * @example
   * ```typescript
   * import { WsAdapter } from '@nestjs/platform-ws';
   *
   * app.useWebSocketAdapter(new WsAdapter(app));
   * ```
   */
  useWebSocketAdapter(adapter: WebSocketAdapter): this;

  /**
   * 注册全局异常过滤器
   *
   * 注册的过滤器将用于每个消息模式处理程序。
   *
   * @param filters - 异常过滤器实例
   * @returns 微服务实例（支持链式调用）
   *
   * @example
   * ```typescript
   * app.useGlobalFilters(new RpcExceptionFilter());
   * ```
   */
  useGlobalFilters(...filters: ExceptionFilter[]): this;

  /**
   * 注册全局管道
   *
   * 注册的管道将用于每个消息模式处理程序。
   *
   * @param pipes - 管道实例
   * @returns 微服务实例（支持链式调用）
   *
   * @example
   * ```typescript
   * import { ValidationPipe } from '@nestjs/common';
   *
   * app.useGlobalPipes(new ValidationPipe({
   *   whitelist: true,
   *   transform: true,
   * }));
   * ```
   */
  useGlobalPipes(...pipes: PipeTransform<any>[]): this;

  /**
   * 注册全局拦截器
   *
   * 注册的拦截器将用于每个消息模式处理程序。
   *
   * @param interceptors - 拦截器实例
   * @returns 微服务实例（支持链式调用）
   *
   * @example
   * ```typescript
   * app.useGlobalInterceptors(new LoggingInterceptor());
   * ```
   */
  useGlobalInterceptors(...interceptors: NestInterceptor[]): this;

  /**
   * 注册全局守卫
   *
   * 注册的守卫将用于每个消息模式处理程序。
   *
   * @param guards - 守卫实例
   * @returns 微服务实例（支持链式调用）
   *
   * @example
   * ```typescript
   * app.useGlobalGuards(new AuthGuard());
   * ```
   */
  useGlobalGuards(...guards: CanActivate[]): this;

  /**
   * 终止微服务
   *
   * 关闭微服务并释放资源。
   *
   * @returns Promise，在关闭完成后解析
   *
   * @example
   * ```typescript
   * // 优雅关闭
   * process.on('SIGTERM', async () => {
   *   await app.close();
   *   process.exit(0);
   * });
   * ```
   */
  close(): Promise<void>;

  /**
   * 状态变化的 Observable
   *
   * 返回一个 Observable，当微服务状态发生变化时发出通知。
   *
   * @returns Observable，发出状态变化字符串
   *
   * @example
   * ```typescript
   * app.status.subscribe(status => {
   *   console.log('微服务状态:', status);
   * });
   * ```
   */
  status: Observable<string>;

  /**
   * 注册事件监听器
   *
   * 为指定事件注册监听器回调函数。
   *
   * @typeParam EventsMap - 事件映射类型
   * @typeParam EventKey - 事件键类型
   * @typeParam EventCallback - 事件回调函数类型
   * @param event - 事件名称
   * @param callback - 事件触发时执行的回调函数
   *
   * @example
   * ```typescript
   * app.on('close', () => {
   *   console.log('微服务已关闭');
   * });
   *
   * app.on('error', (err) => {
   *   console.error('微服务错误:', err);
   * });
   * ```
   */
  on<
    EventsMap extends Record<string, Function> = Record<string, Function>,
    EventKey extends keyof EventsMap = keyof EventsMap,
    EventCallback extends EventsMap[EventKey] = EventsMap[EventKey],
  >(
    event: EventKey,
    callback: EventCallback,
  ): void;

  /**
   * 获取底层服务器/代理实例
   *
   * 返回底层的服务器或代理实例。如果有多个服务器，返回服务器组。
   *
   * @typeParam T - 服务器实例类型
   * @returns 底层服务器实例
   *
   * @example
   * ```typescript
   * // 获取 TCP 服务器实例
   * const server = app.unwrap<Server>();
   *
   * // 获取 Kafka 客户端实例
   * const kafka = app.unwrap<Kafka>();
   *
   * // 获取 Redis 客户端实例
   * const redis = app.unwrap<Redis>();
   * ```
   */
  unwrap<T>(): T;
}
