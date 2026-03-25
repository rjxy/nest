/**
 * Discovery 服务定义文件
 *
 * DiscoveryService 是 NestJS 框架中用于服务发现的核心服务类。
 * 它提供了在运行时动态发现和检索 providers、controllers 的能力，
 * 是构建插件系统、任务调度、事件驱动等动态功能的基础。
 *
 * ## 核心能力
 *
 * 1. **获取 Providers** - 获取应用中所有或特定的 provider 实例
 * 2. **获取 Controllers** - 获取应用中所有或特定的 controller 实例
 * 3. **创建可发现装饰器** - 创建自定义装饰器，使被装饰的类可以被发现
 * 4. **获取装饰器元数据** - 从实例中提取装饰器携带的元数据
 *
 * ## 架构设计
 *
 * ```
 *                    DiscoveryService
 *                          │
 *          ┌───────────────┼───────────────┐
 *          │               │               │
 *          ▼               ▼               ▼
 *    getProviders()  getControllers()  createDecorator()
 *          │               │               │
 *          │               │               ▼
 *          ▼               ▼      DiscoverableMetaHostCollection
 *    ModulesContainer ────────────────────────────────────────►
 *          │
 *          ▼
 *    Module[] → InstanceWrapper[]
 * ```
 *
 * @module
 */
