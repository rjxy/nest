/**
 * 应用关闭前生命周期钩子接口
 *
 * @description
 * 该接口定义了在 NestJS 应用程序关闭之前调用的方法。
 * 当应用程序收到系统终止信号（如 SIGTERM、SIGINT）时，
 * 会在实际关闭流程开始之前触发此钩子。
 *
 * 这是生命周期钩子的执行顺序（关闭阶段）：
 * 1. `onModuleDestroy()` - 模块销毁时
 * 2. `beforeApplicationShutdown()` - 应用关闭前（本接口）
 * 3. `onApplicationShutdown()` - 应用关闭时
 *
 * @usageNotes
 * ### 使用场景
 * - 在应用完全关闭前执行最后的清理操作
 * - 发送最后的通知或日志记录
 * - 等待正在进行的请求完成
 * - 释放在 `onModuleDestroy` 之后仍需保持的资源
 *
 * ### 启用关闭钩子
 * 必须先调用 `app.enableShutdownHooks()` 才能使用此钩子：
 * ```typescript
 * const app = await NestFactory.create(AppModule);
 * app.enableShutdownHooks();
 * await app.listen(3000);
 * ```
 *
 * ### 基本用法示例
 * ```typescript
 * import { Injectable, BeforeApplicationShutdown } from '@nestjs/common';
 *
 * @Injectable()
 * export class GracefulShutdownService implements BeforeApplicationShutdown {
 *   beforeApplicationShutdown(signal?: string) {
 *     console.log(`收到关闭信号: ${signal}`);
 *     console.log('正在执行关闭前的清理工作...');
 *   }
 * }
 * ```
 *
 * ### 异步操作示例
 * ```typescript
 * import { Injectable, BeforeApplicationShutdown } from '@nestjs/common';
 *
 * @Injectable()
 * export class RequestTrackerService implements BeforeApplicationShutdown {
 *   private pendingRequests = new Set<string>();
 *
 *   async beforeApplicationShutdown(signal?: string): Promise<void> {
 *     console.log(`收到信号 ${signal}，等待所有请求完成...`);
 *
 *     // 等待所有正在处理的请求完成
 *     while (this.pendingRequests.size > 0) {
 *       console.log(`还有 ${this.pendingRequests.size} 个请求正在处理`);
 *       await new Promise(resolve => setTimeout(resolve, 100));
 *     }
 *
 *     console.log('所有请求已完成，可以安全关闭');
 *   }
 *
 *   trackRequest(requestId: string) {
 *     this.pendingRequests.add(requestId);
 *   }
 *
 *   completeRequest(requestId: string) {
 *     this.pendingRequests.delete(requestId);
 *   }
 * }
 * ```
 *
 * ### 发送关闭通知示例
 * ```typescript
 * import { Injectable, BeforeApplicationShutdown } from '@nestjs/common';
 *
 * @Injectable()
 * export class NotificationService implements BeforeApplicationShutdown {
 *   constructor(private readonly slackClient: SlackClient) {}
 *
 *   async beforeApplicationShutdown(signal?: string): Promise<void> {
 *     await this.slackClient.sendMessage({
 *       channel: '#ops',
 *       text: `服务器即将关闭，信号: ${signal || '未知'}`,
 *     });
 *   }
 * }
 * ```
 *
 * @see https://docs.nestjs.com/fundamentals/lifecycle-events
 * @see OnApplicationShutdown
 * @see OnModuleDestroy
 *
 * @publicApi
 */
export interface BeforeApplicationShutdown {
  /**
   * 应用关闭前执行的方法
   *
   * @param signal - 触发关闭的系统信号（可选）
   *                 常见信号包括：
   *                 - `SIGTERM`: 终止信号（Docker/K8s 常用）
   *                 - `SIGINT`: 中断信号（Ctrl+C）
   *                 - `SIGHUP`: 挂起信号
   * @returns 可以返回 Promise 以支持异步操作，NestJS 会等待 Promise 完成
   */
  beforeApplicationShutdown(signal?: string): any;
}
