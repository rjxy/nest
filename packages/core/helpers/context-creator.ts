import { Controller } from '@nestjs/common/interfaces';
import { STATIC_CONTEXT } from '../injector/constants';
import { ContextId, InstanceWrapper } from '../injector/instance-wrapper';

/**
 * ContextCreator（上下文创建器）抽象基类
 *
 * 这是 NestJS 框架中用于创建执行上下文的核心抽象类。
 * 它负责从控制器实例、方法回调和元数据中提取并组合上下文信息。
 *
 * 主要功能：
 * 1. 反射获取类级别和方法级别的元数据
 * 2. 合并全局、类级别和方法级别的元数据
 * 3. 创建具体的上下文对象（由子类实现）
 *
 * 元数据层级优先级（从低到高）：
 * 1. 全局元数据（Global Metadata）
 * 2. 类级别元数据（Class Metadata）
 * 3. 方法级别元数据（Method Metadata）
 *
 * 使用场景：
 * - Guards（守卫）上下文创建
 * - Interceptors（拦截器）上下文创建
 * - Pipes（管道）上下文创建
 * - Filters（过滤器）上下文创建
 *
 * @example
 * ```typescript
 * // 自定义上下文创建器实现
 * class GuardsContextCreator extends ContextCreator {
 *   public createConcreteContext<T extends any[], R extends any[]>(
 *     metadata: T,
 *     contextId?: ContextId,
 *     inquirerId?: string,
 *   ): R {
 *     // 从元数据中创建具体的守卫实例数组
 *     return metadata.map(guard => this.getGuardInstance(guard)) as R;
 *   }
 *
 *   public getGlobalMetadata<T extends any[]>(): T {
 *     // 返回全局注册的守卫
 *     return this.applicationConfig.getGlobalGuards() as T;
 *   }
 * }
 * ```
 */
export abstract class ContextCreator {
  /**
   * 创建具体的上下文对象（抽象方法，由子类实现）
   *
   * 此方法负责将元数据转换为实际可用的上下文对象数组。
   * 例如，将守卫类引用转换为守卫实例。
   *
   * @param metadata - 原始元数据数组
   * @param contextId - 上下文ID，用于请求作用域的依赖注入
   * @param inquirerId - 查询者ID，用于追踪依赖注入链
   * @returns 转换后的上下文对象数组
   *
   * @example
   * ```typescript
   * // 在 GuardsContextCreator 中的实现
   * createConcreteContext(metadata, contextId, inquirerId) {
   *   return metadata.map(guardType => {
   *     const wrapper = this.getInstanceByMetatype(guardType);
   *     return wrapper.getInstanceByContextId(contextId);
   *   });
   * }
   * ```
   */
  public abstract createConcreteContext<T extends any[], R extends any[]>(
    metadata: T,
    contextId?: ContextId,
    inquirerId?: string,
  ): R;

  /**
   * 获取全局元数据（可选方法，由子类实现）
   *
   * 返回在应用级别注册的全局元数据，例如全局守卫、全局拦截器等。
   *
   * @param contextId - 上下文ID
   * @param inquirerId - 查询者ID
   * @returns 全局元数据数组
   *
   * @example
   * ```typescript
   * // 在 GuardsContextCreator 中的实现
   * getGlobalMetadata() {
   *   return this.applicationConfig.getGlobalGuards();
   * }
   * ```
   */
  public getGlobalMetadata?<T extends any[]>(
    contextId?: ContextId,
    inquirerId?: string,
  ): T;