import {
  CustomDecorator,
  flatten,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { uid } from 'uid';
import { InstanceWrapper } from '../injector/instance-wrapper';
import { Module } from '../injector/module';
import { ModulesContainer } from '../injector/modules-container';
import { DiscoverableMetaHostCollection } from './discoverable-meta-host-collection';

/**
 * 按模块过滤选项接口
 *
 * 用于指定要在哪些模块中进行发现操作。
 * 通过提供模块类列表来创建白名单。
 *
 * @example
 * ```typescript
 * const providers = discoveryService.getProviders({
 *   include: [UserModule, OrderModule],
 * });
 * // 只返回 UserModule 和 OrderModule 中的 providers
 * ```
 *
 * @publicApi
 */
export interface FilterByInclude {
  /**
   * 要包含在发现过程中的模块列表（白名单）
   *
   * 只有在此列表中的模块才会被扫描。
   * 如果不提供此选项，将扫描所有模块。
   */
  include?: Function[];
}

/**
 * 按元数据键过滤选项接口
 *
 * 用于按装饰器的元数据键过滤 providers 和 controllers。
 * 这是实现自定义装饰器发现的关键机制。
 *
 * @example
 * ```typescript
 * // 创建可发现装饰器
 * const Cacheable = DiscoveryService.createDecorator<{ ttl: number }>();
 *
 * // 使用元数据键过滤
 * const cacheableProviders = discoveryService.getProviders({
 *   metadataKey: Cacheable.KEY,
 * });
 * ```
 *
 * @publicApi
 */
export interface FilterByMetadataKey {
  /**
   * 用于过滤的元数据键
   *
   * 只有具有指定元数据键的 providers/controllers 才会被返回。
   * 通常使用 DiscoveryService.createDecorator() 返回的装饰器的 KEY 属性。
   */
  metadataKey?: string;
}

/**
 * 发现选项类型
 *
 * 可以是按模块过滤或按元数据键过滤。
 * 这两种过滤方式是互斥的。
 *
 * @publicApi
 */
export type DiscoveryOptions = FilterByInclude | FilterByMetadataKey;

/**
 * 可发现装饰器类型
 *
 * 由 DiscoveryService.createDecorator() 创建的装饰器类型。
 * 除了作为装饰器使用外，还携带一个 KEY 属性用于后续的发现操作。
 *
 * @typeParam T - 装饰器接受的选项类型
 *
 * @example
 * ```typescript
 * // 创建带类型参数的装饰器
 * const Scheduled = DiscoveryService.createDecorator<{
 *   cron: string;
 *   name?: string;
 * }>();
 *
 * // 使用时可以获得类型提示
 * @Scheduled({ cron: '0 * * * *', name: 'hourly-task' })
 * class MyTask {}
 *
 * // 通过 KEY 发现
 * const tasks = discoveryService.getProviders({
 *   metadataKey: Scheduled.KEY,
 * });
 * ```
 *
 * @publicApi
 */
export type DiscoverableDecorator<T> = ((opts?: T) => CustomDecorator) & {
  KEY: string;
};

/**
 * Discovery 服务类
 *
 * 提供在运行时发现和检索应用中 providers 和 controllers 的能力。
 * 这是构建动态功能的核心服务。
 *
 * ## 使用前提
 *
 * 需要在模块中导入 DiscoveryModule：
 *
 * ```typescript
 * import { Module } from '@nestjs/common';
 * import { DiscoveryModule } from '@nestjs/core';
 *
 * @Module({
 *   imports: [DiscoveryModule],
 * })
 * export class AppModule {}
 * ```
 *
 * ## 完整示例 - 构建简单的健康检查系统
 *
 * ```typescript
 * import { Injectable, OnModuleInit, Module } from '@nestjs/common';
 * import { DiscoveryService, DiscoveryModule } from '@nestjs/core';
 *
 * // 1. 定义健康检查装饰器
 * const HealthIndicator = DiscoveryService.createDecorator<{
 *   name: string;
 *   critical?: boolean;
 * }>();
 *
 * // 2. 定义健康指示器接口
 * interface IHealthIndicator {
 *   check(): Promise<{ status: 'healthy' | 'unhealthy'; details?: any }>;
 * }
 *
 * // 3. 实现具体的健康指示器
 * @Injectable()
 * @HealthIndicator({ name: 'database', critical: true })
 * class DatabaseHealthIndicator implements IHealthIndicator {
 *   async check() {
 *     // 检查数据库连接
 *     const isConnected = await this.checkConnection();
 *     return {
 *       status: isConnected ? 'healthy' : 'unhealthy',
 *       details: { connectionPool: 10 },
 *     };
 *   }
 *
 *   private async checkConnection() {
 *     return true; // 模拟检查
 *   }
 * }
 *
 * @Injectable()
 * @HealthIndicator({ name: 'redis', critical: false })
 * class RedisHealthIndicator implements IHealthIndicator {
 *   async check() {
 *     return { status: 'healthy' };
 *   }
 * }
 *
 * // 4. 实现健康检查聚合服务
 * @Injectable()
 * class HealthService implements OnModuleInit {
 *   private indicators: Array<{
 *     instance: IHealthIndicator;
 *     name: string;
 *     critical: boolean;
 *   }> = [];
 *
 *   constructor(private discoveryService: DiscoveryService) {}
 *
 *   onModuleInit() {
 *     // 发现所有健康指示器
 *     const providers = this.discoveryService.getProviders({
 *       metadataKey: HealthIndicator.KEY,
 *     });
 *
 *     providers.forEach(wrapper => {
 *       const metadata = this.discoveryService.getMetadataByDecorator(
 *         HealthIndicator,
 *         wrapper,
 *       );
 *       this.indicators.push({
 *         instance: wrapper.instance,
 *         name: metadata.name,
 *         critical: metadata.critical ?? false,
 *       });
 *     });
 *
 *     console.log(`注册了 ${this.indicators.length} 个健康指示器`);
 *   }
 *
 *   async checkHealth() {
 *     const results = await Promise.all(
 *       this.indicators.map(async indicator => ({
 *         name: indicator.name,
 *         critical: indicator.critical,
 *         result: await indicator.instance.check(),
 *       })),
 *     );
 *
 *     const isHealthy = results.every(
 *       r => !r.critical || r.result.status === 'healthy',
 *     );
 *
 *     return {
 *       status: isHealthy ? 'healthy' : 'unhealthy',
 *       indicators: results,
 *     };
 *   }
 * }
 *
 * // 5. 配置模块
 * @Module({
 *   imports: [DiscoveryModule],
 *   providers: [
 *     HealthService,
 *     DatabaseHealthIndicator,
 *     RedisHealthIndicator,
 *   ],
 * })
 * class HealthModule {}
 * ```
 *
 * @publicApi
 */
@Injectable()
export class DiscoveryService {
  /**
   * 构造函数
   *
   * @param modulesContainer - 模块容器，包含应用中所有已注册的模块
   */
  constructor(private readonly modulesContainer: ModulesContainer) {}

  /**
   * 创建可发现装饰器的静态工厂方法
   *
   * 此方法创建一个自定义装饰器，被此装饰器装饰的类可以通过
   * DiscoveryService 的 getProviders/getControllers 方法发现。
   *
   * ## 工作原理
   *
   * 1. 生成唯一的元数据键（使用 uid 库）
   * 2. 创建装饰器函数，该函数：
   *    - 如果装饰类，则在 DiscoverableMetaHostCollection 中注册类与元数据键的映射
   *    - 使用 SetMetadata 存储装饰器选项
   * 3. 将元数据键附加到装饰器函数的 KEY 属性上
   *
   * @typeParam T - 装饰器选项的类型
   * @returns 可发现装饰器，带有 KEY 属性
   *
   * @example 基础使用
   * ```typescript
   * // 创建无参数装饰器
   * const Cacheable = DiscoveryService.createDecorator();
   *
   * @Injectable()
   * @Cacheable()
   * class MyService {}
   * ```
   *
   * @example 带类型参数的装饰器
   * ```typescript
   * interface QueueOptions {
   *   name: string;
   *   concurrency?: number;
   * }
   *
   * const Queue = DiscoveryService.createDecorator<QueueOptions>();
   *
   * @Injectable()
   * @Queue({ name: 'email', concurrency: 5 })
   * class EmailProcessor {
   *   process(job: any) {
   *     // 处理邮件发送任务
   *   }
   * }
   * ```
   *
   * @example 用于方法的装饰器
   * ```typescript
   * const Timed = DiscoveryService.createDecorator<{ metric: string }>();
   *
   * @Injectable()
   * class UserService {
   *   @Timed({ metric: 'user.find' })
   *   findUser(id: string) {
   *     // 此方法将被计时
   *   }
   * }
   * ```
   */
  static createDecorator<T>(): DiscoverableDecorator<T> {
    const metadataKey = uid(21);
    const decoratorFn =
      (opts: T) =>
      (target: object | Function, key?: string | symbol, descriptor?: any) => {
        if (!descriptor) {
          // 装饰器应用于类（没有 descriptor）
          DiscoverableMetaHostCollection.addClassMetaHostLink(
            target as Function,
            metadataKey,
          );
        }
        // 无论是类还是方法，都设置元数据
        SetMetadata(metadataKey, opts ?? {})(target, key!, descriptor);
      };

    decoratorFn.KEY = metadataKey;
    return decoratorFn as DiscoverableDecorator<T>;
  }

  /**
   * 获取 providers 列表
   *
   * 根据提供的选项返回 provider 实例包装器数组。
   * 可以获取所有 providers，或按模块/元数据键过滤。
   *
   * @param options - 发现选项（可选）
   *   - 无选项：返回所有 providers
   *   - include: 只返回指定模块中的 providers
   *   - metadataKey: 只返回具有指定元数据键的 providers
   * @param modules - 要搜索的模块列表（可选，默认根据 options 确定）
   * @returns InstanceWrapper 数组
   *
   * @example 获取所有 providers
   * ```typescript
   * const allProviders = discoveryService.getProviders();
   * console.log(`共有 ${allProviders.length} 个 providers`);
   *
   * allProviders.forEach(wrapper => {
   *   console.log(`Provider: ${wrapper.name}`);
   *   console.log(`  - 实例:`, wrapper.instance);
   *   console.log(`  - 类型:`, wrapper.metatype);
   * });
   * ```
   *
   * @example 按模块过滤
   * ```typescript
   * import { UserModule } from './user/user.module';
   * import { OrderModule } from './order/order.module';
   *
   * const providers = discoveryService.getProviders({
   *   include: [UserModule, OrderModule],
   * });
   * // 只返回 UserModule 和 OrderModule 中的 providers
   * ```
   *
   * @example 按元数据键过滤（配合自定义装饰器）
   * ```typescript
   * const Subscriber = DiscoveryService.createDecorator<{ topic: string }>();
   *
   * @Injectable()
   * @Subscriber({ topic: 'orders' })
   * class OrderSubscriber {}
   *
   * // 发现所有订阅者
   * const subscribers = discoveryService.getProviders({
   *   metadataKey: Subscriber.KEY,
   * });
   * ```
   */
  public getProviders(
    options: DiscoveryOptions = {},
    modules: Module[] = this.getModules(options),
  ): InstanceWrapper[] {
    if ('metadataKey' in options) {
      // 按元数据键过滤：直接从 DiscoverableMetaHostCollection 获取
      const providers = DiscoverableMetaHostCollection.getProvidersByMetaKey(
        this.modulesContainer,
        options.metadataKey!,
      );
      return Array.from(providers);
    }

    // 无元数据键过滤：从模块中收集所有 providers
    const providers = modules.map(item => [...item.providers.values()]);
    return flatten(providers);
  }

  /**
   * 获取 controllers 列表
   *
   * 根据提供的选项返回 controller 实例包装器数组。
   * 可以获取所有 controllers，或按模块/元数据键过滤。
   *
   * @param options - 发现选项（可选）
   *   - 无选项：返回所有 controllers
   *   - include: 只返回指定模块中的 controllers
   *   - metadataKey: 只返回具有指定元数据键的 controllers
   * @param modules - 要搜索的模块列表（可选，默认根据 options 确定）
   * @returns InstanceWrapper 数组
   *
   * @example 获取所有 controllers
   * ```typescript
   * const controllers = discoveryService.getControllers();
   *
   * controllers.forEach(wrapper => {
   *   console.log(`Controller: ${wrapper.name}`);
   *   // 可以进一步分析路由等信息
   * });
   * ```
   *
   * @example 按元数据键过滤
   * ```typescript
   * const ApiV2 = DiscoveryService.createDecorator();
   *
   * @Controller('users')
   * @ApiV2()
   * class UsersV2Controller {}
   *
   * // 发现所有 V2 API controllers
   * const v2Controllers = discoveryService.getControllers({
   *   metadataKey: ApiV2.KEY,
   * });
   * ```
   *
   * @example 按模块过滤
   * ```typescript
   * const adminControllers = discoveryService.getControllers({
   *   include: [AdminModule],
   * });
   * ```
   */
  public getControllers(
    options: DiscoveryOptions = {},
    modules: Module[] = this.getModules(options),
  ): InstanceWrapper[] {
    if ('metadataKey' in options) {
      // 按元数据键过滤：直接从 DiscoverableMetaHostCollection 获取
      const controllers =
        DiscoverableMetaHostCollection.getControllersByMetaKey(
          this.modulesContainer,
          options.metadataKey!,
        );
      return Array.from(controllers);
    }

    // 无元数据键过滤：从模块中收集所有 controllers
    const controllers = modules.map(item => [...item.controllers.values()]);
    return flatten(controllers);
  }

  /**
   * 从实例包装器中获取装饰器元数据
   *
   * 此方法用于提取使用 createDecorator() 创建的装饰器所携带的元数据。
   * 可以获取类级别或方法级别的元数据。
   *
   * @typeParam T - 装饰器类型
   * @param decorator - 要获取元数据的装饰器（必须由 createDecorator 创建）
   * @param instanceWrapper - 实例包装器
   * @param methodKey - 可选的方法名，用于获取方法级别的元数据
   * @returns 装饰器的选项值，如果未找到则返回 undefined
   *
   * @example 获取类级别元数据
   * ```typescript
   * const Queue = DiscoveryService.createDecorator<{
   *   name: string;
   *   concurrency: number;
   * }>();
   *
   * @Injectable()
   * @Queue({ name: 'email', concurrency: 5 })
   * class EmailProcessor {}
   *
   * // 获取元数据
   * const providers = discoveryService.getProviders({
   *   metadataKey: Queue.KEY,
   * });
   *
   * providers.forEach(wrapper => {
   *   const options = discoveryService.getMetadataByDecorator(Queue, wrapper);
   *   console.log(`队列名: ${options.name}`);      // 'email'
   *   console.log(`并发数: ${options.concurrency}`); // 5
   * });
   * ```
   *
   * @example 获取方法级别元数据
   * ```typescript
   * const Metric = DiscoveryService.createDecorator<{ name: string }>();
   *
   * @Injectable()
   * class UserService {
   *   @Metric({ name: 'user.create' })
   *   createUser() {}
   *
   *   @Metric({ name: 'user.find' })
   *   findUser() {}
   * }
   *
   * // 获取方法级别元数据
   * const providers = discoveryService.getProviders();
   * const userService = providers.find(w => w.name === 'UserService');
   *
   * // 获取 createUser 方法的元数据
   * const createMetric = discoveryService.getMetadataByDecorator(
   *   Metric,
   *   userService,
   *   'createUser',
   * );
   * console.log(createMetric.name); // 'user.create'
   *
   * // 获取 findUser 方法的元数据
   * const findMetric = discoveryService.getMetadataByDecorator(
   *   Metric,
   *   userService,
   *   'findUser',
   * );
   * console.log(findMetric.name); // 'user.find'
   * ```
   *
   * @example 配合 MetadataScanner 扫描所有方法
   * ```typescript
   * import { MetadataScanner } from '@nestjs/core';
   *
   * const Logged = DiscoveryService.createDecorator<{ level: string }>();
   *
   * @Injectable()
   * class LoggingService implements OnModuleInit {
   *   constructor(
   *     private discoveryService: DiscoveryService,
   *     private metadataScanner: MetadataScanner,
   *   ) {}
   *
   *   onModuleInit() {
   *     const providers = this.discoveryService.getProviders();
   *
   *     providers.forEach(wrapper => {
   *       if (!wrapper.instance) return;
   *
   *       this.metadataScanner.scanFromPrototype(
   *         wrapper.instance,
   *         Object.getPrototypeOf(wrapper.instance),
   *         methodName => {
   *           const metadata = this.discoveryService.getMetadataByDecorator(
   *             Logged,
   *             wrapper,
   *             methodName,
   *           );
   *           if (metadata) {
   *             console.log(`方法 ${methodName} 需要记录日志，级别: ${metadata.level}`);
   *           }
   *         },
   *       );
   *     });
   *   }
   * }
   * ```
   */
  public getMetadataByDecorator<T extends DiscoverableDecorator<any>>(
    decorator: T,
    instanceWrapper: InstanceWrapper,
    methodKey?: string,
  ): T extends DiscoverableDecorator<infer R> ? R | undefined : T | undefined {
    if (methodKey) {
      // 获取方法级别的元数据
      return Reflect.getMetadata(
        decorator.KEY,
        instanceWrapper.instance[methodKey],
      );
    }

    // 获取类级别的元数据
    const clsRef =
      instanceWrapper.instance?.constructor ?? instanceWrapper.metatype;
    return Reflect.getMetadata(decorator.KEY, clsRef);
  }

  /**
   * 获取用于发现的模块列表（内部方法）
   *
   * 根据选项决定返回哪些模块：
   * - 如果没有 include 选项，返回所有模块
   * - 如果有 include 选项，返回白名单中的模块
   *
   * @param options - 发现选项
   * @returns 模块数组
   */
  protected getModules(options: DiscoveryOptions = {}): Module[] {
    const includeInOpts = 'include' in options;
    if (!includeInOpts) {
      // 返回所有模块
      const moduleRefs = [...this.modulesContainer.values()];
      return moduleRefs;
    }
    // 返回白名单中的模块
    const whitelisted = this.includeWhitelisted(options.include!);
    return whitelisted;
  }

  /**
   * 根据白名单过滤模块（私有方法）
   *
   * @param include - 要包含的模块类列表
   * @returns 过滤后的模块数组
   */
  private includeWhitelisted(include: Function[]): Module[] {
    const moduleRefs = [...this.modulesContainer.values()];
    return moduleRefs.filter(({ metatype }) =>
      include.some(item => item === metatype),
    );
  }
}
