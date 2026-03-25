import { isObject } from '@nestjs/common/utils/shared.utils';
import { ContextId, HostComponentInfo } from '../injector/instance-wrapper';
import { REQUEST_CONTEXT_ID } from '../router/request/request-constants';

/**
 * 创建一个新的上下文ID
 *
 * 生成一个随机标识符用于追踪异步执行上下文。
 * 标识符不需要唯一也不需要不可预测，因为 WeakMap 使用对象作为键（引用比较）。
 * 即使标识符数字相等，WeakMap 也会通过对象引用正确地将异步上下文与其内部映射值关联。
 * 当请求处理完成后，对象会自动被移除（闭包机制）。
 *
 * @returns 新创建的上下文ID对象
 *
 * @example
 * ```typescript
 * // 创建新的上下文ID
 * const contextId = createContextId();
 * console.log(contextId); // { id: 0.123456789 }
 *
 * // 用于请求作用域的依赖注入
 * const userService = await this.moduleRef.resolve(UserService, contextId);
 * ```
 */
export function createContextId(): ContextId {
  return { id: Math.random() };
}

/**
 * 上下文ID解析函数类型
 *
 * 接收主机组件信息，返回对应的上下文ID。
 * 用于实现自定义的上下文ID解析逻辑。
 */
export type ContextIdResolverFn = (info: HostComponentInfo) => ContextId;

/**
 * 上下文ID解析器接口
 *
 * 包含自定义负载和解析函数的完整解析器对象。
 *
 * @example
 * ```typescript
 * const resolver: ContextIdResolver = {
 *   payload: { tenantId: 'tenant-123' },
 *   resolve: (info) => {
 *     // 根据组件信息返回对应的上下文ID
 *     return tenantContextMap.get(info.token);
 *   },
 * };
 * ```
 */
export interface ContextIdResolver {
  /**
   * 与自定义上下文ID关联的负载数据
   */
  payload: unknown;

  /**
   * 上下文ID解析函数
   */
  resolve: ContextIdResolverFn;
}

/**
 * 上下文ID策略接口
 *
 * 定义如何将父级上下文ID附加到现有子级上下文ID的策略。
 * 这允许你构建可在不同上下文之间共享的持久DI子树。
 *
 * 应用场景：
 * - 多租户应用中共享租户级别的服务实例
 * - 在请求之间共享某些"持久"的依赖项
 * - 实现自定义的依赖注入生命周期
 *
 * @example
 * ```typescript
 * // 多租户策略示例
 * class TenantContextIdStrategy implements ContextIdStrategy<Request> {
 *   private tenants = new Map<string, ContextId>();
 *
 *   attach(contextId: ContextId, request: Request) {
 *     const tenantId = request.headers['x-tenant-id'];
 *     if (!tenantId) return undefined;
 *
 *     let tenantContextId = this.tenants.get(tenantId);
 *     if (!tenantContextId) {
 *       tenantContextId = createContextId();
 *       this.tenants.set(tenantId, tenantContextId);
 *     }
 *
 *     return (info: HostComponentInfo) => {
 *       // 如果依赖树是持久的，使用租户级别的上下文ID
 *       return info.isTreeDurable ? tenantContextId : contextId;
 *     };
 *   }
 * }
 *
 * // 在 main.ts 中应用策略
 * ContextIdFactory.apply(new TenantContextIdStrategy());
 * ```
 */
export interface ContextIdStrategy<T = any> {
  /**
   * 将父级上下文ID附加到现有子级上下文ID
   *
   * @param contextId - 自动生成的子级上下文ID
   * @param request - 请求对象
   * @returns 解析函数、解析器对象，或 undefined（表示不需要附加父级）
   */
  attach(
    contextId: ContextId,
    request: T,
  ): ContextIdResolverFn | ContextIdResolver | undefined;
}

/**
 * ContextIdFactory（上下文ID工厂）
 *
 * 用于生成和管理上下文ID的工厂类。上下文ID是 NestJS 中实现请求作用域（Request Scope）
 * 和瞬态作用域（Transient Scope）依赖注入的核心机制。
 *
 * 核心概念：
 * - 每个请求都有一个唯一的上下文ID
 * - 请求作用域的提供者在同一上下文ID下共享同一实例
 * - 可以通过策略模式实现跨请求的上下文共享（如多租户场景）
 *
 * @example
 * ```typescript
 * // 基本用法：创建新的上下文ID
 * const contextId = ContextIdFactory.create();
 *
 * // 从请求对象获取上下文ID
 * const contextId = ContextIdFactory.getByRequest(request);
 *
 * // 在控制器中使用
 * @Controller('users')
 * export class UsersController {
 *   constructor(private moduleRef: ModuleRef) {}
 *
 *   @Get(':id')
 *   async getUser(@Param('id') id: string, @Req() request: Request) {
 *     // 获取请求上下文ID
 *     const contextId = ContextIdFactory.getByRequest(request);
 *
 *     // 解析请求作用域的服务
 *     const userService = await this.moduleRef.resolve(
 *       UserService,
 *       contextId,
 *     );
 *     return userService.findById(id);
 *   }
 * }
 * ```
 */
