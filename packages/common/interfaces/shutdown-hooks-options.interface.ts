/**
 * 关闭钩子选项接口
 *
 * 用于配置应用程序关闭钩子的行为选项。当应用程序接收到终止信号（如 SIGTERM、SIGINT）时，
 * 这些选项控制如何执行优雅关闭流程。
 *
 * @remarks
 * NestJS 应用程序在关闭时会按顺序执行以下钩子：
 * 1. `onModuleDestroy()` - 模块销毁前
 * 2. `beforeApplicationShutdown()` - 应用关闭前，接收终止信号
 * 3. `onApplicationShutdown()` - 应用关闭时，接收终止信号
 *
 * @example
 * ```typescript
 * import { NestFactory } from '@nestjs/core';
 * import { AppModule } from './app.module';
 *
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule);
 *
 *   // 启用关闭钩子
 *   app.enableShutdownHooks();
 *
 *   // 或者使用选项配置
 *   app.enableShutdownHooks({
 *     useProcessExit: true,  // 使用 process.exit() 而不是 process.kill()
 *   });
 *
 *   await app.listen(3000);
 * }
 * bootstrap();
 * ```
 *
 * @example
 * ```typescript
 * // 在服务中实现关闭钩子
 * import {
 *   Injectable,
 *   OnModuleDestroy,
 *   BeforeApplicationShutdown,
 *   OnApplicationShutdown,
 * } from '@nestjs/common';
 *
 * @Injectable()
 * class DatabaseService implements OnModuleDestroy, BeforeApplicationShutdown, OnApplicationShutdown {
 *   private connection: Connection;
 *
 *   // 模块销毁时调用
 *   async onModuleDestroy() {
 *     console.log('DatabaseService: 模块即将销毁');
 *   }
 *
 *   // 应用关闭前调用，接收终止信号
 *   async beforeApplicationShutdown(signal?: string) {
 *     console.log(`DatabaseService: 收到信号 ${signal}，准备关闭`);
 *     // 停止接受新的数据库查询
 *   }
 *
 *   // 应用关闭时调用
 *   async onApplicationShutdown(signal?: string) {
 *     console.log(`DatabaseService: 正在关闭数据库连接`);
 *     await this.connection.close();
 *   }
 * }
 * ```
 *
 * @see {@link https://docs.nestjs.com/fundamentals/lifecycle-events | 生命周期事件文档}
 * @publicApi
 */
export interface ShutdownHooksOptions {
  /**
   * 是否使用 process.exit() 退出进程
   *
   * 如果为 `true`，在关闭钩子完成后使用 `process.exit()` 而不是
   * `process.kill(process.pid, signal)` 来终止进程。
   *
   * 这可以确保 'exit' 事件被正确触发，这对于异步日志记录器（如带有 transports 的 Pino）
   * 在进程终止前刷新缓冲区是必需的。
   *
   * @remarks
   * 使用 `process.exit()` 的影响：
   * - 退出码会改变（例如 SIGTERM: 143 → 0）
   * - 可能不会触发第三方库的其他信号处理程序
   * - 可能影响编排器（Kubernetes、Docker）的行为
   *
   * @example
   * ```typescript
   * // 当使用 Pino 异步日志记录时
   * import pino from 'pino';
   *
   * const logger = pino({
   *   transport: {
   *     target: 'pino-pretty',
   *   },
   * });
   *
   * // 需要启用 useProcessExit 以确保日志被刷新
   * app.enableShutdownHooks({
   *   useProcessExit: true,
   * });
   * ```
   *
   * @example
   * ```typescript
   * // Kubernetes 部署场景
   * // 注意：如果依赖退出码来判断进程终止原因，请谨慎使用此选项
   *
   * // Pod 正常终止流程：
   * // 1. Kubernetes 发送 SIGTERM
   * // 2. 应用执行关闭钩子
   * // 3. 如果 useProcessExit: true，退出码为 0
   * // 4. 如果 useProcessExit: false（默认），退出码为 143 (128 + 15)
   * ```
   *
   * @default false
   */
  useProcessExit?: boolean;
}
