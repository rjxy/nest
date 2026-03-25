/**
 * INQUIRER 常量模块
 *
 * INQUIRER 是一个特殊的注入令牌，用于在瞬态提供者中获取请求该提供者的父实例。
 *
 * 使用场景：
 * - 瞬态服务需要知道是谁请求了它
 * - 实现动态日志记录（包含调用者信息）
 * - 实现上下文相关的功能
 *
 * @example
 * ```typescript
 * import { Inject, Injectable, Scope } from '@nestjs/common';
 * import { INQUIRER } from '@nestjs/core';
 *
 * @Injectable({ scope: Scope.TRANSIENT })
 * class TransientLogger {
 *   private readonly parentClassName: string;
 *
 *   constructor(@Inject(INQUIRER) private readonly parent: any) {
 *     // 获取请求此服务的父类名称
 *     this.parentClassName = parent?.constructor?.name || 'Unknown';
 *   }
 *
 *   log(message: string) {
 *     console.log(`[${this.parentClassName}] ${message}`);
 *   }
 * }
 *
 * @Injectable()
 * class UserService {
 *   constructor(private readonly logger: TransientLogger) {
 *     // logger.parentClassName 将是 'UserService'
 *     this.logger.log('UserService initialized');
 *     // 输出: [UserService] UserService initialized
 *   }
 * }
 * ```
 *
 * @module
 */

/**
 * INQUIRER 注入令牌
 *
 * 用于在瞬态（TRANSIENT）作用域的提供者中注入请求者实例。
 *
 * @example
 * ```typescript
 * // 在瞬态服务中使用
 * @Injectable({ scope: Scope.TRANSIENT })
 * class ContextAwareService {
 *   constructor(@Inject(INQUIRER) private parent: object) {
 *     console.log('Created for:', parent.constructor.name);
 *   }
 * }
 *
 * // 在请求作用域服务中使用
 * @Injectable({ scope: Scope.REQUEST })
 * class RequestLogger {
 *   constructor(@Inject(INQUIRER) private inquirer: object) {
 *     // 可以访问请求此服务的组件
 *   }
 * }
 * ```
 */
export const INQUIRER = 'INQUIRER';
