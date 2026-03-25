import { SCOPE_OPTIONS_METADATA } from '@nestjs/common/constants';
import { Type } from '@nestjs/common/interfaces/type.interface';

/**
 * 检查提供者是否为持久的（Durable）
 *
 * 从类的元数据中读取 @Injectable() 装饰器设置的 durable 选项。
 * 持久提供者与请求作用域提供者配合使用，可以在多个请求之间共享实例。
 *
 * 持久性概念：
 * - 持久提供者的实例不会随着请求结束而销毁
 * - 可以用于实现跨请求的状态共享（如租户级别的缓存）
 * - 通常与 ContextIdStrategy 配合使用
 *
 * @param provider - 提供者类
 * @returns 如果是持久提供者返回 true，否则返回 false 或 undefined
 *
 * @example
 * ```typescript
 * // 定义持久提供者
 * @Injectable({ scope: Scope.REQUEST, durable: true })
 * class TenantService {
 *   private cache = new Map();
 *
 *   // 该实例会在同一租户的多个请求间共享
 *   getData(key: string) {
 *     return this.cache.get(key);
 *   }
 *
 *   setData(key: string, value: any) {
 *     this.cache.set(key, value);
 *   }
 * }
 *
 * // 检查是否为持久提供者
 * const durable = isDurable(TenantService);
 * // durable = true
 * ```
 *
 * @example
 * ```typescript
 * // 多租户场景下的使用
 * class TenantContextIdStrategy implements ContextIdStrategy {
 *   private tenants = new Map<string, ContextId>();
 *
 *   attach(contextId: ContextId, request: Request) {
 *     const tenantId = request.headers['x-tenant-id'];
 *
 *     let tenantContextId = this.tenants.get(tenantId);
 *     if (!tenantContextId) {
 *       tenantContextId = ContextIdFactory.create();
 *       this.tenants.set(tenantId, tenantContextId);
 *     }
 *
 *     return (info: HostComponentInfo) => {
 *       const provider = info.token as Type;
 *       // 持久提供者使用租户级别的上下文ID
 *       if (isDurable(provider)) {
 *         return tenantContextId;
 *       }
 *       // 非持久提供者使用请求级别的上下文ID
 *       return contextId;
 *     };
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 在框架内部用于判断实例生命周期
 * function shouldKeepInstance(provider: Type) {
 *   const scope = getClassScope(provider);
 *   const durable = isDurable(provider);
 *
 *   if (scope === Scope.REQUEST && durable) {
 *     // 请求作用域但持久的提供者
 *     // 不在请求结束时销毁，而是保持到下次使用
 *     return true;
 *   }
 *   return false;
 * }
 * ```
 */
export function isDurable(provider: Type<unknown>): boolean | undefined {
  const metadata = Reflect.getMetadata(SCOPE_OPTIONS_METADATA, provider);
  return metadata && metadata.durable;
}
