/**
 * REPL help() 函数实现
 *
 * 提供帮助命令，显示所有可用的 REPL 函数及其简要描述。
 * 是 REPL 环境中最基础的辅助函数。
 */

import { iterate } from 'iterare';
import { clc } from '@nestjs/common/utils/cli-colors.util';
import { ReplFunction } from '../repl-function';
import type { ReplFnDefinition } from '../repl.interfaces';

/**
 * HelpReplFn - REPL 帮助函数
 *
 * 显示所有可用的 REPL 内置函数列表，包括函数名称和简要描述。
 * 用户可以通过 help() 快速了解 REPL 中有哪些可用功能。
 *
 * 使用示例：
 * ```
 * > help()
 * You can call .help on any function listed below (e.g.: help.help):
 *
 * $ - Retrieves an instance of either injectable or controller...
 * debug - Print all registered modules as a list together with their controllers and providers...
 * get - Retrieves an instance of either injectable or controller...
 * help - Display all available REPL native functions.
 * methods - Display all public methods available on a given provider or controller.
 * resolve - Resolves transient or request-scoped instance...
 * select - Allows navigating through the modules tree...
 *
 * > get.help
 * Retrieves an instance of either injectable or controller, otherwise, throws exception.
 * Interface: get(token: InjectionToken) => any
 * ```
 */
export class HelpReplFn extends ReplFunction {
  /**
   * 函数元数据定义
   */
  public fnDefinition: ReplFnDefinition = {
    name: 'help',
    signature: '() => void',
    description: 'Display all available REPL native functions.',
  };

  /**
   * 构建单个函数的帮助信息行
   *
   * @param param - 函数定义对象
   * @param param.name - 函数名称
   * @param param.description - 函数描述
   * @returns 格式化的帮助信息字符串
   *
   * 输出格式：
   * ```
   * get - Retrieves an instance of either injectable...
   * ```
   */
  static buildHelpMessage = ({ name, description }: ReplFnDefinition) =>
    clc.cyanBright(name) +
    (description ? ` ${clc.bold('-')} ${description}` : '');

  /**
   * 执行 help() 函数
   *
   * 遍历所有已注册的 REPL 函数，按字母顺序排序后输出。
   * 同时提示用户可以使用 .help 属性查看各函数的详细帮助。
   */
  action(): void {
    // 获取所有原生函数，提取定义信息并按名称排序
    const sortedNativeFunctions = iterate(this.ctx.nativeFunctions)
      .map(([, nativeFunction]) => nativeFunction.fnDefinition)
      .toArray()
      .sort((a, b) => (a.name < b.name ? -1 : 1));

    // 输出帮助信息
    this.ctx.writeToStdout(
      `You can call ${clc.bold(
        '.help',
      )} on any function listed below (e.g.: ${clc.bold('help.help')}):\n\n` +
        sortedNativeFunctions.map(HelpReplFn.buildHelpMessage).join('\n') +
        // 末尾换行符确保最后一项正确显示
        '\n',
    );
  }
}
