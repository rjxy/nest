/**
 * 模块销毁生命周期钩子接口
 *
 * @description
 * 该接口定义了在 NestJS 模块销毁前调用的方法。
 * 当调用 `app.close()` 方法或应用收到关闭信号时，
 * 会在模块被销毁之前触发此钩子。
 *
 * 这是生命周期钩子的执行顺序（关闭阶段）：
 * 1. `onModuleDestroy()` - 模块销毁时（本接口）
 * 2. `beforeApplicationShutdown()` - 应用关闭前
 * 3. `onApplicationShutdown()` - 应用关闭时
 *
 * @usageNotes
 * ### 使用场景
 * - 清理模块级别的资源
 * - 关闭模块内的数据库连接
 * - 取消订阅事件监听器
 * - 停止定时任务
 * - 释放内存中的缓存数据
 * - 保存模块状态
 *
 * ### 与 OnApplicationShutdown 的区别
 * - `onModuleDestroy`: 模块级别的清理，在模块销毁前执行
 * - `onApplicationShutdown`: 应用级别的清理，在应用完全关闭时执行
 *
 * ### 基本用法示例
 * ```typescript
 * import { Injectable, OnModuleDestroy } from '@nestjs/common';
 *
 * @Injectable()
 * export class ResourceService implements OnModuleDestroy {
 *   onModuleDestroy() {
 *     console.log('模块即将销毁，执行清理操作...');
 *   }
 * }
 * ```
 *
 * ### 清理定时任务示例
 * ```typescript
 * import { Injectable, OnModuleDestroy } from '@nestjs/common';
 *
 * @Injectable()
 * export class TaskSchedulerService implements OnModuleDestroy {
 *   private intervals: NodeJS.Timeout[] = [];
 *   private timeouts: NodeJS.Timeout[] = [];
 *
 *   scheduleTask(callback: () => void, interval: number): void {
 *     const id = setInterval(callback, interval);
 *     this.intervals.push(id);
 *   }
 *
 *   scheduleOnce(callback: () => void, delay: number): void {
 *     const id = setTimeout(callback, delay);
 *     this.timeouts.push(id);
 *   }
 *
 *   onModuleDestroy() {
 *     // 清理所有定时任务
 *     this.intervals.forEach(id => clearInterval(id));
 *     this.timeouts.forEach(id => clearTimeout(id));
 *
 *     console.log(`已清理 ${this.intervals.length} 个定时任务`);
 *   }
 * }
 * ```
 *
 * ### 取消事件订阅示例
 * ```typescript
 * import { Injectable, OnModuleDestroy } from '@nestjs/common';
 * import { EventEmitter2 } from '@nestjs/event-emitter';
 *
 * @Injectable()
 * export class EventSubscriberService implements OnModuleDestroy {
 *   private subscriptions: (() => void)[] = [];
 *
 *   constructor(private readonly eventEmitter: EventEmitter2) {}
 *
 *   subscribe(event: string, handler: (...args: any[]) => void) {
 *     this.eventEmitter.on(event, handler);
 *     this.subscriptions.push(() => this.eventEmitter.off(event, handler));
 *   }
 *
 *   onModuleDestroy() {
 *     // 取消所有事件订阅
 *     this.subscriptions.forEach(unsubscribe => unsubscribe());
 *     console.log('所有事件订阅已取消');
 *   }
 * }
 * ```
 *
 * ### 连接池清理示例
 * ```typescript
 * import { Injectable, OnModuleDestroy, Logger } from '@nestjs/common';
 * import { Pool } from 'pg';
 *
 * @Injectable()
 * export class PostgresPoolService implements OnModuleDestroy {
 *   private readonly logger = new Logger(PostgresPoolService.name);
 *   private pool: Pool;
 *
 *   constructor() {
 *     this.pool = new Pool({
 *       host: 'localhost',
 *       database: 'mydb',
 *       max: 20,
 *     });
 *   }
 *
 *   async onModuleDestroy(): Promise<void> {
 *     this.logger.log('正在关闭数据库连接池...');
 *     await this.pool.end();
 *     this.logger.log('数据库连接池已关闭');
 *   }
 *
 *   getPool(): Pool {
 *     return this.pool;
 *   }
 * }
 * ```
 *
 * ### 缓存清理示例
 * ```typescript
 * import { Injectable, OnModuleDestroy } from '@nestjs/common';
 *
 * @Injectable()
 * export class InMemoryCacheService implements OnModuleDestroy {
 *   private cache = new Map<string, any>();
 *   private expirationTimers = new Map<string, NodeJS.Timeout>();
 *
 *   set(key: string, value: any, ttl?: number): void {
 *     this.cache.set(key, value);
 *     if (ttl) {
 *       const timer = setTimeout(() => this.delete(key), ttl);
 *       this.expirationTimers.set(key, timer);
 *     }
 *   }
 *
 *   get(key: string): any {
 *     return this.cache.get(key);
 *   }
 *
 *   delete(key: string): void {
 *     this.cache.delete(key);
 *     const timer = this.expirationTimers.get(key);
 *     if (timer) {
 *       clearTimeout(timer);
 *       this.expirationTimers.delete(key);
 *     }
 *   }
 *
 *   onModuleDestroy() {
 *     // 清理所有过期计时器
 *     this.expirationTimers.forEach(timer => clearTimeout(timer));
 *     this.expirationTimers.clear();
 *
 *     // 清空缓存
 *     this.cache.clear();
 *
 *     console.log('内存缓存已清理');
 *   }
 * }
 * ```
 *
 * ### 文件句柄清理示例
 * ```typescript
 * import { Injectable, OnModuleDestroy } from '@nestjs/common';
 * import * as fs from 'fs';
 *
 * @Injectable()
 * export class FileLoggerService implements OnModuleDestroy {
 *   private writeStream: fs.WriteStream;
 *
 *   constructor() {
 *     this.writeStream = fs.createWriteStream('app.log', { flags: 'a' });
 *   }
 *
 *   log(message: string): void {
 *     this.writeStream.write(`${new Date().toISOString()} - ${message}\n`);
 *   }
 *
 *   onModuleDestroy(): Promise<void> {
 *     return new Promise((resolve, reject) => {
 *       this.writeStream.end(() => {
 *         console.log('日志文件流已关闭');
 *         resolve();
 *       });
 *     });
 *   }
 * }
 * ```
 *
 * @see https://docs.nestjs.com/fundamentals/lifecycle-events
 * @see OnModuleInit
 * @see OnApplicationShutdown
 * @see BeforeApplicationShutdown
 *
 * @publicApi
 */
export interface OnModuleDestroy {
  /**
   * 模块销毁前执行的方法
   *
   * @returns 可以返回 Promise 以支持异步操作，NestJS 会等待 Promise 完成后再继续销毁流程
   */
  onModuleDestroy(): any;
}
