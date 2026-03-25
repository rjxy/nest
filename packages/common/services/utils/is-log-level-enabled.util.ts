/**
 * @fileoverview 日志级别启用状态检查工具
 *
 * 本文件提供了检查特定日志级别是否启用的功能。
 * 它实现了基于级别值的比较逻辑，支持灵活的日志级别配置。
 *
 * ## 日志级别层次
 *
 * NestJS 日志级别按照严重程度从低到高排列：
 * ```
 * verbose (0) < debug (1) < log (2) < warn (3) < error (4) < fatal (5)
 * ```
 *
 * ## 判断逻辑
 *
 * 1. 如果目标级别在配置的级别列表中，返回 true
 * 2. 如果目标级别的值 >= 配置列表中的最高级别值，返回 true
 *
 * 这意味着配置 `['warn']` 会同时启用 warn、error 和 fatal。
 *
 * ## 使用示例
 *
 * ```typescript
 * import { isLogLevelEnabled } from '@nestjs/common/services/utils';
 *
 * // 检查 debug 级别是否启用
 * const levels = ['warn', 'error'];
 * isLogLevelEnabled('debug', levels);  // false
 * isLogLevelEnabled('warn', levels);   // true
 * isLogLevelEnabled('error', levels);  // true
 * isLogLevelEnabled('fatal', levels);  // true (因为 fatal > error)
 * ```
 *
 * @module @nestjs/common/services/utils
 */

import { LogLevel } from '../logger.service';

/**
 * 日志级别值映射表
 *
 * 将日志级别字符串映射为数值，用于比较级别的严重程度。
 * 数值越大表示级别越严重。
 *
 * @internal
 *
 * @example
 * ```typescript
 * // 级别比较
 * LOG_LEVEL_VALUES['warn'] > LOG_LEVEL_VALUES['debug']  // true
 * LOG_LEVEL_VALUES['error'] > LOG_LEVEL_VALUES['warn']  // true
 * ```
 */
const LOG_LEVEL_VALUES: Record<LogLevel, number> = {
  verbose: 0, // 最详细，最低优先级
  debug: 1,   // 调试信息
  log: 2,     // 常规信息
  warn: 3,    // 警告信息
  error: 4,   // 错误信息
  fatal: 5,   // 致命错误，最高优先级
};

/**
 * 检查目标日志级别是否启用
 *
 * 根据配置的日志级别列表，判断指定的日志级别是否应该输出。
 *
 * ## 判断规则
 *
 * 1. 如果 logLevels 为空或未定义，返回 false（禁用所有日志）
 * 2. 如果 targetLevel 在 logLevels 中，返回 true
 * 3. 如果 targetLevel 的值 >= logLevels 中最高级别的值，返回 true
 *
 * ## 为什么要比较最高级别？
 *
 * 这种设计允许更直观的配置。例如，配置 `['warn']` 意味着
 * "只显示警告及以上级别的日志"，这比列出 `['warn', 'error', 'fatal']` 更简洁。
 *
 * @param targetLevel - 要检查的目标日志级别
 * @param logLevels - 已配置的日志级别数组
 * @returns 如果目标级别应该被输出，返回 true
 *
 * @example
 * ```typescript
 * // 基本使用
 * isLogLevelEnabled('debug', ['debug', 'log']);  // true
 * isLogLevelEnabled('verbose', ['debug', 'log']); // false
 *
 * // 利用级别值比较
 * isLogLevelEnabled('error', ['warn']);  // true (error > warn)
 * isLogLevelEnabled('fatal', ['warn']);  // true (fatal > warn)
 * isLogLevelEnabled('log', ['warn']);    // false (log < warn)
 *
 * // 空配置
 * isLogLevelEnabled('log', []);         // false
 * isLogLevelEnabled('log', undefined);  // false
 *
 * // 在条件日志中使用
 * if (isLogLevelEnabled('debug', configuredLevels)) {
 *   console.debug(expensiveDebugComputation());
 * }
 * ```
 */
export function isLogLevelEnabled(
  targetLevel: LogLevel,
  logLevels: LogLevel[] | undefined,
): boolean {
  // 空配置或空数组，禁用所有日志
  if (!logLevels || (Array.isArray(logLevels) && logLevels?.length === 0)) {
    return false;
  }

  // 直接检查目标级别是否在配置列表中
  if (logLevels.includes(targetLevel)) {
    return true;
  }

  // 查找配置列表中的最高级别值
  let highestLogLevelValue = -Infinity;
  for (const level of logLevels) {
    const v = LOG_LEVEL_VALUES[level];
    if (v > highestLogLevelValue) highestLogLevelValue = v;
  }

  // 如果目标级别的值 >= 最高配置级别，则启用
  const targetLevelValue = LOG_LEVEL_VALUES[targetLevel];
  return targetLevelValue >= highestLogLevelValue;
}
