/**
 * 模块引用模块
 *
 * ModuleRef 是 NestJS 提供的运行时依赖访问接口。
 * 允许在运行时动态获取提供者实例，而不是通过构造函数注入。
 *
 * 主要用途：
 * - 动态获取提供者实例
 * - 解析请求作用域和瞬态作用域的实例
 * - 动态创建类实例
 * - 内省提供者的作用域信息
 *
 * @example
 * ```typescript
 * @Injectable()
 * class MyService {
 *   constructor(private moduleRef: ModuleRef) {}
 *
 *   async someMethod() {
 *     // 获取单例实例
 *     const userService = this.moduleRef.get(UserService);
 *
 *     // 解析请求作用域实例
 *     const contextId = ContextIdFactory.create();
 *     const requestService = await this.moduleRef.resolve(RequestService, contextId);
 *
 *     // 动态创建实例
 *     const dynamicInstance = await this.moduleRef.create(MyClass);
 *   }
 * }
 * ```
 *
 * @module
 */

import { IntrospectionResult, Scope, Type } from '@nestjs/common';
import { getClassScope } from '../helpers/get-class-scope';
import { isDurable } from '../helpers/is-durable';
import { AbstractInstanceResolver } from './abstract-instance-resolver';
import { NestContainer } from './container';
import { Injector } from './injector';
import { InstanceLinksHost } from './instance-links-host';
import { ContextId, InstanceWrapper } from './instance-wrapper';
import { Module } from './module';

/**
 * ModuleRef get/resolve 方法的选项接口
 *
 * @example
 * ```typescript
 * // 严格模式：只在当前模块中查找
 * const service = moduleRef.get(MyService, { strict: true });
 *
 * // 非严格模式：在所有模块中查找
 * const service = moduleRef.get(MyService, { strict: false });
 *
 * // 获取所有实例
 * const services = moduleRef.get(MyService, { each: true });
 * ```
 */
export interface ModuleRefGetOrResolveOpts {
  /**
   * 如果启用，查找将只在宿主模块中进行
   * @default true
   */
  strict?: boolean;
  /**
   * 如果启用，将返回该令牌下注册的所有实例列表，而不是第一个
   * @default false
   */
  each?: boolean;
}

/**
 * 模块引用抽象类
 *
 * 提供运行时访问依赖注入容器的能力。
 * 继承自 AbstractInstanceResolver，实现了实例查找和解析的核心逻辑。
 *
 * @example
 * ```typescript
 * @Injectable()
 * class DynamicService {
 *   constructor(private moduleRef: ModuleRef) {}
 *
 *   // 获取单例服务
 *   getUserService(): UserService {
 *     return this.moduleRef.get(UserService);
 *   }
 *
 *   // 解析请求作用域服务
 *   async getRequestService(contextId: ContextId): Promise<RequestService> {
 *     return this.moduleRef.resolve(RequestService, contextId);
 *   }
 *
 *   // 动态创建实例（不受 DI 容器管理）
 *   async createTransientInstance(): Promise<TransientService> {
 *     return this.moduleRef.create(TransientService);
 *   }
 *
 *   // 内省提供者作用域
 *   checkScope(): void {
 *     const result = this.moduleRef.introspect(UserService);
 *     console.log(result.scope); // Scope.DEFAULT | Scope.REQUEST | Scope.TRANSIENT
 *   }
 * }
 * ```
 */
export abstract class ModuleRef extends AbstractInstanceResolver {
  /** 注入器实例 */
  protected readonly injector: Injector;
  /** 实例链接宿主（延迟初始化） */
  private _instanceLinksHost: InstanceLinksHost;

  /**
   * 获取实例链接宿主
   * 延迟初始化以避免在容器未完全初始化时访问
   */
  protected get instanceLinksHost() {
    if (!this._instanceLinksHost) {
      this._instanceLinksHost = new InstanceLinksHost(this.container);
    }
    return this._instanceLinksHost;
  }

