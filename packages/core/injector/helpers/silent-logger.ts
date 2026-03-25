/**
 * 静默日志器模块
 *
 * 提供一个不输出任何日志的日志器实现。
 * 用于在测试环境或需要禁用日志输出的场景中使用。
 *
 * @example
 * ```typescript
 * import { SilentLogger } from './silent-logger';
 *
 * // 在测试中使用静默日志器
 * const app = await NestFactory.create(AppModule, {
 *   logger: new SilentLogger()
 * });
 *
 * // 日志调用不会产生任何输出
 * const logger = new SilentLogger();
 * logger.log('This will not be printed');
 * logger.error('Neither will this');
 * ```
 *
 * @module
 */

import { Logger } from '@nestjs/common';

/**
 * 空操作函数
 * 用于替换所有日志方法
 */
const noop = () => {};

/**
 * 静默日志器类
 *
 * 继承自 Logger，但所有方法都是空操作。
 * 用于禁用日志输出而不需要修改代码中的日志调用。
 *
 * @example
 * ```typescript
 * // 创建静默日志器
 * const silentLogger = new SilentLogger();
 *
 * // 所有日志方法都是空操作
 * silentLogger.log('message');     // 无输出
 * silentLogger.error('error');     // 无输出
 * silentLogger.warn('warning');    // 无输出
 * silentLogger.debug('debug');     // 无输出
 * silentLogger.verbose('verbose'); // 无输出
 *
 * // 在应用创建时使用
 * const app = await NestFactory.create(AppModule, {
 *   logger: new SilentLogger()
 * });
 *
 * // 在实例加载器中使用
 * const instanceLoader = new InstanceLoader(
 *   container,
 *   injector,
 *   graphInspector,
 *   new SilentLogger()
 * );
 * ```
 */
export class SilentLogger extends Logger {
  /** 日志方法（空操作） */
  log = noop;
  /** 错误方法（空操作） */
  error = noop;
  /** 警告方法（空操作） */
  warn = noop;
  /** 调试方法（空操作） */
  debug = noop;
  /** 详细方法（空操作） */
  verbose = noop;
  /** 致命错误方法（空操作） */
  fatal = noop;
  /** 设置日志级别方法（空操作） */
  setLogLevels = noop;
}
