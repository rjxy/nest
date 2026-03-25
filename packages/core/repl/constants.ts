/**
 * REPL 模块常量定义文件
 *
 * 本文件定义了 REPL 模块中使用的所有常量，确保在整个模块中保持一致性。
 */

/**
 * REPL 初始化完成时输出的消息
 *
 * 当 NestJS REPL 环境成功启动并准备好接收用户输入时，
 * 会通过 Logger 输出此消息，提示用户 REPL 已就绪。
 *
 * 使用示例：
 * ```typescript
 * import { Logger } from '@nestjs/common';
 * import { REPL_INITIALIZED_MESSAGE } from './constants';
 *
 * // REPL 启动完成后
 * Logger.log(REPL_INITIALIZED_MESSAGE);
 * // 输出: REPL initialized
 * ```
 */
export const REPL_INITIALIZED_MESSAGE = 'REPL initialized';