  /**
   * 构造函数
   *
   * @param container - NestJS 依赖注入容器
   */
  constructor(protected readonly container: NestContainer) {
    super();

    this.injector = new Injector({
      preview: container.contextOptions?.preview!,
      instanceDecorator:
        container.contextOptions?.instrument?.instanceDecorator,
    });
  }

  /**
   * 获取可注入对象或控制器的实例
   *
   * 用于获取单例实例。如果实例是请求作用域或瞬态作用域，会抛出异常。
   *
   * @template TInput - 输入类型
   * @template TResult - 返回类型
   * @param typeOrToken - 类型或注入令牌
   * @returns 实例
   * @throws {InvalidClassScopeException} 当尝试获取非单例实例时抛出
   *
   * @example
   * ```typescript
   * // 获取服务实例
   * const userService = this.moduleRef.get(UserService);
   *
   * // 使用字符串令牌
   * const config = this.moduleRef.get<ConfigType>('CONFIG');
   *
   * // 非严格模式（在所有模块中查找）
   * const service = this.moduleRef.get(SharedService, { strict: false });
   * ```
   */
  abstract get<TInput = any, TResult = TInput>(
    typeOrToken: Type<TInput> | Function | string | symbol,
  ): TResult;
  abstract get<TInput = any, TResult = TInput>(
    typeOrToken: Type<TInput> | Function | string | symbol,
    options: {
      strict?: boolean;
      each?: undefined | false;
    },
  ): TResult;
  abstract get<TInput = any, TResult = TInput>(
    typeOrToken: Type<TInput> | Function | string | symbol,
    options: {
      strict?: boolean;
      each: true;
    },
  ): Array<TResult>;
  abstract get<TInput = any, TResult = TInput>(
    typeOrToken: Type<TInput> | Function | string | symbol,
    options?: ModuleRefGetOrResolveOpts,
  ): TResult | Array<TResult>;

  /**
   * 解析瞬态或请求作用域的实例
   *
   * 与 get() 不同，resolve() 可以处理非单例作用域的实例。
   * 每次调用可能返回不同的实例（取决于作用域和上下文 ID）。
   *
   * @template TInput - 输入类型
   * @template TResult - 返回类型
   * @param typeOrToken - 类型或注入令牌
   * @param contextId - 上下文 ID（用于请求作用域）
   * @param options - 解析选项
   * @returns Promise 解析后的实例
   *
   * @example
   * ```typescript
   * // 解析请求作用域服务
   * const contextId = ContextIdFactory.create();
   * const requestService = await this.moduleRef.resolve(RequestService, contextId);
   *
   * // 解析瞬态服务（每次调用都是新实例）
   * const transient1 = await this.moduleRef.resolve(TransientService, contextId);
   * const transient2 = await this.moduleRef.resolve(TransientService, contextId);
   * // transient1 !== transient2 (如果是 TRANSIENT 作用域)
   *
   * // 在请求处理中使用
   * @Injectable({ scope: Scope.REQUEST })
   * class RequestHandler {
   *   async handle(request: Request) {
   *     const contextId = ContextIdFactory.getByRequest(request);
   *     const service = await this.moduleRef.resolve(MyService, contextId);
   *   }
   * }
   * ```
   */
  abstract resolve<TInput = any, TResult = TInput>(
    typeOrToken: Type<TInput> | Function | string | symbol,
  ): Promise<TResult>;
  abstract resolve<TInput = any, TResult = TInput>(
    typeOrToken: Type<TInput> | Function | string | symbol,
    contextId?: { id: number },
  ): Promise<TResult>;
  abstract resolve<TInput = any, TResult = TInput>(
    typeOrToken: Type<TInput> | Function | string | symbol,
    contextId?: { id: number },
    options?: { strict?: boolean; each?: undefined | false },
  ): Promise<TResult>;
  abstract resolve<TInput = any, TResult = TInput>(
    typeOrToken: Type<TInput> | Function | string | symbol,
    contextId?: { id: number },
    options?: { strict?: boolean; each: true },
  ): Promise<Array<TResult>>;
  abstract resolve<TInput = any, TResult = TInput>(
    typeOrToken: Type<TInput> | Function | string | symbol,
    contextId?: { id: number },
    options?: ModuleRefGetOrResolveOpts,
  ): Promise<TResult | Array<TResult>>;

