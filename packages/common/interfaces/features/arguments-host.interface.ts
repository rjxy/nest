/**
 * 上下文类型
 *
 * 定义 NestJS 支持的三种应用程序上下文类型：
 * - `http`: HTTP/REST API 应用
 * - `ws`: WebSocket 应用
 * - `rpc`: 微服务/RPC 应用
 *
 * @example
 * ```typescript
 * const type = context.getType();  // 'http' | 'ws' | 'rpc'
 *
 * if (type === 'http') {
 *   const request = context.switchToHttp().getRequest();
 * }
 * ```
 */
export type ContextType = 'http' | 'ws' | 'rpc';

/**
 * HTTP 参数宿主接口
 *
 * 提供获取 HTTP 请求和响应对象的方法。
 * 在处理 HTTP 请求时（如在守卫、拦截器、异常过滤器中），
 * 使用此接口访问底层的请求/响应对象。
 *
 * @example
 * ```typescript
 * @Injectable()
 * export class LoggingInterceptor implements NestInterceptor {
 *   intercept(context: ExecutionContext, next: CallHandler) {
 *     const http = context.switchToHttp();
 *     const request = http.getRequest<Request>();
 *     const response = http.getResponse<Response>();
 *
 *     console.log(`请求: ${request.method} ${request.url}`);
 *
 *     return next.handle().pipe(
 *       tap(() => console.log(`响应状态: ${response.statusCode}`))
 *     );
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 在守卫中使用
 * @Injectable()
 * export class AuthGuard implements CanActivate {
 *   canActivate(context: ExecutionContext): boolean {
 *     const request = context.switchToHttp().getRequest();
 *     const token = request.headers.authorization;
 *     return this.validateToken(token);
 *   }
 * }
 * ```
 *
 * @publicApi
 */
export interface HttpArgumentsHost {
  /**
   * 获取当前正在处理的请求对象
   *
   * 返回的请求对象类型取决于使用的 HTTP 平台：
   * - Express: `express.Request`
   * - Fastify: `FastifyRequest`
   *
   * @typeParam T - 请求对象类型
   * @returns 请求对象
   *
   * @example
   * ```typescript
   * // Express
   * const request = http.getRequest<Request>();
   * console.log(request.body, request.query, request.params);
   *
   * // Fastify
   * const request = http.getRequest<FastifyRequest>();
   * console.log(request.body, request.query, request.params);
   * ```
   */
  getRequest<T = any>(): T;

  /**
   * 获取当前正在处理的响应对象
   *
   * 返回的响应对象类型取决于使用的 HTTP 平台：
   * - Express: `express.Response`
   * - Fastify: `FastifyReply`
   *
   * @typeParam T - 响应对象类型
   * @returns 响应对象
   *
   * @example
   * ```typescript
   * // Express
   * const response = http.getResponse<Response>();
   * response.status(200).json({ message: 'OK' });
   *
   * // Fastify
   * const response = http.getResponse<FastifyReply>();
   * response.code(200).send({ message: 'OK' });
   * ```
   */
  getResponse<T = any>(): T;

  /**
   * 获取 next 函数（主要用于 Express 中间件）
   *
   * @typeParam T - next 函数类型
   * @returns next 函数
   *
   * @example
   * ```typescript
   * const next = http.getNext();
   * next();  // 继续执行下一个中间件
   * ```
   */
  getNext<T = any>(): T;
}

/**
 * WebSocket 参数宿主接口
 *
 * 提供获取 WebSocket 数据和客户端对象的方法。
 * 在处理 WebSocket 消息时（如在守卫、拦截器、异常过滤器中），
 * 使用此接口访问消息数据和客户端连接。
 *
 * @example
 * ```typescript
 * @Injectable()
 * export class WsAuthGuard implements CanActivate {
 *   canActivate(context: ExecutionContext): boolean {
 *     const ws = context.switchToWs();
 *     const client = ws.getClient<Socket>();
 *     const data = ws.getData();
 *
 *     // 从客户端 handshake 中获取认证信息
 *     const token = client.handshake.auth.token;
 *     return this.validateToken(token);
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 在 WebSocket 网关中
 * @WebSocketGateway()
 * export class EventsGateway {
 *   @SubscribeMessage('message')
 *   handleMessage(
 *     @MessageBody() data: { content: string },
 *     @ConnectedSocket() client: Socket,
 *   ) {
 *     // 广播消息给所有连接的客户端
 *     client.broadcast.emit('message', data);
 *   }
 * }
 * ```
 *
 * @publicApi
 */
