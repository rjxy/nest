/**
 * 应用启动完成生命周期钩子接口
 *
 * @description
 * 该接口定义了在 NestJS 应用程序完全启动并准备就绪后调用的方法。
 * 此钩子在所有模块初始化完成后、应用开始接收请求之前触发。
 *
 * 这是生命周期钩子的执行顺序（启动阶段）：
 * 1. `onModuleInit()` - 模块初始化时
 * 2. `onApplicationBootstrap()` - 应用启动完成时（本接口）
 *
 * @usageNotes
 * ### 使用场景
 * - 执行应用启动后的初始化逻辑
 * - 启动后台任务或定时任务
 * - 建立与外部服务的连接
 * - 预热缓存数据
 * - 注册服务发现
 * - 发送应用启动通知
 *
 * ### 基本用法示例
 * ```typescript
 * import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
 *
 * @Injectable()
 * export class AppStartupService implements OnApplicationBootstrap {
 *   onApplicationBootstrap() {
 *     console.log('应用已完全启动，准备接收请求');
 *   }
 * }
 * ```
 *
 * ### 启动后台任务示例
 * ```typescript
 * import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
 *
 * @Injectable()
 * export class SchedulerService implements OnApplicationBootstrap {
 *   private intervalId: NodeJS.Timeout;
 *
 *   onApplicationBootstrap() {
 *     // 应用启动后开始执行定时任务
 *     this.intervalId = setInterval(() => {
 *       this.processQueuedTasks();
 *     }, 60000); // 每分钟执行一次
 *
 *     console.log('定时任务调度器已启动');
 *   }
 *
 *   private processQueuedTasks() {
 *     console.log('处理队列中的任务...');
 *   }
 * }
 * ```
 *
 * ### 缓存预热示例
 * ```typescript
 * import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
 *
 * @Injectable()
 * export class CacheWarmupService implements OnApplicationBootstrap {
 *   constructor(
 *     private readonly cacheManager: CacheManager,
 *     private readonly productService: ProductService,
 *   ) {}
 *
 *   async onApplicationBootstrap(): Promise<void> {
 *     console.log('开始预热缓存...');
 *
 *     // 预加载热门商品数据到缓存
 *     const popularProducts = await this.productService.findPopular();
 *     for (const product of popularProducts) {
 *       await this.cacheManager.set(`product:${product.id}`, product);
 *     }
 *
 *     console.log(`缓存预热完成，已加载 ${popularProducts.length} 个商品`);
 *   }
 * }
 * ```
 *
 * ### 服务注册示例
 * ```typescript
 * import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
 *
 * @Injectable()
 * export class ServiceDiscoveryService implements OnApplicationBootstrap {
 *   constructor(private readonly consulClient: ConsulClient) {}
 *
 *   async onApplicationBootstrap(): Promise<void> {
 *     // 向服务注册中心注册当前服务
 *     await this.consulClient.register({
 *       name: 'my-service',
 *       address: 'localhost',
 *       port: 3000,
 *       check: {
 *         http: 'http://localhost:3000/health',
 *         interval: '10s',
 *       },
 *     });
 *
 *     console.log('服务已注册到 Consul');
 *   }
 * }
 * ```
 *
 * ### 数据库连接验证示例
 * ```typescript
 * import { Injectable, OnApplicationBootstrap, Logger } from '@nestjs/common';
 * import { DataSource } from 'typeorm';
 *
 * @Injectable()
 * export class DatabaseHealthService implements OnApplicationBootstrap {
 *   private readonly logger = new Logger(DatabaseHealthService.name);
 *
 *   constructor(private readonly dataSource: DataSource) {}
 *
 *   async onApplicationBootstrap(): Promise<void> {
 *     try {
 *       await this.dataSource.query('SELECT 1');
 *       this.logger.log('数据库连接验证成功');
 *     } catch (error) {
 *       this.logger.error('数据库连接验证失败', error.stack);
 *       throw error;
 *     }
 *   }
 * }
 * ```
 *
 * @see https://docs.nestjs.com/fundamentals/lifecycle-events
 * @see OnModuleInit
 * @see OnApplicationShutdown
 *
 * @publicApi
 */
export interface OnApplicationBootstrap {
  /**
   * 应用启动完成后执行的方法
   *
   * @returns 可以返回 Promise 以支持异步操作，NestJS 会等待 Promise 完成后再开始接收请求
   */
  onApplicationBootstrap(): any;
}
