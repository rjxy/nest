/**
 * @fileoverview 日志级别类型守卫工具
 *
 * 本文件提供了验证值是否为有效日志级别的类型守卫函数。
 * 类型守卫允许 TypeScript 在条件块内缩窄变量类型。
 *
 * ## 使用场景
 *
 * - 验证用户输入或配置值是否为有效日志级别
 * - 在运行时进行类型安全的日志级别检查
 * - 过滤日志级别数组中的无效值
 *
 * ## 示例
 *
 * ```typescript
 * import { isLogLevel } from '@nestjs/common/services/utils';
 *
 * const input: unknown = 'debug';
 *
 * if (isLogLevel(input)) {
 *   // TypeScript 现在知道 input 是 LogLevel 类型
 *   console.log(`有效的日志级别: ${input}`);
 * }
 *
 * // 过滤数组
 * const mixed = ['debug', 'invalid', 'warn', 'unknown'];
 * const validLevels = mixed.filter(isLogLevel);
 * // 结果: ['debug', 'warn']
 * ```
 *
 * @module @nestjs/common/services/utils
 */

import { LOG_LEVELS, LogLevel } from '../logger.service';

/**
 * 日志级别类型守卫
 *
 * 检查给定的值是否为有效的 NestJS 日志级别。
 * 有效的日志级别包括：'verbose', 'debug', 'log', 'warn', 'error', 'fatal'
 *
 * @param maybeLogLevel - 要检查的值
 * @returns 如果值是有效的 LogLevel，返回 true
 *
 * @publicApi
 *
 * @example
 * ```typescript
 * // 基本类型检查
 * isLogLevel('debug');   // true
 * isLogLevel('verbose'); // true
 * isLogLevel('info');    // false (不是有效级别)
 * isLogLevel('DEBUG');   // false (大小写敏感)
 * isLogLevel(123);       // false (不是字符串)
 * isLogLevel(null);      // false
 *
 * // 在条件语句中使用（类型缩窄）
 * function setLevel(level: unknown) {
 *   if (isLogLevel(level)) {
 *     // 在这个块中，level 的类型是 LogLevel
 *     logger.setLogLevels([level]);
 *   } else {
 *     throw new Error(`Invalid log level: ${level}`);
 *   }
 * }
 *
 * // 过滤数组中的有效级别
 * const configuredLevels = ['debug', 'warning', 'error'];
 * const validLevels = configuredLevels.filter(isLogLevel);
 * // 结果: ['debug', 'error']
 * // 注意: 'warning' 被过滤掉，因为正确的级别名是 'warn'
 *
 * // 验证环境变量
 * const envLevel = process.env.LOG_LEVEL;
 * if (envLevel && isLogLevel(envLevel)) {
 *   app.useLogger(new ConsoleLogger('App', { logLevels: [envLevel] }));
 * }
 * ```
 */
export function isLogLevel(maybeLogLevel: any): maybeLogLevel is LogLevel {
  return LOG_LEVELS.includes(maybeLogLevel);
}
