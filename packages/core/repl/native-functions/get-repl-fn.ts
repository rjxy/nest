/**
 * REPL get() 函数实现
 *
 * 提供从依赖注入容器中获取 provider 或 controller 实例的能力。
 * 这是 REPL 中最常用的函数之一，别名为 $()。
 */

import type { Type } from '@nestjs/common';
import { ReplFunction } from '../repl-function';
import type { ReplFnDefinition } from '../repl.interfaces';

/**
 * GetReplFn - REPL 获取实例函数
 *
 * 从 NestJS 依赖注入容器中获取指定 token 对应的实例。
 * 支持类、字符串和 Symbol 作为注入令牌。
 *
 * 注意事项：
 * - 只能获取单例（Singleton）作用域的 provider
 * - 对于瞬态（Transient）或请求（Request）作用域的 provider，请使用 resolve()
 * - 如果 token 未注册，会抛出异常
 *
 * 使用示例：
 * ```
 * > const userService = get(UserService)
 * > userService.findAll()
 * Promise { <pending> }
 *
 * > await get(UserService).findAll()
 * [{ id: 1, name: 'John' }]
 *
 * > const config = get('CONFIG')  // 字符串 token
 * > console.log(config)
 * { database: 'postgres', port: 5432 }
 *
 * > const catsService = $(CatsService)  // 使用别名
 * > await catsService.create({ name: 'Tom' })
 * { id: 1, name: 'Tom' }
 *
 * > get.help  // 查看帮助
 * Retrieves an instance of either injectable or controller...
 * Interface: get(token: InjectionToken) => any
 * ```
 *
 * 错误处理示例：
 * ```
 * > get(NonExistentService)
 * Error: Nest could not find NonExistentService element
 * ```
 */
export class GetReplFn extends ReplFunction {
  /**
   * 函数元数据定义
   *
   * 别名：$ - 提供更简短的调用方式
   */
  public fnDefinition: ReplFnDefinition = {
    name: 'get',
    signature: '(token: InjectionToken) => any',
    description:
      'Retrieves an instance of either injectable or controller, otherwise, throws exception.',
    aliases: ['$'],
  };

  /**
   * 执行 get() 函数
   *
   * 调用应用上下文的 get() 方法获取实例。
   *
   * @param token - 注入令牌，可以是：
   *   - 类引用（如 UserService）
   *   - 字符串（如 'CONFIG'）
   *   - Symbol（如 Symbol.for('CONFIG')）
   *   - 抽象类或接口的类引用
   * @returns 对应的实例
   * @throws 如果 token 未在容器中注册，抛出异常
   */
  action(token: string | symbol | Function | Type<any>): any {
    return this.ctx.app.get(token);
  }
}