  /**
   * 动态创建类实例
   *
   * 创建的实例不受 DI 容器管理，但其依赖会被解析和注入。
   * 适用于需要动态创建短生命周期对象的场景。
   *
   * @template T - 类类型
   * @param type - 类
   * @param contextId - 上下文 ID（可选）
   * @returns Promise 创建的实例
   *
   * @example
   * ```typescript
   * // 动态创建实例
   * class MyDto {
   *   constructor(private userService: UserService) {}
   * }
   *
   * const dto = await this.moduleRef.create(MyDto);
   * // dto.userService 已被注入
   * ```
   */
  public abstract create<T = any>(
    type: Type<T>,
    contextId?: ContextId,
  ): Promise<T>;

  /**
   * 内省提供者
   *
   * 获取提供者的作用域信息。
   *
   * @template T - 提供者类型
   * @param token - 注入令牌
   * @returns 内省结果
   *
   * @example
   * ```typescript
   * const result = this.moduleRef.introspect(UserService);
   * if (result.scope === Scope.REQUEST) {
   *   console.log('UserService 是请求作用域');
   * }
   * ```
   */
  public introspect<T = any>(
    token: Type<T> | string | symbol,
  ): IntrospectionResult {
    const { wrapperRef } = this.instanceLinksHost.get(token);

    let scope = Scope.DEFAULT;
    if (!wrapperRef.isDependencyTreeStatic()) {
      scope = Scope.REQUEST;
    } else if (wrapperRef.isTransient) {
      scope = Scope.TRANSIENT;
    }
    return { scope };
  }

  /**
   * 按上下文 ID 注册请求
   *
   * 将请求对象与特定上下文 ID 关联，使得请求作用域的提供者可以访问请求对象。
   *
   * @template T - 请求类型
   * @param request - 请求对象
   * @param contextId - 上下文 ID
   *
   * @example
   * ```typescript
   * // 在中间件或守卫中
   * const contextId = ContextIdFactory.create();
   * this.moduleRef.registerRequestByContextId(request, contextId);
   *
   * // 之后请求作用域的提供者可以注入 REQUEST
   * @Injectable({ scope: Scope.REQUEST })
   * class RequestService {
   *   constructor(@Inject(REQUEST) private request: Request) {}
   * }
   * ```
   */
  public registerRequestByContextId<T = any>(request: T, contextId: ContextId) {
    this.container.registerRequestProvider(request, contextId);
  }

  /**
   * 实例化类
   *
   * 内部方法：创建类实例并注入依赖。
   *
   * @template T - 类类型
   * @param type - 类
   * @param moduleRef - 模块引用
   * @param contextId - 上下文 ID
   * @returns Promise 创建的实例
   * @protected
   */
  protected async instantiateClass<T = any>(
    type: Type<T>,
    moduleRef: Module,
    contextId?: ContextId,
  ): Promise<T> {
    // 创建临时的实例包装器
    const wrapper = new InstanceWrapper({
      name: type && type.name,
      metatype: type,
      isResolved: false,
      scope: getClassScope(type),
      durable: isDurable(type),
      host: moduleRef,
    });

    /* eslint-disable-next-line no-async-promise-executor */
    return new Promise<T>(async (resolve, reject) => {
      try {
        const callback = async (instances: any[]) => {
          // 解析属性依赖
          const properties = await this.injector.resolveProperties(
            wrapper,
            moduleRef,
            undefined,
            contextId,
          );
          // 创建实例并注入属性
          const instance = new type(...instances);
          this.injector.applyProperties(instance, properties);
          resolve(instance);
        };

        // 解析构造函数依赖
        await this.injector.resolveConstructorParams<T>(
          wrapper,
          moduleRef,
          undefined,
          callback,
          contextId,
        );
      } catch (err) {
        reject(err);
      }
    });
  }
}
