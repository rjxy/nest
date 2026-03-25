/**
 * 依赖注入常量模块
 *
 * 该模块定义了 NestJS 依赖注入系统中使用的核心常量。
 *
 * 核心概念：
 * - ContextId: 上下文标识符，用于区分不同的请求或作用域
 * - STATIC_CONTEXT: 静态上下文，用于单例实例
 *
 * @example
 * ```typescript
 * import { STATIC_CONTEXT, CONTROLLER_ID_KEY } from './constants';
 *
 * // 使用静态上下文获取单例实例
 * const instance = wrapper.getInstanceByContextId(STATIC_CONTEXT);
 *
 * // 设置控制器 ID
 * Reflect.defineMetadata(CONTROLLER_ID_KEY, 'unique-id', controllerClass);
 * ```
 *
 * @module
 */

import { ContextId } from './instance-wrapper';

/**
 * 控制器 ID 元数据键
 *
 * 用于在控制器类上存储唯一标识符的元数据键。
 * 这个 ID 可以用于日志、追踪或区分不同的控制器实例。
 *
 * @example
 * ```typescript
 * // 设置控制器 ID
 * Reflect.defineMetadata(CONTROLLER_ID_KEY, 'UserController_001', UserController);
 *
 * // 获取控制器 ID
 * const controllerId = Reflect.getMetadata(CONTROLLER_ID_KEY, UserController);
 * console.log(controllerId); // 'UserController_001'
 * ```
 */
export const CONTROLLER_ID_KEY = 'CONTROLLER_ID';

/**
 * 静态上下文 ID 值
 *
 * 用于标识静态（单例）上下文的固定 ID 值。
 * 所有单例实例共享同一个静态上下文。
 *
 * @internal
 */
const STATIC_CONTEXT_ID = 1;

/**
 * 静态上下文对象
 *
 * 表示单例作用域的上下文。所有单例实例都使用这个上下文。
 * 该对象被冻结以防止意外修改。
 *
 * 与请求上下文的区别：
 * - STATIC_CONTEXT: 单例实例使用，整个应用生命周期只有一个
 * - 请求上下文: 每个请求都有唯一的 ContextId，用于隔离请求作用域的实例
 *
 * @example
 * ```typescript
 * import { STATIC_CONTEXT } from './constants';
 * import { ContextIdFactory } from './context-id-factory';
 *
 * // 获取单例实例（使用静态上下文）
 * const singletonInstance = wrapper.getInstanceByContextId(STATIC_CONTEXT);
 *
 * // 获取请求作用域实例（使用动态创建的上下文）
 * const contextId = ContextIdFactory.create();
 * const requestScopedInstance = wrapper.getInstanceByContextId(contextId);
 *
 * // 判断是否为静态上下文
 * function isStaticContext(contextId: ContextId): boolean {
 *   return contextId === STATIC_CONTEXT || contextId.id === 1;
 * }
 * ```
 */
export const STATIC_CONTEXT: ContextId = Object.freeze({
  id: STATIC_CONTEXT_ID,
});
