/**
 * 可发现元数据宿主集合
 *
 * 本类是 NestJS Discovery 模块的核心数据结构，用于管理和存储可发现的 providers 和 controllers。
 * 它维护了类引用与元数据键之间的映射关系，以便在运行时高效地发现和检索特定的实例。
 *
 * ## 核心概念
 *
 * 1. **元数据键 (metadataKey)** - 用于标识和分组相关的 providers/controllers 的唯一字符串
 * 2. **元数据宿主链接 (metaHostLinks)** - 类引用到元数据键的映射
 * 3. **WeakMap 存储** - 使用 WeakMap 按模块容器隔离存储，避免内存泄漏
 *
 * ## 工作原理
 *
 * ```
 * 装饰器创建时                    实例注册时                      发现时
 *     ↓                            ↓                             ↓
 * addClassMetaHostLink() → inspectProvider/Controller() → getProviders/ControllersByMetaKey()
 *     ↓                            ↓                             ↓
 * metaHostLinks Map           providersByMetaKey              返回匹配的实例
 * (类 → 元数据键)              controllersByMetaKey
 * ```
 *
 * @example 内部工作流程示例
 * ```typescript
 * // 1. 当使用 DiscoveryService.createDecorator() 创建装饰器时
 * const MyDecorator = DiscoveryService.createDecorator();
 *
 * // 2. 当装饰器应用到类上时，会调用 addClassMetaHostLink
 * @Injectable()
 * @MyDecorator()
 * class MyService {}
 * // 内部调用: DiscoverableMetaHostCollection.addClassMetaHostLink(MyService, 'uniqueKey123')
 *
 * // 3. 当 NestJS 容器实例化 provider 时，会调用 inspectProvider
 * // 内部调用: DiscoverableMetaHostCollection.inspectProvider(modulesContainer, instanceWrapper)
 *
 * // 4. 发现时，根据元数据键获取所有匹配的 providers
 * // 内部调用: DiscoverableMetaHostCollection.getProvidersByMetaKey(modulesContainer, 'uniqueKey123')
 * ```
 *
 * @module
 */
import { Type } from '@nestjs/common';
import { InstanceWrapper } from '../injector/instance-wrapper';
import { ModulesContainer } from '../injector/modules-container';

/**
 * 可发现元数据宿主集合类
 *
 * 这是一个静态工具类，用于管理可发现的 providers 和 controllers 的元数据映射。
 * 通过 WeakMap 实现按应用实例隔离的存储，确保多个 NestJS 应用实例之间不会相互干扰。
 *
 * @example 完整使用流程
 * ```typescript
 * import { DiscoveryService, DiscoveryModule } from '@nestjs/core';
 * import { Injectable, Module, OnModuleInit } from '@nestjs/common';
 *
 * // 步骤1: 创建可发现装饰器
 * const EventHandler = DiscoveryService.createDecorator<{ event: string }>();
 *
 * // 步骤2: 使用装饰器标记服务
 * @Injectable()
 * @EventHandler({ event: 'user.created' })
 * class UserCreatedHandler {
 *   handle(data: any) {
 *     console.log('用户创建事件:', data);
 *   }
 * }
 *
 * @Injectable()
 * @EventHandler({ event: 'user.deleted' })
 * class UserDeletedHandler {
 *   handle(data: any) {
 *     console.log('用户删除事件:', data);
 *   }
 * }
 *
 * // 步骤3: 在模块初始化时发现所有事件处理器
 * @Module({
 *   imports: [DiscoveryModule],
 *   providers: [UserCreatedHandler, UserDeletedHandler, EventBus],
 * })
 * class EventModule implements OnModuleInit {
 *   constructor(private discoveryService: DiscoveryService) {}
 *
 *   onModuleInit() {
 *     // 获取所有带有 @EventHandler 装饰器的 providers
 *     const handlers = this.discoveryService.getProviders({
 *       metadataKey: EventHandler.KEY,
 *     });
 *
 *     handlers.forEach(wrapper => {
 *       const metadata = this.discoveryService.getMetadataByDecorator(
 *         EventHandler,
 *         wrapper,
 *       );
 *       console.log(`注册事件处理器: ${metadata.event}`);
 *     });
 *   }
 * }
 * ```
 *
 * @publicApi
 */
