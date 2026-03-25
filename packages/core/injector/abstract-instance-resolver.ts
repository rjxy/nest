/**
 * 抽象实例解析器模块
 *
 * 该模块提供了实例解析的抽象基类，定义了从依赖注入容器中获取和解析实例的核心方法。
 * ModuleRef 类继承此抽象类，实现具体的实例获取逻辑。
 *
 * 核心功能：
 * - find: 同步查找单例实例
 * - resolvePerContext: 异步解析请求作用域或瞬态作用域的实例
 *
 * 作用域说明：
 * - DEFAULT (单例): 实例在整个应用生命周期内只创建一次
 * - REQUEST (请求): 每个请求创建新实例
 * - TRANSIENT (瞬态): 每次注入都创建新实例
 *
 * @example
 * ```typescript
 * // ModuleRef 继承 AbstractInstanceResolver
 * class ModuleRef extends AbstractInstanceResolver {
 *   // 实现获取单例实例
 *   get<T>(typeOrToken: Type<T>): T {
 *     return this.find<T, T>(typeOrToken, {});
 *   }
 *
 *   // 实现解析请求作用域实例
 *   async resolve<T>(typeOrToken: Type<T>, contextId: ContextId): Promise<T> {
 *     return this.resolvePerContext<T, T>(typeOrToken, this.moduleRef, contextId, {});
 *   }
 * }
 * ```
 *
 * @module
 */

import { Abstract, Scope, Type } from '@nestjs/common';
import { GetOrResolveOptions } from '@nestjs/common/interfaces';
import {
  InvalidClassScopeException,
  UnknownElementException,
} from '../errors/exceptions';
import { Injector } from './injector';
import { InstanceLink, InstanceLinksHost } from './instance-links-host';
import { ContextId } from './instance-wrapper';
import { Module } from './module';

/**
 * 抽象实例解析器
 *
 * 提供从依赖注入容器中解析实例的基础方法。
 * 子类需要实现 instanceLinksHost、injector 和 get 方法。
 *
 * 设计模式：模板方法模式
 * - 抽象方法由子类实现
 * - find 和 resolvePerContext 方法定义了解析实例的算法骨架
 *
 * @abstract
 */
export abstract class AbstractInstanceResolver {
  /**
   * 实例链接宿主
   * 用于快速查找实例包装器
   * @protected
   * @abstract
   */
  protected abstract instanceLinksHost: InstanceLinksHost;

  /**
   * 注入器实例
   * 用于按上下文加载实例
   * @protected
   * @abstract
   */
  protected abstract injector: Injector;

  /**
   * 获取实例的抽象方法
   *
   * @template TInput - 输入类型（通常是类类型）
   * @template TResult - 返回类型
   * @param typeOrToken - 类型或注入令牌
   * @param options - 获取选项
   * @returns 实例或实例数组
   * @protected
   * @abstract
   */
  protected abstract get<TInput = any, TResult = TInput>(
    typeOrToken: Type<TInput> | Function | string | symbol,
    options?: GetOrResolveOptions,
  ): TResult | Array<TResult>;

  /**
   * 同步查找实例
   *
   * 用于获取单例作用域的实例。如果实例是请求作用域或瞬态作用域，会抛出异常。
   *
   * 查找逻辑：
   * 1. 通过 instanceLinksHost 获取实例链接
   * 2. 检查实例的作用域是否允许同步获取
   * 3. 返回实例包装器中的实例
   *
   * @template TInput - 输入类型
   * @template TResult - 返回类型
   * @param typeOrToken - 类型或注入令牌
   * @param options - 查找选项
   * @returns 实例或实例数组
   * @throws {InvalidClassScopeException} 当尝试同步获取非单例实例时抛出
   *
   * @example
   * ```typescript
   * // 获取单例服务
   * const userService = this.find<UserService>(UserService, { moduleId: 'user-module' });
   *
   * // 获取所有模块中的实例
   * const allServices = this.find<UserService>(UserService, { each: true });
   * ```
   * @protected
   */
  protected find<TInput = any, TResult = TInput>(
    typeOrToken: Type<TInput> | Abstract<TInput> | string | symbol,
    options: { moduleId?: string; each?: boolean },
  ): TResult | Array<TResult> {
    // 从实例链接宿主获取实例链接
    const instanceLinkOrArray = this.instanceLinksHost.get<TResult>(
      typeOrToken,
      options,
    );

    /**
     * 从实例链接中提取实例
     *
     * @param wrapperRef - 实例包装器引用
     * @returns 实例
     * @throws {InvalidClassScopeException} 当实例不是单例时抛出
     */
    const pluckInstance = ({ wrapperRef }: InstanceLink) => {
      // 检查作用域：REQUEST 和 TRANSIENT 作用域的实例不能同步获取
      // 同时检查依赖树是否静态（如果依赖中有非单例，也不能同步获取）
      if (
        wrapperRef.scope === Scope.REQUEST ||
        wrapperRef.scope === Scope.TRANSIENT ||
        !wrapperRef.isDependencyTreeStatic()
      ) {
        throw new InvalidClassScopeException(typeOrToken);
      }
      return wrapperRef.instance;
    };

    // 如果是数组（each: true），对每个链接提取实例
    if (Array.isArray(instanceLinkOrArray)) {
      return instanceLinkOrArray.map(pluckInstance);
    }
    return pluckInstance(instanceLinkOrArray);
  }

