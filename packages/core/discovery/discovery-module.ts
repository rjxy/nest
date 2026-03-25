/**
 * Discovery 模块定义文件
 *
 * DiscoveryModule 是 NestJS 框架提供的核心模块，用于在运行时发现和检索应用中的
 * providers 和 controllers。这是实现动态功能（如任务调度、事件处理等）的基础设施。
 *
 * ## 核心功能
 *
 * 1. **服务发现** - 在应用启动后动态获取所有已注册的 providers 和 controllers
 * 2. **元数据扫描** - 配合 MetadataScanner 扫描类和方法上的装饰器元数据
 * 3. **按条件过滤** - 支持按模块或元数据键过滤发现结果
 *
 * ## 典型使用场景
 *
 * - **任务调度系统** - 发现所有带有 @Cron() 装饰器的方法
 * - **事件驱动架构** - 发现所有事件处理器并自动注册
 * - **插件系统** - 动态发现和加载插件
 * - **健康检查** - 发现所有健康指示器并聚合结果
 * - **API 文档生成** - 扫描所有路由和 DTO 生成文档
 *
 * @example 基础使用 - 导入 DiscoveryModule
 * ```typescript
 * import { Module } from '@nestjs/common';
 * import { DiscoveryModule } from '@nestjs/core';
 *
 * @Module({
 *   imports: [DiscoveryModule],
 *   // DiscoveryService 和 MetadataScanner 现在可以在此模块中注入使用
 * })
 * export class AppModule {}
 * ```
 *
 * @example 实现任务调度系统
 * ```typescript
 * import { Injectable, OnModuleInit } from '@nestjs/common';
 * import { DiscoveryService, MetadataScanner } from '@nestjs/core';
 *
 * // 1. 创建调度装饰器
 * const Scheduled = DiscoveryService.createDecorator<{ cron: string }>();
 *
 * // 2. 使用装饰器标记需要调度的方法
 * @Injectable()
 * class ReportService {
 *   @Scheduled({ cron: '0 9 * * *' })
 *   generateDailyReport() {
 *     console.log('生成日报...');
 *   }
 *
 *   @Scheduled({ cron: '0 0 * * 0' })
 *   generateWeeklyReport() {
 *     console.log('生成周报...');
 *   }
 * }
 *
 * // 3. 实现调度服务，发现所有调度任务
 * @Injectable()
 * class SchedulerService implements OnModuleInit {
 *   constructor(
 *     private discoveryService: DiscoveryService,
 *     private metadataScanner: MetadataScanner,
 *   ) {}
 *
 *   onModuleInit() {
 *     const providers = this.discoveryService.getProviders();
 *
 *     providers.forEach(wrapper => {
 *       const instance = wrapper.instance;
 *       if (!instance) return;
 *
 *       // 扫描实例的所有方法
 *       this.metadataScanner.scanFromPrototype(
 *         instance,
 *         Object.getPrototypeOf(instance),
 *         methodName => {
 *           const metadata = this.discoveryService.getMetadataByDecorator(
 *             Scheduled,
 *             wrapper,
 *             methodName,
 *           );
 *           if (metadata) {
 *             console.log(`注册调度任务: ${methodName}, cron: ${metadata.cron}`);
 *             // 这里可以使用 node-cron 等库注册实际的定时任务
 *           }
 *         },
 *       );
 *     });
 *   }
 * }
 * ```
 *
 * @example 实现事件总线系统
 * ```typescript
 * import { Injectable, OnModuleInit } from '@nestjs/common';
 * import { DiscoveryService } from '@nestjs/core';
 *
 * // 1. 定义事件处理器装饰器
 * const OnEvent = DiscoveryService.createDecorator<{ event: string }>();
 *
 * // 2. 创建事件处理器
 * @Injectable()
 * @OnEvent({ event: 'user.created' })
 * class UserCreatedHandler {
 *   handle(payload: any) {
 *     console.log('处理用户创建事件:', payload);
 *   }
 * }
 *
 * // 3. 实现事件总线
 * @Injectable()
 * class EventBus implements OnModuleInit {
 *   private handlers = new Map<string, any[]>();
 *
 *   constructor(private discoveryService: DiscoveryService) {}
 *
 *   onModuleInit() {
 *     // 发现所有事件处理器
 *     const providers = this.discoveryService.getProviders({
 *       metadataKey: OnEvent.KEY,
 *     });
 *
 *     providers.forEach(wrapper => {
 *       const metadata = this.discoveryService.getMetadataByDecorator(
 *         OnEvent,
 *         wrapper,
 *       );
 *       const handlers = this.handlers.get(metadata.event) || [];
 *       handlers.push(wrapper.instance);
 *       this.handlers.set(metadata.event, handlers);
 *     });
 *   }
 *
 *   emit(event: string, payload: any) {
 *     const handlers = this.handlers.get(event) || [];
 *     handlers.forEach(handler => handler.handle(payload));
 *   }
 * }
 * ```
 *
 * @module
 * @publicApi
 */
import { Module } from '@nestjs/common';
import { MetadataScanner } from '../metadata-scanner';
import { DiscoveryService } from './discovery-service';

/**
 * Discovery 模块类
 *
 * 这是一个全局模块，提供了 MetadataScanner 和 DiscoveryService 两个核心服务。
 *
 * ## 提供的服务
 *
 * | 服务 | 描述 |
 * |------|------|
 * | MetadataScanner | 扫描类原型上的方法和元数据 |
 * | DiscoveryService | 发现和检索 providers/controllers |
 *
 * ## 注意事项
 *
 * - 在需要使用 DiscoveryService 的模块中导入此模块
 * - DiscoveryService 的方法应在 onModuleInit 生命周期钩子中调用
 * - 在 onModuleInit 之前，并非所有 providers 都已完成实例化
 *
 * @example 在功能模块中使用
 * ```typescript
 * import { Module, OnModuleInit } from '@nestjs/common';
 * import { DiscoveryModule, DiscoveryService } from '@nestjs/core';
 *
 * @Module({
 *   imports: [DiscoveryModule],
 * })
 * export class PluginModule implements OnModuleInit {
 *   constructor(private discoveryService: DiscoveryService) {}
 *
 *   onModuleInit() {
 *     // 在这里使用 discoveryService
 *     const allProviders = this.discoveryService.getProviders();
 *     console.log(`发现了 ${allProviders.length} 个 providers`);
 *   }
 * }
 * ```
 *
 * @publicApi
 */
@Module({
  providers: [MetadataScanner, DiscoveryService],
  exports: [MetadataScanner, DiscoveryService],
})
export class DiscoveryModule {}
