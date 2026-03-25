import { ExecutionContext } from '@nestjs/common';
import { Type } from '@nestjs/common/interfaces';
import {
  ContextType,
  HttpArgumentsHost,
  RpcArgumentsHost,
  WsArgumentsHost,
} from '@nestjs/common/interfaces/features/arguments-host.interface';

/**
 * ExecutionContextHost（执行上下文宿主）
 *
 * 实现 ExecutionContext 接口的具体类，用于封装当前请求的执行上下文信息。
 * 这是 NestJS 中守卫、拦截器、管道和异常过滤器访问请求上下文的核心类。
 *
 * 执行上下文提供了以下能力：
 * 1. 获取当前处理的控制器类和方法
 * 2. 访问请求参数（根据上下文类型：HTTP、RPC、WebSocket）
 * 3. 在不同协议间切换获取相应的参数宿主
 *
 * 上下文类型：
 * - 'http': HTTP 请求（Express/Fastify）
 * - 'ws': WebSocket 连接
 * - 'rpc': 微服务 RPC 调用
 *
 * @example
 * ```typescript
 * // 在守卫中使用执行上下文
 * @Injectable()
 * export class AuthGuard implements CanActivate {
 *   canActivate(context: ExecutionContext): boolean {
 *     // 获取控制器类
 *     const controller = context.getClass();
 *     // 获取处理方法
 *     const handler = context.getHandler();
 *
 *     // 根据上下文类型获取请求
 *     if (context.getType() === 'http') {
 *       const request = context.switchToHttp().getRequest();
 *       return this.validateRequest(request);
 *     }
 *     return false;
 *   }
 * }
 *
 * // 在拦截器中使用
 * @Injectable()
 * export class LoggingInterceptor implements NestInterceptor {
 *   intercept(context: ExecutionContext, next: CallHandler) {
 *     const methodName = context.getHandler().name;
 *     const className = context.getClass().name;
 *     console.log(`调用 ${className}.${methodName}()`);
 *     return next.handle();
 *   }
 * }
 * ```
 */
export class ExecutionContextHost implements ExecutionContext {
  /**
   * 当前上下文类型，默认为 'http'
   */
  private contextType = 'http';

  /**
   * 创建执行上下文宿主实例
   *
   * @param args - 请求参数数组（HTTP: [request, response, next]，WS: [client, data]）
   * @param constructorRef - 控制器类的构造函数引用
   * @param handler - 当前处理的方法函数引用
   *
   * @example
   * ```typescript
   * const context = new ExecutionContextHost(
   *   [request, response, next],
   *   UserController,
   *   UserController.prototype.getUser,
   * );
   * ```
   */
  constructor(
    private readonly args: any[],
    private readonly constructorRef: Type<any> | null = null,
    private readonly handler: Function | null = null,
  ) {}

  /**
   * 设置上下文类型
   *
   * @param type - 上下文类型（'http'、'ws'、'rpc' 或自定义类型）
   *
   * @example
   * ```typescript
   * context.setType('http');
   * context.setType('ws');
   * context.setType('rpc');
   * context.setType<'graphql'>('graphql'); // 自定义类型
   * ```
   */
  setType<TContext extends string = ContextType>(type: TContext) {
    type && (this.contextType = type);
  }

  /**
   * 获取当前上下文类型
   *
   * @returns 上下文类型字符串
   *
   * @example
   * ```typescript
   * const type = context.getType(); // 'http'
   *
   * // 根据类型执行不同逻辑
   * switch (context.getType()) {
   *   case 'http':
   *     return this.handleHttp(context);
   *   case 'ws':
   *     return this.handleWs(context);
   *   case 'rpc':
   *     return this.handleRpc(context);
   * }
   * ```
   */
  getType<TContext extends string = ContextType>(): TContext {
    return this.contextType as TContext;
  }

  /**
   * 获取当前处理器所属的控制器类
   *
   * @returns 控制器类的构造函数
   *
   * @example
   * ```typescript
   * const controllerClass = context.getClass();
   * console.log(controllerClass.name); // 'UserController'
   *
   * // 可用于获取类上的元数据
   * const roles = Reflect.getMetadata('roles', controllerClass);
   * ```
   */
  getClass<T = any>(): Type<T> {
    return this.constructorRef!;
  }