export class DiscoverableMetaHostCollection {
  /**
   * 类引用到元数据键的映射表
   *
   * 存储装饰器目标类与其对应元数据键之间的关系。
   * 当使用 DiscoveryService.createDecorator() 创建的装饰器应用到类上时，
   * 会在此 Map 中添加一条记录。
   *
   * @example 映射关系示意
   * ```
   * metaHostLinks: Map {
   *   MyService => 'abc123',      // MyService 类对应元数据键 'abc123'
   *   AnotherService => 'xyz789', // AnotherService 类对应元数据键 'xyz789'
   * }
   * ```
   */
  public static readonly metaHostLinks = new Map<Type | Function, string>();

  /**
   * 按元数据键存储的 providers 集合（使用 WeakMap 按模块容器隔离）
   *
   * 使用 WeakMap 的原因：
   * 1. 当模块容器被销毁时，相关数据会自动被垃圾回收
   * 2. 支持同一进程中运行多个 NestJS 应用实例
   *
   * @example 数据结构示意
   * ```
   * providersByMetaKey: WeakMap {
   *   ModulesContainer1 => Map {
   *     'metaKey1' => Set { InstanceWrapper1, InstanceWrapper2 },
   *     'metaKey2' => Set { InstanceWrapper3 },
   *   },
   *   ModulesContainer2 => Map { ... },
   * }
   * ```
   */
  private static readonly providersByMetaKey = new WeakMap<
    ModulesContainer,
    Map<string, Set<InstanceWrapper>>
  >();

  /**
   * 按元数据键存储的 controllers 集合（使用 WeakMap 按模块容器隔离）
   *
   * 结构与 providersByMetaKey 相同，但专门用于存储 controllers。
   *
   * @example 数据结构示意
   * ```
   * controllersByMetaKey: WeakMap {
   *   ModulesContainer1 => Map {
   *     'metaKey1' => Set { ControllerWrapper1 },
   *     'metaKey2' => Set { ControllerWrapper2, ControllerWrapper3 },
   *   },
   * }
   * ```
   */
  private static readonly controllersByMetaKey = new WeakMap<
    ModulesContainer,
    Map<string, Set<InstanceWrapper>>
  >();

  /**
   * 添加类与元数据键之间的链接关系
   *
   * 当装饰器应用到类上时调用此方法，建立类引用与元数据键的映射。
   * 这使得后续可以通过实例的类引用查找其对应的元数据键。
   *
   * @param target - 被装饰的类引用
   * @param metadataKey - 装饰器的元数据键（通常是 uid 生成的唯一标识符）
   *
   * @example
   * ```typescript
   * // 内部调用示例（通常由 DiscoveryService.createDecorator 自动处理）
   * @Injectable()
   * class MyService {}
   *
   * DiscoverableMetaHostCollection.addClassMetaHostLink(MyService, 'unique-meta-key');
   * ```
   */
  public static addClassMetaHostLink(
    target: Type | Function,
    metadataKey: string,
  ) {
    this.metaHostLinks.set(target, metadataKey);
  }

  /**
   * 检查并注册 provider 实例包装器
   *
   * 当 NestJS 依赖注入容器创建 provider 实例时调用此方法。
   * 如果该 provider 的类具有关联的元数据键，则将其添加到对应的集合中。
   *
   * @param hostContainerRef - 模块容器引用，用于隔离不同应用实例的数据
   * @param instanceWrapper - provider 的实例包装器
   *
   * @example 工作流程
   * ```typescript
   * // NestJS 容器内部在创建 provider 时会调用:
   * DiscoverableMetaHostCollection.inspectProvider(modulesContainer, providerWrapper);
   *
   * // 如果 provider 类有注册的元数据键，它会被添加到 providersByMetaKey 中
   * ```
   */
  public static inspectProvider(
    hostContainerRef: ModulesContainer,
    instanceWrapper: InstanceWrapper,
  ) {
    return this.inspectInstanceWrapper(
      hostContainerRef,
      instanceWrapper,
      this.providersByMetaKey,
    );
  }

