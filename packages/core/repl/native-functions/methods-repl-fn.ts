/**
 * REPL methods() 函数实现
 *
 * 提供类方法内省能力，显示指定 provider 或 controller 的所有公共方法。
 * 这对于探索未知服务的 API 非常有用。
 */

import type { Type } from '@nestjs/common';
import { clc } from '@nestjs/common/utils/cli-colors.util';
import { MetadataScanner } from '../../metadata-scanner';
import { ReplFunction } from '../repl-function';
import type { ReplFnDefinition } from '../repl.interfaces';

/**
 * MethodsReplFn - REPL 方法列表函数
 *
 * 显示指定类或实例的所有公共方法名称。
 * 帮助开发者快速了解一个服务提供了哪些功能。
 *
 * 主要用途：
 * 1. 探索不熟悉的服务 API
 * 2. 查看继承自父类的方法
 * 3. 快速了解 controller 有哪些路由处理方法
 * 4. 调试和学习代码库
 *
 * 使用示例：
 * ```
 * > methods(UserService)
 *
 * Methods:
 *  ◻ findAll
 *  ◻ findOne
 *  ◻ create
 *  ◻ update
 *  ◻ remove
 *
 * > methods(CatsController)
 *
 * Methods:
 *  ◻ create
 *  ◻ findAll
 *  ◻ findOne
 *  ◻ update
 *  ◻ remove
 *
 * // 使用字符串指定
 * > methods('UsersService')
 *
 * Methods:
 *  ◻ findAll
 *  ◻ findOne
 *
 * // 配合 get() 使用探索服务
 * > const users = get(UsersService)
 * > methods(UsersService)  // 查看有哪些方法
 *
 * Methods:
 *  ◻ findAll
 *  ◻ findOne
 *  ◻ create
 *
 * > await users.findAll()  // 调用感兴趣的方法
 * [{ id: 1, name: 'John' }]
 *
 * > methods.help
 * Display all public methods available on a given provider or controller.
 * Interface: methods(token: ClassRef | string) => void
 * ```
 *
 * 注意事项：
 * - 只显示原型链上的方法，不包括实例属性
 * - 排除了 constructor 方法
 * - 包括从父类继承的方法
 */
export class MethodsReplFn extends ReplFunction {
  /**
   * 函数元数据定义
   */
  public fnDefinition: ReplFnDefinition = {
    name: 'methods',
    description:
      'Display all public methods available on a given provider or controller.',
    signature: '(token: ClassRef | string) => void',
  };

  /**
   * 元数据扫描器实例
   *
   * 用于扫描类原型上的所有方法名称
   */
  private readonly metadataScanner = new MetadataScanner();

  /**
   * 执行 methods() 函数
   *
   * 获取指定类的所有公共方法名称并输出。
   *
   * @param token - 要检查的类
   *   - 类引用：直接使用其 prototype
   *   - 字符串：先从容器获取实例，再获取其原型
   */
  action(token: Type<unknown> | string): void {
    // 获取类的原型对象
    // 如果是字符串，需要先从容器获取实例，再取其原型
    const proto =
      typeof token !== 'function'
        ? Object.getPrototypeOf(this.ctx.app.get(token))
        : token?.prototype;

    // 使用元数据扫描器获取所有方法名
    const methods = this.metadataScanner.getAllMethodNames(proto);

    // 输出方法列表
    this.ctx.writeToStdout('\n');
    this.ctx.writeToStdout(`${clc.green('Methods')}:\n`);
    methods.forEach(methodName =>
      this.ctx.writeToStdout(` ${clc.yellow('◻')} ${methodName}\n`),
    );
    this.ctx.writeToStdout('\n');
  }
}