export interface WsArgumentsHost {
  /**
   * 获取 WebSocket 消息数据
   *
   * @typeParam T - 数据类型
   * @returns 消息数据对象
   *
   * @example
   * ```typescript
   * const data = ws.getData<{ message: string, roomId: string }>();
   * console.log(data.message, data.roomId);
   * ```
   */
  getData<T = any>(): T;

  /**
   * 获取 WebSocket 客户端对象
   *
   * 返回的客户端对象类型取决于使用的 WebSocket 适配器：
   * - Socket.io: `Socket`
   * - ws: `WebSocket`
   *
   * @typeParam T - 客户端对象类型
   * @returns 客户端对象
   *
   * @example
   * ```typescript
   * // Socket.io
   * const client = ws.getClient<Socket>();
   * client.emit('event', { data: 'Hello' });
   *
   * // 断开连接
   * client.disconnect();
   * ```
   */
  getClient<T = any>(): T;

  /**
   * 获取事件模式/名称
   *
   * 返回当前正在处理的 WebSocket 事件名称。
   *
   * @returns 事件模式字符串
   *
   * @example
   * ```typescript
   * const pattern = ws.getPattern();
   * console.log(`处理事件: ${pattern}`);  // 例如: 'message', 'join-room'
   * ```
   */
  getPattern(): string;
}

/**
 * RPC 参数宿主接口
 *
 * 提供获取微服务/RPC 数据对象的方法。
 * 在处理微服务消息时（如在守卫、拦截器、异常过滤器中），
 * 使用此接口访问消息数据和上下文。
 *
 * @example
 * ```typescript
 * @Injectable()
 * export class RpcLoggingInterceptor implements NestInterceptor {
 *   intercept(context: ExecutionContext, next: CallHandler) {
 *     const rpc = context.switchToRpc();
 *     const data = rpc.getData();
 *     const ctx = rpc.getContext();
 *
 *     console.log('RPC 请求数据:', data);
 *     console.log('RPC 上下文:', ctx);
 *
 *     return next.handle();
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 在微服务控制器中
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
export interface RpcArgumentsHost {
  /**
   * 获取 RPC 消息数据
   *
   * @typeParam T - 数据类型
   * @returns 消息数据对象
   *
   * @example
   * ```typescript
   * const data = rpc.getData<{ userId: string, action: string }>();
   * console.log(data.userId, data.action);
   * ```
   */
  getData<T = any>(): T;

  /**
   * 获取 RPC 上下文对象
   *
   * 上下文对象包含与传输层相关的信息，如消息模式、消息属性等。
   * 具体内容取决于使用的微服务传输层。
   *
   * @typeParam T - 上下文对象类型
   * @returns 上下文对象
   *
   * @example
   * ```typescript
   * // TCP 传输
   * const ctx = rpc.getContext<TcpContext>();
   * const pattern = ctx.getPattern();
   *
   * // Kafka 传输
   * const ctx = rpc.getContext<KafkaContext>();
   * const topic = ctx.getTopic();
   * const partition = ctx.getPartition();
   *
   * // RabbitMQ 传输
   * const ctx = rpc.getContext<RmqContext>();
   * const channel = ctx.getChannelRef();
   * const message = ctx.getMessage();
   * ```
   */
  getContext<T = any>(): T;
}

