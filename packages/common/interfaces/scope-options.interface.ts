/**
 * 作用域枚举
 *
 * 定义了 NestJS 依赖注入系统中 Provider 的生命周期作用域。
 * 不同的作用域决定了 Provider 实例的创建时机和共享方式。
 *
 * @remarks
 * 作用域的选择会影响应用程序的性能和行为：
 * - DEFAULT 作用域提供最佳性能，因为实例被缓存和重用
 * - TRANSIENT 和 REQUEST 作用域每次都创建新实例，开销更大
 * - REQUEST 作用域特别适用于需要请求级隔离的场景
 *
 * @example
 * ```typescript
 * import { Injectable, Scope } from '@nestjs/common';
 *
 * // 单例作用域（默认）
 * @Injectable()
 * class SingletonService {
 *   private counter = 0;
 *
 *   increment() {
 *     return ++this.counter;  // 所有使用者共享同一个计数器
 *   }
 * }
 *
 * // 瞬态作用域
 * @Injectable({ scope: Scope.TRANSIENT })
 * class TransientService {
 *   private id = Math.random();
 *
 *   getId() {
 *     return this.id;  // 每次注入都是新实例，id 不同
 *   }
 * }
 *
 * // 请求作用域
 * @Injectable({ scope: Scope.REQUEST })
 * class RequestScopedService {
 *   constructor(@Inject(REQUEST) private request: Request) {}
 *
 *   getUser() {
 *     return this.request.user;  // 可以安全访问当前请求的用户信息
 *   }
 * }
 * ```
 *
 * @see {@link https://docs.nestjs.com/fundamentals/injection-scopes | 注入作用域文档}
 * @publicApi
 */
export enum Scope {
  /**
   * 默认作用域（单例）
   *
   * Provider 可以在多个类之间共享。Provider 的生命周期严格绑定到应用程序生命周期。
   * 一旦应用程序启动完成，所有 Provider 都已实例化。
   *
   * @remarks
   * 这是推荐的默认选择，因为：
   * - 最佳性能：实例只创建一次
   * - 最低内存占用：只有一个实例
   * - 适用于无状态服务
   *
   * @example
   * ```typescript
   * // 配置服务非常适合使用单例
   * @Injectable()  // 默认就是 Scope.DEFAULT
   * class ConfigService {
   *   private readonly config: Record<string, any>;
   *
   *   constructor() {
   *     this.config = this.loadConfig();
   *   }
   *
   *   get(key: string) {
   *     return this.config[key];
   *   }
   * }
   * ```
   */
  DEFAULT,

  /**
   * 瞬态作用域
   *
   * 每次注入时都会创建一个新的私有实例。不同的消费者会获得不同的实例。
   *
   * @remarks
   * 适用场景：
   * - 需要完全隔离状态的场景
   * - 每个消费者需要独立配置的场景
   * - 实例状态不应该被共享的场景
   *
   * @example
   * ```typescript
   * // 每个消费者需要独立的日志上下文
   * @Injectable({ scope: Scope.TRANSIENT })
   * class LoggerService {
   *   private context: string;
   *
   *   setContext(context: string) {
   *     this.context = context;
   *   }
   *
   *   log(message: string) {
   *     console.log(`[${this.context}] ${message}`);
   *   }
   * }
   *
   * // 使用时，每个服务获得独立的 logger 实例
   * @Injectable()
   * class UserService {
   *   constructor(private logger: LoggerService) {
   *     this.logger.setContext('UserService');
   *   }
   * }
   * ```
   */
  TRANSIENT,

  /**
   * 请求作用域
   *
   * 为每个请求处理管道创建一个新实例。请求完成后，实例将被垃圾回收。
   *
   * @remarks
   * 适用场景：
   * - 需要访问请求特定数据（如用户信息、请求 ID）
   * - 多租户应用程序
   * - 需要请求级别隔离的场景
   *
   * 注意事项：
   * - 使用请求作用域会影响性能
   * - 请求作用域的 Provider 的所有依赖也会变成请求作用域
   * - 不能在应用程序启动时注入请求作用域的 Provider
   *
   * @example
   * ```typescript
   * import { Injectable, Scope, Inject } from '@nestjs/common';
   * import { REQUEST } from '@nestjs/core';
   * import { Request } from 'express';
   *
   * @Injectable({ scope: Scope.REQUEST })
   * class RequestContextService {
   *   constructor(@Inject(REQUEST) private request: Request) {}
   *
   *   getRequestId(): string {
   *     return this.request.headers['x-request-id'] as string;
   *   }
   *
   *   getCurrentUser() {
   *     return this.request.user;
   *   }
   *
   *   getTenantId(): string {
   *     return this.request.headers['x-tenant-id'] as string;
   *   }
   * }
   * ```
   */
  REQUEST,
}

/**
 * 作用域选项接口
 *
 * 用于配置 Provider 或 Controller 的注入作用域和相关选项。
 * 可以在 `@Injectable()` 或 `@Controller()` 装饰器中使用。
 *
 * @example
 * ```typescript
 * import { Injectable, Controller, Scope } from '@nestjs/common';
 *
 * // 在 Provider 上使用
 * @Injectable({ scope: Scope.REQUEST })
 * class RequestScopedService {}
 *
 * // 在 Controller 上使用
 * @Controller({ path: 'users', scope: Scope.REQUEST })
 * class UsersController {}
 *
 * // 使用持久化选项
 * @Injectable({ scope: Scope.REQUEST, durable: true })
 * class DurableRequestService {}
 * ```
 *
 * @see {@link https://docs.nestjs.com/fundamentals/injection-scopes | 注入作用域文档}
 * @publicApi
 */
export interface ScopeOptions {
  /**
   * 指定被注入的 Provider 或 Controller 的生命周期
   *
   * @default Scope.DEFAULT
   */
  scope?: Scope;

  /**
   * 将 Provider 标记为持久的
   *
   * 此标志可与自定义上下文 ID 工厂策略结合使用，以构建懒加载的依赖注入子树。
   * 持久化 Provider 不会随请求结束而销毁，而是保持活跃直到应用程序关闭。
   *
   * @remarks
   * 此标志只能与 `scope = Scope.REQUEST` 一起使用。
   *
   * 使用场景：
   * - 多租户应用程序中，为每个租户维护独立的服务实例
   * - 需要跨请求保持状态的请求作用域 Provider
   *
   * @example
   * ```typescript
   * import { Injectable, Scope } from '@nestjs/common';
   *
   * // 多租户场景：为每个租户创建持久的数据库连接
   * @Injectable({ scope: Scope.REQUEST, durable: true })
   * class TenantDatabaseService {
   *   private connection: Connection;
   *
   *   async connect(tenantId: string) {
   *     // 连接会在租户的整个生命周期内保持
   *     this.connection = await createTenantConnection(tenantId);
   *   }
   * }
   *
   * // 配合 ContextIdFactory 使用
   * // 在 main.ts 中
   * ContextIdFactory.apply(new TenantContextIdStrategy());
   * ```
   *
   * @see {@link https://docs.nestjs.com/fundamentals/injection-scopes#durable-providers | 持久化 Provider 文档}
   * @default false
   */
  durable?: boolean;
}
