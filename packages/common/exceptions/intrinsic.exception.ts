/**
 * IntrinsicException - 内部异常基类
 *
 * 表示应用程序中的内部错误。当抛出此异常时，默认的异常过滤器不会记录错误消息。
 * 这是 NestJS 所有 HTTP 异常的最底层基类。
 *
 * ## 核心特性
 * - 继承自原生 Error 类
 * - 被 HttpException 继承，作为所有 HTTP 异常的基础
 * - 当此异常被抛出时，默认异常过滤器会跳过日志记录
 *
 * ## 使用场景
 * 通常不直接使用此类，而是使用 HttpException 或其子类。此类主要用于：
 * - 框架内部错误处理
 * - 需要静默处理（不记录日志）的异常场景
 *
 * ## 代码示例
 *
 * ```typescript
 * // 通常不直接使用，而是通过 HttpException 间接使用
 * import { IntrinsicException } from '@nestjs/common';
 *
 * // 自定义静默异常
 * class SilentException extends IntrinsicException {
 *   constructor(message: string) {
 *     super(message);
 *   }
 * }
 *
 * // 在需要静默处理错误时使用
 * throw new SilentException('这个错误不会被默认过滤器记录');
 * ```
 *
 * @publicApi
 */
export class IntrinsicException extends Error {}
