/**
 * 瞬态实例辅助模块
 *
 * 该模块提供了用于筛选瞬态和非瞬态实例的工具函数。
 * 主要用于生命周期钩子的调用，确保正确处理不同作用域的实例。
 *
 * 瞬态实例特点：
 * - 每次注入都会创建新实例
 * - 同一个上下文中可能有多个实例
 * - 需要特殊处理来获取所有实例
 *
 * @example
 * ```typescript
 * import {
 *   getTransientInstances,
 *   getNonTransientInstances
 * } from './transient-instances';
 *
 * // 获取模块中的所有提供者
 * const providers = [...moduleRef.providers.entries()];
 *
 * // 获取瞬态实例
 * const transient = getTransientInstances(providers);
 * transient.forEach(instance => {
 *   // 调用生命周期钩子
 *   instance.onModuleDestroy?.();
 * });
 *
 * // 获取非瞬态实例
 * const nonTransient = getNonTransientInstances(providers);
 * nonTransient.forEach(instance => {
 *   instance.onModuleDestroy?.();
 * });
 * ```
 *
 * @module
 */

import { InjectionToken } from '@nestjs/common';
import { iterate } from 'iterare';
import { InstanceWrapper } from '../instance-wrapper';

/**
 * 获取瞬态实例
 *
 * 返回所有静态依赖树中的瞬态实例。
 * 瞬态实例是 Scope.TRANSIENT 作用域的实例，每次注入都会创建新实例。
 *
 * @param instances - 实例包装器条目数组
 * @returns 瞬态实例数组
 *
 * @example
 * ```typescript
 * // 获取模块中的瞬态实例
 * const providers = [...moduleRef.providers.entries()];
 * const transientInstances = getTransientInstances(providers);
 *
 * // 调用生命周期钩子
 * for (const instance of transientInstances) {
 *   if (instance && typeof instance.onModuleDestroy === 'function') {
 *     await instance.onModuleDestroy();
 *   }
 * }
 *
 * // 瞬态实例示例
 * @Injectable({ scope: Scope.TRANSIENT })
 * class TransientService {
 *   private readonly id = Math.random();
 *
 *   onModuleDestroy() {
 *     console.log(`Destroying transient instance ${this.id}`);
 *   }
 * }
 * ```
 */
export function getTransientInstances(
  instances: [InjectionToken, InstanceWrapper][],
): InstanceWrapper[] {
  return iterate(instances)
    // 只处理静态依赖树的实例
    .filter(([_, wrapper]) => wrapper.isDependencyTreeStatic())
    // 获取所有静态瞬态实例
    .map(([_, wrapper]) => wrapper.getStaticTransientInstances())
    // 展平数组
    .flatten()
    // 过滤空值
    .filter(item => !!item)
    // 提取实例
    .map(({ instance }: any) => instance)
    .toArray() as InstanceWrapper[];
}

/**
 * 获取非瞬态实例
 *
 * 返回所有静态依赖树中的非瞬态实例。
 * 非瞬态实例包括单例（Scope.DEFAULT）和请求作用域（Scope.REQUEST）的实例。
 *
 * @param instances - 实例包装器条目数组
 * @returns 非瞬态实例数组
 *
 * @example
 * ```typescript
 * // 获取模块中的非瞬态实例
 * const providers = [...moduleRef.providers.entries()];
 * const nonTransientInstances = getNonTransientInstances(providers);
 *
 * // 调用生命周期钩子
 * for (const instance of nonTransientInstances) {
 *   if (instance && typeof instance.onModuleInit === 'function') {
 *     await instance.onModuleInit();
 *   }
 * }
 *
 * // 非瞬态（单例）实例示例
 * @Injectable()
 * class SingletonService {
 *   onModuleInit() {
 *     console.log('Singleton service initialized');
 *   }
 *
 *   onModuleDestroy() {
 *     console.log('Singleton service destroyed');
 *   }
 * }
 * ```
 */
export function getNonTransientInstances(
  instances: [InjectionToken, InstanceWrapper][],
): InstanceWrapper[] {
  return iterate(instances)
    // 只处理静态依赖树且非瞬态的实例
    .filter(
      ([key, wrapper]) =>
        wrapper.isDependencyTreeStatic() && !wrapper.isTransient,
    )
    // 提取实例
    .map(([key, { instance }]) => instance)
    .toArray() as InstanceWrapper[];
}