  /**
   * 按上下文解析实例（异步）
   *
   * 用于解析请求作用域或瞬态作用域的实例。每次调用都可能创建新实例。
   *
   * 解析逻辑：
   * 1. 获取实例链接
   * 2. 如果实例是静态的且非瞬态，直接返回
   * 3. 否则通过注入器按上下文加载实例
   *
   * @template TInput - 输入类型
   * @template TResult - 返回类型
   * @param typeOrToken - 类型或注入令牌
   * @param contextModule - 上下文模块（用于确定解析范围）
   * @param contextId - 上下文 ID（标识特定的请求或作用域）
   * @param options - 解析选项
   * @returns Promise 解析的实例或实例数组
   * @throws {UnknownElementException} 当实例无法解析时抛出
   *
   * @example
   * ```typescript
   * // 创建上下文 ID
   * const contextId = ContextIdFactory.create();
   *
   * // 解析请求作用域的服务
   * const requestService = await this.resolvePerContext<RequestService>(
   *   RequestService,
   *   this.moduleRef,
   *   contextId,
   *   { strict: false }
   * );
   *
   * // 严格模式：只在当前模块中查找
   * const strictService = await this.resolvePerContext<MyService>(
   *   MyService,
   *   this.moduleRef,
   *   contextId,
   *   { strict: true }
   * );
   * ```
   * @protected
   */
  protected async resolvePerContext<TInput = any, TResult = TInput>(
    typeOrToken: Type<TInput> | Abstract<TInput> | string | symbol,
    contextModule: Module,
    contextId: ContextId,
    options?: GetOrResolveOptions,
  ): Promise<TResult | Array<TResult>> {
    // 根据 strict 选项决定是否限定在特定模块内查找
    const instanceLinkOrArray = options?.strict
      ? this.instanceLinksHost.get(typeOrToken, {
          moduleId: contextModule.id,
          each: options.each,
        })
      : this.instanceLinksHost.get(typeOrToken, {
          each: options?.each,
        });

    /**
     * 按上下文提取实例
     *
     * @param instanceLink - 实例链接
     * @returns Promise<实例>
     */
    const pluckInstance = async (instanceLink: InstanceLink) => {
      const { wrapperRef, collection } = instanceLink;

      // 优化：如果依赖树是静态的且不是瞬态，直接返回已存在的实例
      if (wrapperRef.isDependencyTreeStatic() && !wrapperRef.isTransient) {
        return wrapperRef.instance;
      }

      // 获取构造函数宿主（用于实例化）
      const ctorHost = wrapperRef.instance || { constructor: typeOrToken };

      // 通过注入器按上下文加载实例
      const instance = await this.injector.loadPerContext(
        ctorHost,
        wrapperRef.host!,
        collection,
        contextId,
        wrapperRef,
      );

      // 如果实例无法解析，抛出异常
      if (!instance) {
        throw new UnknownElementException();
      }
      return instance;
    };

    // 处理数组情况（each: true）
    if (Array.isArray(instanceLinkOrArray)) {
      return Promise.all(
        instanceLinkOrArray.map(instanceLink => pluckInstance(instanceLink)),
      );
    }
    return pluckInstance(instanceLinkOrArray);
  }
}
