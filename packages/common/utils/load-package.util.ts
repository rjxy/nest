/**
 * 包加载工具
 *
 * 该模块提供了安全加载可选依赖包的功能。
 * NestJS 有许多可选功能（如 WebSocket、GraphQL、微服务等），
 * 它们的依赖包只在使用时才需要安装。
 * 此工具函数在包缺失时提供友好的错误提示。
 *
 * @module load-package.util
 *
 * @description
 * 设计理念:
 * - 可选依赖: 不强制用户安装不需要的包
 * - 友好提示: 缺失包时提供清晰的安装指引
 * - 自定义加载: 支持自定义加载逻辑（如 ESM 动态导入）
 *
 * @example NestJS 内部使用场景
 * ```typescript
 * // WebSocket 适配器中加载 socket.io
 * const io = loadPackage('socket.io', 'WebSocketAdapter');
 *
 * // GraphQL 模块中加载 @apollo/server
 * const { ApolloServer } = loadPackage('@apollo/server', 'GraphQL integration');
 *
 * // 微服务中加载 Redis
 * const Redis = loadPackage('ioredis', 'Redis transporter');
 * ```
 *
 * @example 自定义加载函数
 * ```typescript
 * import { loadPackage } from '@nestjs/common/utils/load-package.util';
 *
 * // 使用 ESM 动态导入
 * const myPackage = await loadPackage(
 *   'my-esm-package',
 *   'ESM feature',
 *   () => import('my-esm-package')
 * );
 *
 * // 使用特定的导入路径
 * const subModule = loadPackage(
 *   'my-package/sub-module',
 *   'SubModule feature',
 *   () => require('my-package/sub-module')
 * );
 * ```
 *
 * @example 处理缺失包的情况
 * ```typescript
 * // 当 'socket.io' 未安装时，会输出以下错误并退出:
 * // [PackageLoader] The "socket.io" package is missing.
 * // Please, make sure to install it to take advantage of WebSocketAdapter.
 *
 * // 然后进程会以代码 1 退出
 * ```
 */
import { Logger } from '../services/logger.service';

/**
 * 生成缺失依赖的错误消息
 *
 * @param name - 缺失的包名
 * @param reason - 需要该包的功能描述
 * @returns 格式化的错误消息字符串
 */
const MISSING_REQUIRED_DEPENDENCY = (name: string, reason: string) =>
  `The "${name}" package is missing. Please, make sure to install it to take advantage of ${reason}.`;

/**
 * 包加载器专用的日志实例
 * 所有包加载相关的日志都使用 'PackageLoader' 作为上下文
 */
const logger = new Logger('PackageLoader');

/**
 * 安全加载 npm 包
 *
 * 尝试加载指定的 npm 包，如果失败则记录错误并终止进程。
 * 支持自定义加载函数，允许灵活处理特殊的加载需求。
 *
 * @param packageName - 要加载的 npm 包名称
 * @param context - 使用该包的功能上下文，用于错误提示
 * @param loaderFn - 可选的自定义加载函数，不提供时使用 require
 *
 * @returns 加载的包模块
 *
 * @throws 不会抛出错误，失败时直接退出进程
 *
 * @example 基本使用
 * ```typescript
 * // 加载 axios 包
 * const axios = loadPackage('axios', 'HTTP client');
 *
 * // 使用加载的包
 * const response = await axios.get('https://api.example.com/data');
 * ```
 *
 * @example 带自定义加载函数
 * ```typescript
 * // 动态导入 ESM 模块
 * const chalk = await loadPackage('chalk', 'CLI colors', async () => {
 *   const module = await import('chalk');
 *   return module.default;
 * });
 * ```
 *
 * @example 在 NestJS 平台适配器中
 * ```typescript
 * export class ExpressAdapter {
 *   private instance: any;
 *
 *   constructor() {
 *     // 加载 express 框架
 *     const express = loadPackage('express', 'ExpressAdapter');
 *     this.instance = express();
 *   }
 * }
 * ```
 *
 * @remarks
 * 该函数在加载失败时会:
 * 1. 记录详细的错误消息到控制台
 * 2. 刷新日志缓冲区确保消息输出
 * 3. 以退出代码 1 终止进程
 *
 * 这种"快速失败"的设计确保开发者能立即知道缺少必要的依赖。
 */
export function loadPackage(
  packageName: string,
  context: string,
  loaderFn?: Function,
) {
  try {
    // 如果提供了自定义加载函数，使用它；否则使用 require
    return loaderFn ? loaderFn() : require(packageName);
  } catch (e) {
    // 记录友好的错误消息
    logger.error(MISSING_REQUIRED_DEPENDENCY(packageName, context));
    // 确保日志被刷新到输出
    Logger.flush();
    // 以错误代码退出进程
    process.exit(1);
  }
}
