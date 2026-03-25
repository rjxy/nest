/**
 * REPL 函数抽象基类
 *
 * 定义了所有 REPL 内置函数的通用结构和行为。所有内置函数
 * （如 get、resolve、select、debug、methods、help）都继承此类。
 *
 * 核心概念：
 * - fnDefinition: 函数元数据（名称、描述、签名、别名）
 * - action: 函数被调用时执行的逻辑
 * - makeHelpMessage: 生成帮助信息
 */

import { Logger } from '@nestjs/common';
import { clc } from '@nestjs/common/utils/cli-colors.util';
import { ReplContext } from './repl-context';
import type { ReplFnDefinition } from './repl.interfaces';

/**
 * REPL 函数抽象基类
 *
 * @template ActionParams - action 方法的参数类型数组
 * @template ActionReturn - action 方法的返回类型
 *
 * 所有 REPL 内置函数都需要继承此类并实现：
 * 1. fnDefinition: 函数的元数据定义
 * 2. action: 函数的具体执行逻辑
 *
 * 自定义 REPL 函数示例：
 * ```typescript
 * import { ReplFunction } from '@nestjs/core/repl/repl-function';
 * import { ReplFnDefinition } from '@nestjs/core/repl/repl.interfaces';
 *
 * export class CountReplFn extends ReplFunction<[string], number> {
 *   public fnDefinition: ReplFnDefinition = {
 *     name: 'count',
 *     description: '统计指定模块中的 provider 数量',
 *     signature: '(moduleName: string) => number',
 *     aliases: ['cnt'],  // 可选：添加别名
 *   };
 *
 *   action(moduleName: string): number {
 *     const moduleEntry = this.ctx.debugRegistry[moduleName];
 *     if (!moduleEntry) {
 *       this.logger.error(`模块 "${moduleName}" 未找到`);
 *       return 0;
 *     }
 *     return Object.keys(moduleEntry.providers).length;
 *   }
 * }
 *
 * // 在 REPL 中使用:
 * // > count('UsersModule')
 * // 3
 * // > cnt('UsersModule')  // 使用别名
 * // 3
 * // > count.help  // 查看帮助
 * ```
 */
export abstract class ReplFunction<
  ActionParams extends Array<unknown> = Array<unknown>,
  ActionReturn = any,
> {
  /**
   * 函数元数据定义
   *
   * 子类必须实现此属性，定义函数的：
   * - name: 函数名称（必须是有效的 JavaScript 标识符）
   * - description: 函数描述
   * - signature: 函数签名（TypeScript 函数类型表达式语法）
   * - aliases: 函数别名（可选）
   */
  public abstract fnDefinition: ReplFnDefinition;

  /**
   * 日志器实例
   *
   * 用于在函数执行过程中输出日志信息
   */
  protected readonly logger: Logger;

  /**
   * 构造函数
   *
   * @param ctx - REPL 上下文实例，提供对应用和注册表的访问
   */
  constructor(protected readonly ctx: ReplContext) {
    this.logger = ctx.logger;
  }

  /**
   * 函数执行方法
   *
   * 当用户在 REPL 中调用此函数时执行的逻辑。
   * 子类必须实现此方法。
   *
   * @param args - 函数参数
   * @returns 函数返回值
   */
  abstract action(...args: ActionParams): ActionReturn;

  /**
   * 生成帮助信息
   *
   * 当用户调用 `<functionName>.help` 时显示的信息。
   * 包含函数描述和签名。
   *
   * @returns 格式化的帮助信息字符串
   *
   * 输出示例：
   * ```
   * 获取 provider 或 controller 的实例，如果不存在则抛出异常。
   * Interface: get(token: InjectionToken) => any
   * ```
   */
  public makeHelpMessage(): string {
    const { description, name, signature } = this.fnDefinition;

    // 构建完整的函数签名（函数名 + 签名）
    const fnSignatureWithName = `${name}${signature}`;

    // 返回格式化的帮助信息
    // 黄色显示描述，洋红色显示 "Interface:"，加粗显示签名
    return `${clc.yellow(description)}\n${clc.magentaBright(
      'Interface:',
    )} ${clc.bold(fnSignatureWithName)}\n`;
  }
}
