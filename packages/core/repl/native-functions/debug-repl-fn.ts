/**
 * REPL debug() 函数实现
 *
 * 提供应用结构调试能力，以树形结构展示所有已注册的模块、
 * 控制器和提供者。这是了解 NestJS 应用内部组织的重要工具。
 */

import type { Type, InjectionToken } from '@nestjs/common';
import { clc } from '@nestjs/common/utils/cli-colors.util';
import { ReplFunction } from '../repl-function';
import type { ModuleDebugEntry } from '../repl-context';
import type { ReplFnDefinition } from '../repl.interfaces';

/**
 * DebugReplFn - REPL 调试函数
 *
 * 打印应用中所有已注册的模块及其包含的控制器和提供者。
 * 可以查看全部模块，也可以只查看指定模块。
 *
 * 主要用途：
 * 1. 快速了解应用的模块组织结构
 * 2. 查看每个模块包含哪些 controller 和 provider
 * 3. 验证依赖注入配置是否正确
 * 4. 调试模块导入/导出问题
 *
 * 使用示例：
 * ```
 * > debug()
 *
 * AppModule:
 *  - controllers:
 *   ◻ AppController
 *  - providers:
 *   ◻ AppService
 *
 * UsersModule:
 *  - controllers:
 *   ◻ UsersController
 *  - providers:
 *   ◻ UsersService
 *   ◻ UsersRepository
 *
 * CatsModule:
 *  - controllers:
 *   ◻ CatsController
 *  - providers:
 *   ◻ CatsService
 *
 * // 只查看特定模块
 * > debug(UsersModule)
 *
 * UsersModule:
 *  - controllers:
 *   ◻ UsersController
 *  - providers:
 *   ◻ UsersService
 *   ◻ UsersRepository
 *
 * // 使用字符串指定模块名
 * > debug('CatsModule')
 *
 * CatsModule:
 *  - controllers:
 *   ◻ CatsController
 *  - providers:
 *   ◻ CatsService
 *
 * // 模块不存在时的错误提示
 * > debug('NonExistentModule')
 * [Error] "NonExistentModule" has not been found in the modules registry
 *
 * > debug.help
 * Print all registered modules as a list together with their controllers and providers...
 * Interface: debug(moduleCls?: ClassRef | string) => void
 * ```
 */
export class DebugReplFn extends ReplFunction {
  /**
   * 函数元数据定义
   */
  public fnDefinition: ReplFnDefinition = {
    name: 'debug',
    description:
      'Print all registered modules as a list together with their controllers and providers.\nIf the argument is passed in, for example, "debug(MyModule)" then it will only print components of this specific module.',
    signature: '(moduleCls?: ClassRef | string) => void',
  };

  /**
   * 执行 debug() 函数
   *
   * 根据是否提供模块参数，显示全部或指定模块的结构信息。
   *
   * @param moduleCls - 可选，要调试的模块
   *   - 不提供：显示所有模块
   *   - 类引用：显示该模块
   *   - 字符串：按模块名查找并显示
   */
  action(moduleCls?: Type<unknown> | string): void {
    this.ctx.writeToStdout('\n');

    if (moduleCls) {
      // 指定了模块，只显示该模块的信息
      const token =
        typeof moduleCls === 'function' ? moduleCls.name : moduleCls;
      const moduleEntry = this.ctx.debugRegistry[token];

      if (!moduleEntry) {
        // 模块未找到，输出错误信息
        return this.logger.error(
          `"${token}" has not been found in the modules registry`,
        );
      }
      this.printCtrlsAndProviders(token, moduleEntry);
    } else {
      // 未指定模块，显示所有模块
      Object.keys(this.ctx.debugRegistry).forEach(moduleKey => {
        this.printCtrlsAndProviders(
          moduleKey,
          this.ctx.debugRegistry[moduleKey],
        );
      });
    }

    this.ctx.writeToStdout('\n');
  }

  /**
   * 打印单个模块的控制器和提供者
   *
   * @param moduleName - 模块名称
   * @param moduleDebugEntry - 模块调试信息（包含 controllers 和 providers）
   * @private
   */
  private printCtrlsAndProviders(
    moduleName: string,
    moduleDebugEntry: ModuleDebugEntry,
  ) {
    // 模块名（绿色）
    this.ctx.writeToStdout(`${clc.green(moduleName)}:\n`);
    // 打印控制器列表
    this.printCollection('controllers', moduleDebugEntry['controllers']);
    // 打印提供者列表
    this.printCollection('providers', moduleDebugEntry['providers']);
  }

  /**
   * 打印集合（controllers 或 providers）
   *
   * @param title - 集合标题（'controllers' 或 'providers'）
   * @param collectionValue - 集合内容（名称 -> token 的映射）
   * @private
   */
  private printCollection(
    title: string,
    collectionValue: Record<string, InjectionToken>,
  ) {
    const collectionEntries = Object.keys(collectionValue);

    // 如果集合为空，不显示
    if (collectionEntries.length <= 0) {
      return;
    }

    // 集合标题（黄色）
    this.ctx.writeToStdout(` ${clc.yellow(`- ${title}`)}:\n`);

    // 列出每个条目（绿色方框 + 名称）
    collectionEntries.forEach(provider =>
      this.ctx.writeToStdout(`  ${clc.green('◻')} ${provider}\n`),
    );
  }
}
