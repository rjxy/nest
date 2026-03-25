/**
 * NestJS REPL 核心启动文件
 *
 * 本文件提供了启动 NestJS REPL 环境的主函数。REPL（Read-Eval-Print Loop）
 * 是一种交互式编程环境，允许开发者在运行时与应用进行交互调试。
 *
 * REPL 的工作原理：
 * 1. 创建一个精简的应用上下文（不启动 HTTP 服务器）
 * 2. 初始化所有模块和依赖注入容器
 * 3. 启动 Node.js REPL，并注入 NestJS 特定的辅助函数
 * 4. 用户可以直接访问所有已注册的 provider 和 controller
 */

import { DynamicModule, Logger, Type } from '@nestjs/common';
import { clc } from '@nestjs/common/utils/cli-colors.util';
import { NestFactory } from '../nest-factory';
import { assignToObject } from './assign-to-object.util';
import { REPL_INITIALIZED_MESSAGE } from './constants';
import { ReplContext } from './repl-context';
import { ReplLogger } from './repl-logger';
import { defineDefaultCommandsOnRepl } from './repl-native-commands';

import type { ReplOptions } from 'repl';

/**
 * 启动 NestJS REPL 交互式环境
 *
 * 此函数创建一个精简的应用上下文（不包含 HTTP 服务器），并启动一个交互式
 * REPL 环境，允许开发者直接与应用中的 provider 和 controller 交互。
 *
 * @param module - 根模块类或动态模块配置
 * @param replOptions - Node.js REPL 的配置选项（可选）
 * @returns Promise<REPLServer> - Node.js REPL 服务器实例
 *
 * 主要功能：
 * - 自动注入所有模块、provider、controller 到 REPL 全局作用域
 * - 提供内置辅助函数：get()、resolve()、select()、debug()、methods()、help()
 * - 支持自动补全功能
 * - 应用退出时自动清理资源
 *
 * 基本使用示例：
 * ```typescript
 * // repl.ts
 * import { repl } from '@nestjs/core';
 * import { AppModule } from './app.module';
 *
 * async function bootstrap() {
 *   await repl(AppModule);
 * }
 * bootstrap();
 * ```
 *
 * 运行 REPL：
 * ```bash
 * npx ts-node repl.ts
 * # 或使用 nest-commander
 * npm run start -- --entryFile repl
 * ```
 *
 * 自定义 REPL 选项：
 * ```typescript
 * await repl(AppModule, {
 *   prompt: 'nest> ',        // 自定义提示符
 *   useColors: true,         // 启用颜色
 *   terminal: true,          // 启用终端特性
 *   historySize: 100,        // 历史记录大小
 * });
 * ```
 *
 * 在 REPL 中的操作示例：
 * ```
 * > const userService = get(UserService)
 * > await userService.findAll()
 * [{ id: 1, name: 'John' }, { id: 2, name: 'Jane' }]
 *
 * > debug()  // 查看所有已注册的模块和 provider
 *
 * > methods(UserService)  // 查看 UserService 的所有方法
 *
 * > const result = await $(CatsService).create({ name: 'Tom' })  // $ 是 get 的别名
 * ```
 */
export async function repl(
  module: Type | DynamicModule,
  replOptions: ReplOptions = {},
) {
  // 创建应用上下文（不启动 HTTP 服务器）
  // abortOnError: false 允许在依赖注入失败时继续启动
  // 使用自定义的 ReplLogger 过滤不必要的日志输出
  const app = await NestFactory.createApplicationContext(module, {
    abortOnError: false,
    logger: new ReplLogger(),
  });

  // 初始化应用，触发所有模块的 onModuleInit 生命周期钩子
  await app.init();

  // 创建 REPL 上下文，收集所有模块信息并注册内置函数
  const replContext = new ReplContext(app);

  // 输出初始化完成消息
  Logger.log(REPL_INITIALIZED_MESSAGE);

  // 动态导入 Node.js REPL 模块
  const _repl = await import('repl');

  // 启动 REPL 服务器
  const replServer = _repl.start({
    prompt: clc.green('> '), // 绿色的 ">" 作为提示符
    ignoreUndefined: true, // 不显示 undefined 返回值
    ...replOptions, // 合并用户自定义选项
  });

  // 将 REPL 上下文的全局作用域（包含所有 provider 和内置函数）
  // 复制到 REPL 服务器的 context 中，使其可直接访问
  assignToObject(replServer.context, replContext.globalScope);

  // 注册 REPL 原生命令（如 .help）
  defineDefaultCommandsOnRepl(replServer);

  // 监听 REPL 退出事件，确保正确关闭应用和清理资源
  replServer.on('exit', async () => {
    await app.close();
  });

  return replServer;
}