  /**
   * 获取当前正在执行的处理方法
   *
   * @returns 处理方法函数引用
   *
   * @example
   * ```typescript
   * const handler = context.getHandler();
   * console.log(handler.name); // 'getUser'
   *
   * // 可用于获取方法上的元数据
   * const roles = Reflect.getMetadata('roles', handler);
   * ```
   */
  getHandler(): Function {
    return this.handler!;
  }

  /**
   * 获取所有请求参数
   *
   * @returns 参数数组
   *
   * @example
   * ```typescript
   * // HTTP 上下文
   * const [request, response, next] = context.getArgs();
   *
   * // WebSocket 上下文
   * const [client, data] = context.getArgs();
   * ```
   */
  getArgs<T extends Array<any> = any[]>(): T {
    return this.args as T;
  }

  /**
   * 根据索引获取指定参数
   *
   * @param index - 参数索引
   * @returns 指定索引的参数
   *
   * @example
   * ```typescript
   * // 获取 HTTP 请求对象（索引0）
   * const request = context.getArgByIndex(0);
   *
   * // 获取 HTTP 响应对象（索引1）
   * const response = context.getArgByIndex(1);
   * ```
   */
  getArgByIndex<T = any>(index: number): T {
    return this.args[index] as T;
  }

  /**
   * 切换到 RPC 参数宿主
   *
   * 用于微服务场景，获取 RPC 调用的数据和上下文。
   *
   * @returns RPC 参数宿主对象
   *
   * @example
   * ```typescript
   * // 在微服务处理器中
   * @MessagePattern('get_user')
   * getUser(@Ctx() context: ExecutionContext) {
   *   const rpcContext = context.switchToRpc();
   *
   *   // 获取传递的数据
   *   const data = rpcContext.getData(); // { id: 1 }
   *
   *   // 获取 RPC 上下文（如 Kafka 消息元数据）
   *   const ctx = rpcContext.getContext();
   * }
   * ```
   */
  switchToRpc(): RpcArgumentsHost {
    return Object.assign(this, {
      getData: () => this.getArgByIndex(0),
      getContext: () => this.getArgByIndex(1),
    });
  }

  /**
   * 切换到 HTTP 参数宿主
   *
   * 用于 HTTP 请求场景，获取请求、响应和 next 函数。
   *
   * @returns HTTP 参数宿主对象
   *
   * @example
   * ```typescript
   * // 在守卫中获取 HTTP 请求
   * @Injectable()
   * export class AuthGuard implements CanActivate {
   *   canActivate(context: ExecutionContext) {
   *     const http = context.switchToHttp();
   *
   *     // 获取请求对象（Express/Fastify Request）
   *     const request = http.getRequest();
   *
   *     // 获取响应对象
   *     const response = http.getResponse();
   *
   *     // 获取 next 函数（Express 中间件）
   *     const next = http.getNext();
   *
   *     return this.validateRequest(request);
   *   }
   * }
   * ```
   */
  switchToHttp(): HttpArgumentsHost {
    return Object.assign(this, {
      getRequest: () => this.getArgByIndex(0),
      getResponse: () => this.getArgByIndex(1),
      getNext: () => this.getArgByIndex(2),
    });
  }

  /**
   * 切换到 WebSocket 参数宿主
   *
   * 用于 WebSocket 连接场景，获取客户端、数据和模式。
   *
   * @returns WebSocket 参数宿主对象
   *
   * @example
   * ```typescript
   * // 在 WebSocket 网关中
   * @WebSocketGateway()
   * export class EventsGateway {
   *   @SubscribeMessage('events')
   *   handleEvent(@ConnectedSocket() client: Socket, @MessageBody() data: any) {
   *     // 也可以通过上下文获取
   *   }
   * }
   *
   * // 在守卫中处理 WebSocket
   * @Injectable()
   * export class WsGuard implements CanActivate {
   *   canActivate(context: ExecutionContext) {
   *     const ws = context.switchToWs();
   *
   *     // 获取 WebSocket 客户端
   *     const client = ws.getClient();
   *
   *     // 获取传递的数据
   *     const data = ws.getData();
   *
   *     // 获取消息模式（事件名）
   *     const pattern = ws.getPattern(); // 'events'
   *
   *     return true;
   *   }
   * }
   * ```
   */
  switchToWs(): WsArgumentsHost {
    return Object.assign(this, {
      getClient: () => this.getArgByIndex(0),
      getData: () => this.getArgByIndex(1),
      getPattern: () => this.getArgByIndex(this.getArgs().length - 1),
    });
  }
}
