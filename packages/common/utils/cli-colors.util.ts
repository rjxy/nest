/**
 * 命令行颜色工具
 *
 * 该模块提供了在命令行/终端中输出彩色文本的功能。
 * NestJS 的日志系统、CLI 工具和错误信息都使用这些函数来增强可读性。
 * 支持检测环境变量以禁用颜色输出，适应不支持 ANSI 的终端。
 *
 * @module cli-colors.util
 *
 * @description
 * ANSI 转义序列说明:
 * - `\x1B[` 是 ANSI 转义序列的开始
 * - `\x1B[0m` 重置所有样式
 * - `\x1B[1m` 粗体
 * - `\x1B[31m` 红色前景
 * - `\x1B[32m` 绿色前景
 * - `\x1B[33m` 黄色前景
 * - `\x1B[39m` 默认前景色
 * - `\x1B[95m` 亮品红色
 * - `\x1B[96m` 亮青色
 * - `\x1B[38;5;Nm` 256 色模式，N 为颜色编号
 *
 * @example 基本使用
 * ```typescript
 * import { clc, yellow } from '@nestjs/common/utils/cli-colors.util';
 *
 * // 输出红色错误信息
 * console.log(clc.red('Error: Something went wrong!'));
 *
 * // 输出绿色成功信息
 * console.log(clc.green('Success: Operation completed!'));
 *
 * // 输出粗体文本
 * console.log(clc.bold('Important Notice'));
 *
 * // 组合使用
 * console.log(clc.bold(clc.red('CRITICAL ERROR')));
 *
 * // 使用 256 色模式的黄色
 * console.log(yellow('Warning message'));
 * ```
 *
 * @example 禁用颜色输出
 * ```bash
 * # 设置环境变量禁用颜色
 * NO_COLOR=1 node app.js
 *
 * # 或在 CI/CD 管道中
 * export NO_COLOR=true
 * npm run start
 * ```
 *
 * @example 在自定义日志器中使用
 * ```typescript
 * import { clc, isColorAllowed } from '@nestjs/common/utils/cli-colors.util';
 *
 * class CustomLogger {
 *   private formatLevel(level: string): string {
 *     if (!isColorAllowed()) {
 *       return `[${level}]`;
 *     }
 *
 *     switch (level) {
 *       case 'ERROR':
 *         return clc.red(`[${level}]`);
 *       case 'WARN':
 *         return clc.yellow(`[${level}]`);
 *       case 'INFO':
 *         return clc.green(`[${level}]`);
 *       case 'DEBUG':
 *         return clc.magentaBright(`[${level}]`);
 *       default:
 *         return `[${level}]`;
 *     }
 *   }
 *
 *   log(level: string, message: string) {
 *     console.log(`${this.formatLevel(level)} ${message}`);
 *   }
 * }
 * ```
 */

/**
 * 颜色文本函数类型
 * 接收字符串并返回带有 ANSI 颜色代码的字符串
 */
type ColorTextFn = (text: string) => string;

/**
 * 检查是否允许颜色输出
 *
 * 通过检测 `NO_COLOR` 环境变量来决定是否启用颜色。
 * 这遵循了 https://no-color.org/ 标准。
 *
 * @returns 如果允许颜色输出返回 true，否则返回 false
 *
 * @example
 * ```typescript
 * if (isColorAllowed()) {
 *   console.log('\x1B[32mGreen text\x1B[39m');
 * } else {
 *   console.log('Plain text');
 * }
 * ```
 */
export const isColorAllowed = () => !process.env.NO_COLOR;

/**
 * 高阶函数：根据颜色是否允许来包装颜色函数
 *
 * 如果允许颜色，则应用颜色函数；
 * 否则返回原始文本，不添加任何 ANSI 代码。
 *
 * @param colorFn - 颜色转换函数
 * @returns 包装后的颜色函数
 */
const colorIfAllowed = (colorFn: ColorTextFn) => (text: string) =>
  isColorAllowed() ? colorFn(text) : text;

/**
 * 命令行颜色对象 (Command Line Colors)
 *
 * 提供常用的文本样式和颜色函数集合。
 * 所有函数都会自动检测颜色是否被禁用。
 *
 * @example
 * ```typescript
 * // 各种颜色示例
 * clc.bold('粗体文本');
 * clc.green('成功信息');
 * clc.yellow('警告信息');
 * clc.red('错误信息');
 * clc.magentaBright('调试信息');
 * clc.cyanBright('详细信息');
 * ```
 */
export const clc = {
  /**
   * 粗体文本
   * 使用 ANSI 代码: \x1B[1m (开启粗体) 和 \x1B[0m (重置)
   */
  bold: colorIfAllowed((text: string) => `\x1B[1m${text}\x1B[0m`),

  /**
   * 绿色文本 - 通常用于成功消息
   * 使用 ANSI 代码: \x1B[32m (绿色) 和 \x1B[39m (默认前景色)
   */
  green: colorIfAllowed((text: string) => `\x1B[32m${text}\x1B[39m`),

  /**
   * 黄色文本 - 通常用于警告消息
   * 使用 ANSI 代码: \x1B[33m (黄色) 和 \x1B[39m (默认前景色)
   */
  yellow: colorIfAllowed((text: string) => `\x1B[33m${text}\x1B[39m`),

  /**
   * 红色文本 - 通常用于错误消息
   * 使用 ANSI 代码: \x1B[31m (红色) 和 \x1B[39m (默认前景色)
   */
  red: colorIfAllowed((text: string) => `\x1B[31m${text}\x1B[39m`),

  /**
   * 亮品红色文本 - 通常用于调试或特殊消息
   * 使用 ANSI 代码: \x1B[95m (亮品红) 和 \x1B[39m (默认前景色)
   */
  magentaBright: colorIfAllowed((text: string) => `\x1B[95m${text}\x1B[39m`),

  /**
   * 亮青色文本 - 通常用于信息或链接
   * 使用 ANSI 代码: \x1B[96m (亮青色) 和 \x1B[39m (默认前景色)
   */
  cyanBright: colorIfAllowed((text: string) => `\x1B[96m${text}\x1B[39m`),
};

/**
 * 使用 256 色模式的黄色
 *
 * 这是一个独立的黄色函数，使用 256 色调色板而不是基本 8 色。
 * 256 色模式使用格式: \x1B[38;5;Nm，其中 N 是 0-255 的颜色编号。
 * 颜色 3 在 256 色调色板中是黄色/橄榄色。
 *
 * @param text - 要着色的文本
 * @returns 带有黄色 ANSI 代码的文本（如果允许颜色）
 *
 * @example
 * ```typescript
 * console.log(yellow('This is a 256-color yellow text'));
 * ```
 */
export const yellow = colorIfAllowed(
  (text: string) => `\x1B[38;5;3m${text}\x1B[39m`,
);
