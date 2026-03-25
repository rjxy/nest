/**
 * REPL resolve() 函数实现
 *
 * 提供解析瞬态（Transient）或请求（Request）作用域 provider 实例的能力。
 * 与 get() 不同，resolve() 每次调用都会创建新的实例（对于瞬态作用域）
 * 或在指定上下文中获取实例（对于请求作用域）。
 */

import type { Type } from '@nestjs/common';
import { ReplFunction } from '../repl-function';
import type { ReplFnDefinition } from '../repl.interfaces';

/**
 * ResolveReplFn - REPL 解析实例函数
 *
 * 解析瞬态或请求作用域的 provider 实例。与 get() 的区别：
 *
 * 作用域对比：
 * - Singleton（单例）：使用 get()，整个应用共享一个实例
 * - Transient（瞬态）：使用 resolve()，每次调用创建新实例
 * - Request（请求）：使用 resolve() + contextId，同一上下文共享实例
 *
 * 使用场景：
 * 1. 测试瞬态 provider 的行为
 * 2. 模拟请求作用域的上下文
 * 3. 验证每次解析是否创建新实例
 *
 * 使用示例：
 * ```
 * // 瞬态作用域 provider
 * @Injectable({ scope: Scope.TRANSIENT })
 * class TransientService {
 *   constructor() {
 *     this.id = Math.random();
 *   }
 * }
 *
 * // 在 REPL 中测试
 * > const s1 = await resolve(TransientService)
 * > const s2 = await resolve(TransientService)
 * > s1.id === s2.id
 * false  // 每次都是新实例
 *
 * // 请求作用域 provider
 * > const contextId = ContextIdFactory.create()
 * > const r1 = await resolve(RequestScopedService, contextId)
 * > const r2 = await resolve(RequestScopedService, contextId)
 * > r1 === r2
 * true  // 同一上下文中共享实例
 *
 * > resolve.help
 * Resolves transient or request-scoped instance...
 * Interface: resolve(token: InjectionToken, contextId: any) => Promise<any>
 * ```
 *
 * 配合 ContextIdFactory 使用：
 * ```
 * > const { ContextIdFactory } = require('@nestjs/core')
 * > const contextId = ContextIdFactory.create()
 * > await resolve(MyRequestScopedService, contextId)
 * ```
 */
export class ResolveReplFn extends ReplFunction {
  /**
   * 函数元数据定义
   */
  public fnDefinition: ReplFnDefinition = {
    name: 'resolve',
    description:
      'Resolves transient or request-scoped instance of either injectable or controller, otherwise, throws exception.',
    signature: '(token: InjectionToken, contextId: any) => Promise<any>',
  };

  /**
   * 执行 resolve() 函数
   *
   * 调用应用上下文的 resolve() 方法解析实例。
   * 对于瞬态 provider，每次调用都创建新实例。
   * 对于请求作用域 provider，同一 contextId 返回同一实例。
   *
   * @param token - 注入令牌
   * @param contextId - 上下文 ID，用于请求作用域的实例解析
   *   可以通过 ContextIdFactory.create() 创建
   * @returns Promise，解析为对应的实例
   */
  action(
    token: string | symbol | Function | Type<any>,
    contextId: any,
  ): Promise<any> {
    return this.ctx.app.resolve(token, contextId);
  }
}