  /**
   * 检查并注册 controller 实例包装器
   *
   * 当 NestJS 依赖注入容器创建 controller 实例时调用此方法。
   * 如果该 controller 的类具有关联的元数据键，则将其添加到对应的集合中。
   *
   * @param hostContainerRef - 模块容器引用，用于隔离不同应用实例的数据
   * @param instanceWrapper - controller 的实例包装器
   *
   * @example 工作流程
   * ```typescript
   * // NestJS 容器内部在创建 controller 时会调用:
   * DiscoverableMetaHostCollection.inspectController(modulesContainer, controllerWrapper);
   * ```
   */
  public static inspectController(
    hostContainerRef: ModulesContainer,
    instanceWrapper: InstanceWrapper,
  ) {
    return this.inspectInstanceWrapper(
      hostContainerRef,
      instanceWrapper,
      this.controllersByMetaKey,
    );
  }

  /**
   * 按元数据键插入实例包装器到集合中
   *
   * 这是一个辅助方法，用于将实例包装器添加到指定元数据键对应的 Set 中。
   * 如果该元数据键尚不存在，则创建新的 Set。
   *
   * @param metaKey - 元数据键
   * @param instanceWrapper - 要添加的实例包装器
   * @param collection - 目标集合（providers 或 controllers 的 Map）
   *
   * @example
   * ```typescript
   * const collection = new Map<string, Set<InstanceWrapper>>();
   * DiscoverableMetaHostCollection.insertByMetaKey(
   *   'myMetaKey',
   *   myInstanceWrapper,
   *   collection,
   * );
   * // collection 现在包含: { 'myMetaKey' => Set { myInstanceWrapper } }
   * ```
   */
  public static insertByMetaKey(
    metaKey: string,
    instanceWrapper: InstanceWrapper,
    collection: Map<string, Set<InstanceWrapper>>,
  ) {
    if (collection.has(metaKey)) {
      const wrappers = collection.get(metaKey)!;
      wrappers.add(instanceWrapper);
    } else {
      const wrappers = new Set<InstanceWrapper>();
      wrappers.add(instanceWrapper);
      collection.set(metaKey, wrappers);
    }
  }

  /**
   * 根据元数据键获取所有匹配的 providers
   *
   * @param hostContainerRef - 模块容器引用
   * @param metaKey - 要查找的元数据键
   * @returns 匹配的 provider 实例包装器集合，如果没有匹配则返回空 Set
   *
   * @example
   * ```typescript
   * // 获取所有带有特定元数据键的 providers
   * const providers = DiscoverableMetaHostCollection.getProvidersByMetaKey(
   *   modulesContainer,
   *   'scheduler-meta-key',
   * );
   *
   * providers.forEach(wrapper => {
   *   console.log('发现调度器 provider:', wrapper.name);
   * });
   * ```
   */
  public static getProvidersByMetaKey(
    hostContainerRef: ModulesContainer,
    metaKey: string,
  ): Set<InstanceWrapper> {
    const wrappersByMetaKey = this.providersByMetaKey.get(hostContainerRef);
    return wrappersByMetaKey?.get(metaKey) ?? new Set<InstanceWrapper>();
  }

  /**
   * 根据元数据键获取所有匹配的 controllers
   *
   * @param hostContainerRef - 模块容器引用
   * @param metaKey - 要查找的元数据键
   * @returns 匹配的 controller 实例包装器集合，如果没有匹配则返回空 Set
   *
   * @example
   * ```typescript
   * // 获取所有带有特定元数据键的 controllers
   * const controllers = DiscoverableMetaHostCollection.getControllersByMetaKey(
   *   modulesContainer,
   *   'api-version-v2',
   * );
   *
   * controllers.forEach(wrapper => {
   *   console.log('V2 API controller:', wrapper.name);
   * });
   * ```
   */
  public static getControllersByMetaKey(
    hostContainerRef: ModulesContainer,
    metaKey: string,
  ): Set<InstanceWrapper> {
    const wrappersByMetaKey = this.controllersByMetaKey.get(hostContainerRef);
    return wrappersByMetaKey?.get(metaKey) ?? new Set<InstanceWrapper>();
  }