  /**
   * 创建完整的上下文
   *
   * 此方法负责合并全局、类级别和方法级别的元数据，
   * 并调用 createConcreteContext 创建最终的上下文对象数组。
   *
   * @param instance - 控制器实例
   * @param callback - 方法回调函数
   * @param metadataKey - 元数据键（如 'guards'、'interceptors'）
   * @param contextId - 上下文ID，默认为 STATIC_CONTEXT
   * @param inquirerId - 查询者ID
   * @returns 合并后的上下文对象数组
   *
   * @example
   * ```typescript
   * // 为某个控制器方法创建守卫上下文
   * const guards = guardsContextCreator.createContext(
   *   userController,
   *   userController.getUser,
   *   GUARDS_METADATA,
   * );
   * // guards 包含：全局守卫 + 类级别守卫 + 方法级别守卫
   * ```
   */
  public createContext<T extends unknown[] = any, R extends unknown[] = any>(
    instance: Controller,
    callback: (...args: any[]) => void,
    metadataKey: string,
    contextId = STATIC_CONTEXT,
    inquirerId?: string,
  ): R {
    // 获取全局元数据
    const globalMetadata =
      this.getGlobalMetadata &&
      this.getGlobalMetadata<T>(contextId, inquirerId);
    // 反射获取类级别元数据
    const classMetadata = this.reflectClassMetadata<T>(instance, metadataKey);
    // 反射获取方法级别元数据
    const methodMetadata = this.reflectMethodMetadata<T>(callback, metadataKey);

    // 按顺序合并：全局 -> 类级别 -> 方法级别
    return [
      ...this.createConcreteContext<T, R>(
        globalMetadata || ([] as unknown[] as T),
        contextId,
        inquirerId,
      ),
      ...this.createConcreteContext<T, R>(classMetadata, contextId, inquirerId),
      ...this.createConcreteContext<T, R>(
        methodMetadata,
        contextId,
        inquirerId,
      ),
    ] as R;
  }

  /**
   * 反射获取类级别的元数据
   *
   * 从控制器类的构造函数上获取指定键的元数据。
   *
   * @param instance - 控制器实例
   * @param metadataKey - 元数据键
   * @returns 类级别的元数据
   *
   * @example
   * ```typescript
   * // 假设有如下控制器
   * @UseGuards(AuthGuard)
   * class UserController {}
   *
   * // 反射获取守卫元数据
   * const guards = this.reflectClassMetadata(userController, GUARDS_METADATA);
   * // guards = [AuthGuard]
   * ```
   */
  public reflectClassMetadata<T>(instance: Controller, metadataKey: string): T {
    const prototype = Object.getPrototypeOf(instance);
    return Reflect.getMetadata(metadataKey, prototype.constructor);
  }

  /**
   * 反射获取方法级别的元数据
   *
   * 从方法回调函数上获取指定键的元数据。
   *
   * @param callback - 方法回调函数
   * @param metadataKey - 元数据键
   * @returns 方法级别的元数据
   *
   * @example
   * ```typescript
   * // 假设有如下方法
   * class UserController {
   *   @UseGuards(RoleGuard)
   *   getUser() {}
   * }
   *
   * // 反射获取方法级别守卫
   * const guards = this.reflectMethodMetadata(getUser, GUARDS_METADATA);
   * // guards = [RoleGuard]
   * ```
   */
  public reflectMethodMetadata<T>(
    callback: (...args: unknown[]) => unknown,
    metadataKey: string,
  ): T {
    return Reflect.getMetadata(metadataKey, callback);
  }

  /**
   * 获取上下文ID
   *
   * 根据实例包装器的配置决定使用当前上下文ID还是父级上下文ID。
   * 这对于请求作用域（Request Scope）的依赖注入非常重要。
   *
   * @param contextId - 当前上下文ID
   * @param instanceWrapper - 实例包装器
   * @returns 最终使用的上下文ID
   *
   * @example
   * ```typescript
   * // 在请求作用域场景中
   * const effectiveContextId = this.getContextId(
   *   requestContextId,
   *   guardWrapper,
   * );
   * // 如果守卫是持久的(durable)，可能返回父级上下文ID
   * ```
   */
  protected getContextId(
    contextId: ContextId,
    instanceWrapper: InstanceWrapper,
  ): ContextId {
    return contextId.getParent
      ? contextId.getParent({
          token: instanceWrapper.token,
          isTreeDurable: instanceWrapper.isDependencyTreeDurable(),
        })
      : contextId;
  }
}
