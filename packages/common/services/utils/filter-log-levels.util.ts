/**
 * @fileoverview 日志级别过滤工具
 *
 * 本文件提供了解析日志级别配置字符串的功能，支持多种配置格式。
 * 这在读取环境变量或配置文件中的日志级别设置时非常有用。
 *
 * ## 支持的格式
 *
 * 1. **比较运算符格式**: `>level` 或 `>=level`
 *    - `>warn` → ['error', 'fatal']
 *    - `>=warn` → ['warn', 'error', 'fatal']
 *
 * 2. **逗号分隔列表**: `level1,level2,level3`
 *    - `debug,log,error` → ['debug', 'log', 'error']
 *
 * 3. **单个级别**: `level`
 *    - `warn` → ['warn']
 *
 * 4. **空字符串或无效值**: 返回所有级别
 *    - '' → ['verbose', 'debug', 'log', 'warn', 'error', 'fatal']
 *
 * ## 使用场景
 *
 * ```typescript
 * // 从环境变量读取日志级别
 * const levels = filterLogLevels(process.env.LOG_LEVEL || '>=log');
 *
 * // 应用到日志器
 * const app = await NestFactory.create(AppModule, {
 *   logger: levels,
 * });
 * ```
 *
 * @module @nestjs/common/services/utils
 */

import { LOG_LEVELS, LogLevel } from '../logger.service';
import { isLogLevel } from './is-log-level.util';

/**
 * 解析日志级别配置字符串
 *
 * 将字符串形式的日志级别配置解析为 LogLevel 数组。
 *
 * @param parseableString - 要解析的配置字符串
 * @returns 解析后的日志级别数组
 * @throws 当使用比较运算符格式但日志级别无效时抛出错误
 *
 * @publicApi
 *
 * @example
 * ```typescript
 * // 使用比较运算符
 * filterLogLevels('>debug');   // ['log', 'warn', 'error', 'fatal']
 * filterLogLevels('>=warn');   // ['warn', 'error', 'fatal']
 * filterLogLevels('>error');   // ['fatal']
 *
 * // 使用逗号分隔
 * filterLogLevels('debug, log, error');  // ['debug', 'log', 'error']
 * filterLogLevels('warn,error');         // ['warn', 'error']
 *
 * // 单个级别
 * filterLogLevels('warn');  // ['warn']
 *
 * // 空或无效输入
 * filterLogLevels('');          // 返回所有级别
 * filterLogLevels('invalid');   // 返回所有级别
 *
 * // 常见用法：从环境变量读取
 * const LOG_LEVEL = process.env.LOG_LEVEL || '>=log';
 * const levels = filterLogLevels(LOG_LEVEL);
 *
 * // 在应用中使用
 * const app = await NestFactory.create(AppModule, {
 *   logger: levels,
 * });
 *
 * // 或者配置到日志器
 * const logger = new ConsoleLogger('App', {
 *   logLevels: filterLogLevels(process.env.LOG_LEVEL),
 * });
 * ```
 */
export function filterLogLevels(parseableString = ''): LogLevel[] {
  // 清理字符串：移除空格并转为小写
  const sanitizedString = parseableString.replaceAll(' ', '').toLowerCase();

  // 处理比较运算符格式: >level 或 >=level
  if (sanitizedString[0] === '>') {
    // 检查是否是 >= 运算符
    const orEqual = sanitizedString[1] === '=';

    // 提取级别名称并查找索引
    const logLevelIndex = (LOG_LEVELS as string[]).indexOf(
      sanitizedString.substring(orEqual ? 2 : 1),
    );

    // 无效的日志级别，抛出错误
    if (logLevelIndex === -1) {
      throw new Error(`parse error (unknown log level): ${sanitizedString}`);
    }

    // 返回指定级别之后的所有级别
    // >= 包含当前级别，> 不包含当前级别
    return LOG_LEVELS.slice(orEqual ? logLevelIndex : logLevelIndex + 1);
  }
  // 处理逗号分隔列表格式: level1,level2,level3
  else if (sanitizedString.includes(',')) {
    // 分割并过滤有效的日志级别
    return sanitizedString.split(',').filter(isLogLevel);
  }

  // 处理单个级别或空/无效输入
  // 如果是有效级别，返回该级别的数组
  // 否则返回所有级别
  return isLogLevel(sanitizedString) ? [sanitizedString] : LOG_LEVELS;
}
