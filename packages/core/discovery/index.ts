/**
 * Discovery 模块导出文件
 *
 * 本文件是 Discovery 模块的统一导出入口，导出该模块的所有公共 API。
 *
 * Discovery 模块是 NestJS 框架中用于服务发现的核心模块，它提供了以下核心能力：
 *
 * 1. **DiscoveryModule** - 发现模块
 *    - 用于在应用启动后动态发现和检索 providers 和 controllers
 *    - 需要在模块中导入后才能使用 DiscoveryService
 *
 * 2. **DiscoveryService** - 发现服务
 *    - 提供获取 providers 和 controllers 的方法
 *    - 支持按模块过滤或按元数据键过滤
 *    - 提供创建可发现装饰器的工厂方法
 *
 * @example 基本使用示例
 * ```typescript
 * import { DiscoveryModule, DiscoveryService } from '@nestjs/core';
 * import { Module, OnModuleInit } from '@nestjs/common';
 *
 * @Module({
 *   imports: [DiscoveryModule],
 * })
 * export class AppModule implements OnModuleInit {
 *   constructor(private readonly discoveryService: DiscoveryService) {}
 *
 *   onModuleInit() {
 *     // 获取所有 providers
 *     const providers = this.discoveryService.getProviders();
 *     console.log('发现的 providers:', providers);
 *
 *     // 获取所有 controllers
 *     const controllers = this.discoveryService.getControllers();
 *     console.log('发现的 controllers:', controllers);
 *   }
 * }
 * ```
 *
 * @example 创建可发现装饰器
 * ```typescript
 * import { DiscoveryService } from '@nestjs/core';
 *
 * // 创建自定义装饰器
 * const Cacheable = DiscoveryService.createDecorator<{ ttl: number }>();
 *
 * @Injectable()
 * @Cacheable({ ttl: 3600 })
 * class MyService {
 *   // 被 @Cacheable 装饰的服务可以通过 DiscoveryService 发现
 * }
 *
 * // 在其他地方发现所有带有 @Cacheable 装饰器的 provider
 * const cacheableProviders = discoveryService.getProviders({
 *   metadataKey: Cacheable.KEY,
 * });
 * ```
 *
 * @module
 */
export * from './discovery-module';
export * from './discovery-service';
