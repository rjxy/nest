/**
 * REPL 专用日志器
 *
 * 扩展 NestJS 的 ConsoleLogger，过滤掉 REPL 环境中不需要的日志输出。
 * 主要用于抑制路由注册和 HTTP 服务器相关的日志，因为 REPL 模式下
 * 不会启动 HTTP 服务器。
 */

import { ConsoleLogger } from '@nestjs/common';
import { NestApplication } from '../nest-application';
import { RouterExplorer } from '../router/router-explorer';
import { RoutesResolver } from '../router/routes-resolver';

/**
 * REPL 环境专用日志器
 *
 * 在 REPL 模式下，某些与 HTTP 服务器相关的日志信息是不必要的，
 * 因为 REPL 使用的是 createApplicationContext() 而非 create()，
 * 不会启动 HTTP 监听。
 *
 * 此日志器会过滤掉以下上下文的日志：
 * - RoutesResolver: 路由解析器日志（如 "Mapped {/users, GET} route"）
 * - RouterExplorer: 路由探索器日志
 * - NestApplication: 应用日志（如 "Nest application successfully started"）
 *
 * 使用示例：
 * ```typescript
 * const app = await NestFactory.createApplicationContext(AppModule, {
 *   logger: new ReplLogger(),
 * });
 * // 不会输出路由相关的日志
 * ```
 *
 * 对比默认日志输出：
 * ```
 * // 使用默认 Logger 时的输出（包含不必要的路由日志）：
 * [Nest] 12345  - LOG [RoutesResolver] AppController {/}:
 * [Nest] 12345  - LOG [RouterExplorer] Mapped {/, GET} route
 * [Nest] 12345  - LOG [NestApplication] Nest application successfully started
 *
 * // 使用 ReplLogger 时的输出（干净简洁）：
 * [Nest] 12345  - LOG [NestFactory] Starting Nest application...
 * [Nest] 12345  - LOG REPL initialized
 * ```
 */
export class ReplLogger extends ConsoleLogger {
  /**
   * 需要过滤的日志上下文列表
   *
   * 这些上下文的日志在 REPL 模式下没有意义，因为：
   * - RoutesResolver: 路由只在 HTTP 模式下有用
   * - RouterExplorer: 同上
   * - NestApplication: REPL 不启动完整应用
   */
  private static readonly ignoredContexts = [
    RoutesResolver.name,
    RouterExplorer.name,
    NestApplication.name,
  ];

  /**
   * 重写 log 方法，过滤指定上下文的日志
   *
   * @param _message - 日志消息（未使用，通过 arguments 传递）
   * @param context - 日志上下文（如 'RoutesResolver'）
   */
  log(_message: any, context?: string) {
    // 如果上下文在忽略列表中，直接返回不输出
    if (ReplLogger.ignoredContexts.includes(context!)) {
      return;
    }
    // 否则调用父类的 log 方法正常输出
    // 使用 arguments 确保所有参数都被传递
    return super.log.apply(this, Array.from(arguments) as [any, string?]);
  }
}