/**
 * 参数宿主接口
 *
 * 提供获取传递给处理程序的参数的方法。
 * 允许选择适当的执行上下文（如 HTTP、RPC 或 WebSocket）来检索参数。
 *
 * ArgumentsHost 是 NestJS 中跨平台访问请求参数的核心抽象。
 * 它被 ExecutionContext 继承，在守卫、拦截器、异常过滤器和管道中广泛使用。
 *
 * @remarks
 * ArgumentsHost 的设计理念是提供统一的接口来访问不同类型应用程序的参数：
 * - HTTP 应用：request, response, next
 * - WebSocket 应用：client, data
 * - 微服务应用：data, context
 *
 * @example
 * ```typescript
 * // 在异常过滤器中使用
 * @Catch(HttpException)
 * export class HttpExceptionFilter implements ExceptionFilter {
 *   catch(exception: HttpException, host: ArgumentsHost) {
 *     // 根据上下文类型采取不同的处理方式
 *     const type = host.getType();
 *
 *     if (type === 'http') {
 *       const ctx = host.switchToHttp();
 *       const response = ctx.getResponse();
 *       const status = exception.getStatus();
 *
 *       response.status(status).json({
 *         statusCode: status,
 *         message: exception.message,
 *       });
 *     } else if (type === 'ws') {
 *       const ctx = host.switchToWs();
 *       const client = ctx.getClient();
 *       client.emit('error', { message: exception.message });
 *     } else if (type === 'rpc') {
 *       // 返回 RxJS Observable
 *       return throwError(() => exception);
 *     }
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 跨平台的守卫
 * @Injectable()
 * export class AuthGuard implements CanActivate {
 *   canActivate(context: ExecutionContext): boolean {
 *     const type = context.getType();
 *
 *     let token: string;
 *
 *     if (type === 'http') {
 *       const request = context.switchToHttp().getRequest();
 *       token = request.headers.authorization;
 *     } else if (type === 'ws') {
 *       const client = context.switchToWs().getClient();
 *       token = client.handshake.auth.token;
 *     } else if (type === 'rpc') {
 *       const data = context.switchToRpc().getData();
 *       token = data.token;
 *     }
 *
 *     return this.validateToken(token);
 *   }
 * }
 * ```
 *
 * @publicApi
 */
export interface ArgumentsHost {
  /**
   * 获取传递给处理程序的参数数组
   *
   * 返回的数组内容取决于上下文类型：
   * - HTTP: [request, response, next]
   * - WebSocket: [client, data]
   * - RPC: [data, context]
   *
   * @typeParam T - 参数数组类型
   * @returns 参数数组
   *
   * @example
   * ```typescript
   * const args = host.getArgs();
   * // HTTP: [Request, Response, NextFunction]
   * // WS: [Socket, MessageData]
   * // RPC: [Data, Context]
   * ```
   */
  getArgs<T extends Array<any> = any[]>(): T;

  /**
   * 按索引获取特定参数
   *
   * @typeParam T - 参数类型
   * @param index - 要检索的参数索引
   * @returns 指定索引的参数
   *
   * @example
   * ```typescript
   * // HTTP 上下文
   * const request = host.getArgByIndex(0);   // Request
   * const response = host.getArgByIndex(1);  // Response
   * const next = host.getArgByIndex(2);      // NextFunction
   * ```
   */
  getArgByIndex<T = any>(index: number): T;

  /**
   * 切换到 RPC 上下文
   *
   * @returns 提供获取 RPC 参数方法的接口
   *
   * @example
   * ```typescript
   * const rpc = host.switchToRpc();
   * const data = rpc.getData();
   * const context = rpc.getContext();
   * ```
   */
  switchToRpc(): RpcArgumentsHost;

  /**
   * 切换到 HTTP 上下文
   *
   * @returns 提供获取 HTTP 参数方法的接口
   *
   * @example
   * ```typescript
   * const http = host.switchToHttp();
   * const request = http.getRequest();
   * const response = http.getResponse();
   * ```
   */
  switchToHttp(): HttpArgumentsHost;

  /**
   * 切换到 WebSocket 上下文
   *
   * @returns 提供获取 WebSocket 参数方法的接口
   *
   * @example
   * ```typescript
   * const ws = host.switchToWs();
   * const client = ws.getClient();
   * const data = ws.getData();
   * const pattern = ws.getPattern();
   * ```
   */
  switchToWs(): WsArgumentsHost;

  /**
   * 获取当前执行上下文类型
   *
   * @typeParam TContext - 上下文类型字符串
   * @returns 当前执行上下文类型（'http' | 'ws' | 'rpc' 或自定义类型）
   *
   * @example
   * ```typescript
   * const type = host.getType();  // 'http' | 'ws' | 'rpc'
   *
   * // 自定义上下文类型（如 GraphQL）
   * const type = host.getType<'http' | 'ws' | 'rpc' | 'graphql'>();
   * ```
   */
  getType<TContext extends string = ContextType>(): TContext;
}