  /**
   * 检查实例包装器并将其添加到对应的集合中（内部方法）
   *
   * 这是 inspectProvider 和 inspectController 的共享实现。
   * 它会查找实例包装器对应类的元数据键，如果找到则将其添加到集合中。
   *
   * @param hostContainerRef - 模块容器引用
   * @param instanceWrapper - 要检查的实例包装器
   * @param wrapperByMetaKeyMap - 目标 WeakMap（providers 或 controllers）
   */
  private static inspectInstanceWrapper(
    hostContainerRef: ModulesContainer,
    instanceWrapper: InstanceWrapper,
    wrapperByMetaKeyMap: WeakMap<
      ModulesContainer,
      Map<string, Set<InstanceWrapper>>
    >,
  ) {
    const metaKey =
      DiscoverableMetaHostCollection.getMetaKeyByInstanceWrapper(
        instanceWrapper,
      );
    if (!metaKey) {
      return;
    }

    let collection: Map<string, Set<InstanceWrapper>>;
    if (wrapperByMetaKeyMap.has(hostContainerRef)) {
      collection = wrapperByMetaKeyMap.get(hostContainerRef)!;
    } else {
      collection = new Map<string, Set<InstanceWrapper>>();
      wrapperByMetaKeyMap.set(hostContainerRef, collection);
    }
    this.insertByMetaKey(metaKey, instanceWrapper, collection);
  }

  /**
   * 根据实例包装器获取其对应的元数据键（内部方法）
   *
   * 此方法处理了多种 provider 定义方式：
   *
   * 1. **普通类 provider** - 使用 instanceWrapper.metatype 获取类引用
   * 2. **useValue provider** - metatype 为 null，使用 instance.constructor
   * 3. **useFactory provider** - metatype 是工厂函数，使用 instance.constructor
   *
   * @param instanceWrapper - 实例包装器
   * @returns 对应的元数据键，如果没有则返回 undefined
   *
   * @example 不同 provider 类型的处理
   * ```typescript
   * // 1. 普通类 provider
   * @Injectable()
   * @MyDecorator()
   * class MyService {}
   * // metatype = MyService，直接从 metaHostLinks 查找
   *
   * // 2. useValue provider
   * {
   *   provide: MY_TOKEN,
   *   useValue: new MyClass(),
   * }
   * // metatype = null，使用 instance.constructor
   *
   * // 3. useFactory provider
   * {
   *   provide: MY_TOKEN,
   *   useFactory: () => new MyClass(),
   *   inject: [SomeDep],
   * }
   * // metatype = 工厂函数，使用 instance.constructor
   * ```
   */
  private static getMetaKeyByInstanceWrapper(
    instanceWrapper: InstanceWrapper<any>,
  ) {
    return this.metaHostLinks.get(
      // 注意：关于下面的三元表达式
      // - 条件 `!wrapper.metatype` 是必需的，因为当使用 `useValue` 时
      //   `wrapper.metatype` 的值将为 `null`
      // - 条件 `wrapper.inject` 是必需的，因为当使用 `useFactory` 时
      //   `wrapper.metatype` 的值将是提供的工厂函数
      // 对于这两种情况，我们应该使用 `wrapper.instance.constructor`
      // 而不是 `wrapper.metatype` 来正确解析处理器的类
      // 但由于调用 `wrapper.instance` 可能会降低整体性能，
      // 我们必须尽可能延迟这个调用
      instanceWrapper.metatype || instanceWrapper.inject
        ? (instanceWrapper.instance?.constructor ?? instanceWrapper.metatype)
        : instanceWrapper.metatype,
    );
  }
}
