/**
 * 应用关闭生命周期钩子接口
 *
 * @description
 * 该接口定义了在 NestJS 应用程序响应系统终止信号时调用的方法。
 * 当应用程序收到关闭信号（如 SIGTERM、SIGINT）或调用 `app.close()` 时，
 * 会在所有其他关闭钩子执行完毕后触发此钩子。
 *
 * 这是生命周期钩子的执行顺序（关闭阶段）：
 * 1. `onModuleDestroy()` - 模块销毁时
 * 2. `beforeApplicationShutdown()` - 应用关闭前
 * 3. `onApplicationShutdown()` - 应用关闭时（本接口）
 *
 * @usageNotes
 * ### 使用场景
 * - 关闭数据库连接
 * - 断开消息队列连接
 * - 清理临时文件
 * - 从服务注册中心注销
 * - 保存应用状态
 * - 释放系统资源
 *
 * ### 启用关闭钩子
 * 必须先调用 `app.enableShutdownHooks()` 才能接收系统信号：
 * ```typescript
 * const app = await NestFactory.create(AppModule);
 * app.enableShutdownHooks();
 * await app.listen(3000);
 * ```
 *
 * ### 基本用法示例
 * ```typescript
 * import { Injectable, OnApplicationShutdown } from '@nestjs/common';
 *
 * @Injectable()
 * export class CleanupService implements OnApplicationShutdown {
 *   onApplicationShutdown(signal?: string) {
 *     console.log(`应用正在关闭，信号: ${signal}`);
 *   }
 * }
 * ```
 *
 * ### 数据库连接关闭示例
 * ```typescript
 * import { Injectable, OnApplicationShutdown, Logger } from '@nestjs/common';
 * import { DataSource } from 'typeorm';
 *
 * @Injectable()
 * export class DatabaseService implements OnApplicationShutdown {
 *   private readonly logger = new Logger(DatabaseService.name);
 *
 *   constructor(private readonly dataSource: DataSource) {}
 *
 *   async onApplicationShutdown(signal?: string): Promise<void> {
 *     this.logger.log(`收到关闭信号: ${signal}，正在关闭数据库连接...`);
 *
 *     if (this.dataSource.isInitialized) {
 *       await this.dataSource.destroy();
 *       this.logger.log('数据库连接已关闭');
 *     }
 *   }
 * }
 * ```
 *
 * ### Redis 连接关闭示例
 * ```typescript
 * import { Injectable, OnApplicationShutdown } from '@nestjs/common';
 * import { Redis } from 'ioredis';
 *
 * @Injectable()
 * export class RedisService implements OnApplicationShutdown {
 *   private client: Redis;
 *
 *   constructor() {
 *     this.client = new Redis();
 *   }
 *
 *   async onApplicationShutdown(signal?: string): Promise<void> {
 *     console.log(`关闭 Redis 连接，信号: ${signal}`);
 *     await this.client.quit();
 *   }
 *
 *   getClient(): Redis {
 *     return this.client;
 *   }
 * }
 * ```
 *
 * ### 服务注销示例
 * ```typescript
 * import { Injectable, OnApplicationShutdown } from '@nestjs/common';
 *
 * @Injectable()
 * export class ServiceRegistryService implements OnApplicationShutdown {
 *   private serviceId: string;
 *
 *   constructor(private readonly consulClient: ConsulClient) {}
 *
 *   async onApplicationShutdown(signal?: string): Promise<void> {
 *     console.log(`正在从服务注册中心注销，信号: ${signal}`);
 *
 *     if (this.serviceId) {
 *       await this.consulClient.deregister(this.serviceId);
 *       console.log('服务已从注册中心注销');
 *     }
 *   }
 * }
 * ```
 *
 * ### WebSocket 连接关闭示例
 * ```typescript
 * import { Injectable, OnApplicationShutdown } from '@nestjs/common';
 * import { Server } from 'socket.io';
 *
 * @Injectable()
 * export class WebSocketService implements OnApplicationShutdown {
 *   private server: Server;
 *
 *   setServer(server: Server) {
 *     this.server = server;
 *   }
 *
 *   async onApplicationShutdown(signal?: string): Promise<void> {
 *     if (this.server) {
 *       // 通知所有客户端服务器即将关闭
 *       this.server.emit('server:shutdown', { signal });
 *
 *       // 关闭所有连接
 *       await new Promise<void>((resolve) => {
 *         this.server.close(() => {
 *           console.log('所有 WebSocket 连接已关闭');
 *           resolve();
 *         });
 *       });
 *     }
 *   }
 * }
 * ```
 *
 * ### 临时文件清理示例
 * ```typescript
 * import { Injectable, OnApplicationShutdown } from '@nestjs/common';
 * import * as fs from 'fs/promises';
 * import * as path from 'path';
 *
 * @Injectable()
 * export class TempFileService implements OnApplicationShutdown {
 *   private readonly tempDir = '/tmp/my-app';
 *
 *   async onApplicationShutdown(signal?: string): Promise<void> {
 *     console.log('清理临时文件...');
 *
 *     try {
 *       await fs.rm(this.tempDir, { recursive: true, force: true });
 *       console.log('临时文件清理完成');
 *     } catch (error) {
 *       console.error('清理临时文件失败:', error);
 *     }
 *   }
 * }
 * ```
 *
 * @see https://docs.nestjs.com/fundamentals/lifecycle-events
 * @see BeforeApplicationShutdown
 * @see OnModuleDestroy
 *
 * @publicApi
 */
export interface OnApplicationShutdown {
  /**
   * 应用关闭时执行的方法
   *
   * @param signal - 触发关闭的系统信号（可选）
   *                 常见信号包括：
   *                 - `SIGTERM`: 终止信号（Docker/K8s 常用，优雅关闭）
   *                 - `SIGINT`: 中断信号（Ctrl+C）
   *                 - `SIGHUP`: 挂起信号（终端关闭）
   *                 - `SIGQUIT`: 退出信号（Ctrl+\）
   *                 如果是调用 `app.close()` 关闭，signal 为 undefined
   * @returns 可以返回 Promise 以支持异步操作，NestJS 会等待 Promise 完成
   */
  onApplicationShutdown(signal?: string): any;
}