export class ContextIdFactory {
  /**
   * 当前应用的上下文ID策略
   */
  private static strategy?: ContextIdStrategy;

  /**
   * 创建一个新的上下文ID
   *
   * @returns 新创建的上下文ID
   *
   * @example
   * ```typescript
   * const contextId = ContextIdFactory.create();
   * // 用于解析请求作用域的依赖
   * const service = await moduleRef.resolve(MyService, contextId);
   * ```
   */
  public static create(): ContextId {
    return createContextId();
  }

  /**
   * 根据请求对象获取或创建上下文ID
   *
   * 此方法会：
   * 1. 首先检查请求对象上是否已有上下文ID
   * 2. 检查指定的属性（如 'raw'）上是否有上下文ID
   * 3. 如果没有且设置了策略，则创建新的上下文ID并应用策略
   * 4. 如果都没有，则创建一个新的上下文ID
   *
   * @param request - 请求对象
   * @param propsToInspect - 要检查的属性名列表，默认为 ['raw']
   * @returns 上下文ID
   *
   * @example
   * ```typescript
   * // 在守卫或拦截器中获取上下文ID
   * @Injectable()
   * export class MyGuard implements CanActivate {
   *   canActivate(context: ExecutionContext) {
   *     const request = context.switchToHttp().getRequest();
   *     const contextId = ContextIdFactory.getByRequest(request);
   *
   *     // 使用上下文ID进行依赖解析
   *     // ...
   *     return true;
   *   }
   * }
   * ```
   */
  public static getByRequest<T extends Record<any, any> = any>(
    request: T,
    propsToInspect: string[] = ['raw'],
  ): ContextId {
    if (!request) {
      return ContextIdFactory.create();
    }
    // 检查请求对象本身是否有上下文ID
    if (request[REQUEST_CONTEXT_ID as any]) {
      return request[REQUEST_CONTEXT_ID as any];
    }
    // 检查指定属性上是否有上下文ID（如 Fastify 的 raw 属性）
    for (const key of propsToInspect) {
      if (request[key]?.[REQUEST_CONTEXT_ID]) {
        return request[key][REQUEST_CONTEXT_ID];
      }
    }
    // 如果没有策略，直接创建新的上下文ID
    if (!this.strategy) {
      return ContextIdFactory.create();
    }
    // 应用策略
    const contextId = createContextId();
    const resolverObjectOrFunction = this.strategy.attach(contextId, request);
    if (this.isContextIdResolverWithPayload(resolverObjectOrFunction!)) {
      contextId.getParent = resolverObjectOrFunction.resolve;
      contextId.payload = resolverObjectOrFunction.payload;
    } else {
      contextId.getParent = resolverObjectOrFunction;
    }
    return contextId;
  }

  /**
   * 注册自定义的上下文ID策略
   *
   * 策略允许你将父级上下文ID附加到现有上下文ID对象上，
   * 这对于实现多租户或跨请求共享某些依赖非常有用。
   *
   * @param strategy - 要应用的策略实例
   *
   * @example
   * ```typescript
   * // 在 main.ts 中应用多租户策略
   * async function bootstrap() {
   *   const app = await NestFactory.create(AppModule);
   *
   *   // 应用自定义上下文ID策略
   *   ContextIdFactory.apply(new TenantContextIdStrategy());
   *
   *   await app.listen(3000);
   * }
   * ```
   */
  public static apply(strategy: ContextIdStrategy) {
    this.strategy = strategy;
  }

  /**
   * 判断解析器是否为带负载的解析器对象
   *
   * @param resolverOrResolverFn - 解析器或解析函数
   * @returns 如果是带负载的解析器对象返回 true
   */
  private static isContextIdResolverWithPayload(
    resolverOrResolverFn: ContextIdResolver | ContextIdResolverFn,
  ): resolverOrResolverFn is ContextIdResolver {
    return isObject(resolverOrResolverFn);
  }
}
