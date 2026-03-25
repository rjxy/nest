import { Scope } from '@nestjs/common';
import { SCOPE_OPTIONS_METADATA } from '@nestjs/common/constants';
import { Type } from '@nestjs/common/interfaces/type.interface';

/**
 * 获取提供者类的作用域
 *
 * 从类的元数据中读取 @Injectable() 装饰器设置的作用域选项。
 * 作用域决定了提供者实例的生命周期和创建时机。
 *
 * NestJS 支持三种作用域：
 * - Scope.DEFAULT（默认）: 单例模式，整个应用共享一个实例
 * - Scope.REQUEST: 每个请求创建新实例，请求结束后销毁
 * - Scope.TRANSIENT: 每次注入都创建新实例
 *
 * @param provider - 提供者类
 * @returns 作用域值，如果未设置则返回 undefined
 *
 * @example
 * ```typescript
 * // 定义不同作用域的服务
 * @Injectable() // 默认单例
 * class SingletonService {}
 *
 * @Injectable({ scope: Scope.REQUEST })
 * class RequestScopedService {}
 *
 * @Injectable({ scope: Scope.TRANSIENT })
 * class TransientService {}
 *
 * // 获取作用域
 * const scope1 = getClassScope(SingletonService);
 * // scope1 = undefined（默认为单例）
 *
 * const scope2 = getClassScope(RequestScopedService);
 * // scope2 = Scope.REQUEST
 *
 * const scope3 = getClassScope(TransientService);
 * // scope3 = Scope.TRANSIENT
 * ```
 *
 * @example
 * ```typescript
 * // 在框架内部用于判断如何实例化提供者
 * function resolveProvider(provider: Type<any>) {
 *   const scope = getClassScope(provider);
 *
 *   switch (scope) {
 *     case Scope.REQUEST:
 *       // 为每个请求创建新实例
 *       return createRequestScopedInstance(provider);
 *     case Scope.TRANSIENT:
 *       // 每次注入都创建新实例
 *       return createTransientInstance(provider);
 *     default:
 *       // 返回或创建单例
 *       return getOrCreateSingleton(provider);
 *   }
 * }
 * ```
 *
 * 使用场景：
 * - 需要在请求间共享数据的服务使用 Scope.REQUEST
 * - 需要每次都是新实例的服务使用 Scope.TRANSIENT
 * - 无状态或共享状态的服务使用默认单例模式
 */
export function getClassScope(provider: Type<unknown>): Scope {
  const metadata = Reflect.getMetadata(SCOPE_OPTIONS_METADATA, provider);
  return metadata && metadata.scope;
}
