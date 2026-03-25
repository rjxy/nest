/**
 * 实例包装器模块
 *
 * InstanceWrapper 是 NestJS 依赖注入系统中最核心的数据结构之一。
 * 它包装了提供者的元数据、实例和生命周期信息。
 *
 * 核心概念：
 * - 作用域（Scope）：DEFAULT（单例）、REQUEST（请求）、TRANSIENT（瞬态）
 * - 上下文（Context）：用于区分不同请求或作用域的实例
 * - 依赖树：用于分析和优化依赖解析
 *
 * @example
 * ```typescript
 * // 创建实例包装器
 * const wrapper = new InstanceWrapper({
 *   name: 'UserService',
 *   metatype: UserService,
 *   scope: Scope.DEFAULT,
 *   host: userModule
 * });
 *
 * // 获取实例
 * const instance = wrapper.instance;
 *
 * // 按上下文获取实例
 * const contextId = ContextIdFactory.create();
 * const requestScopedInstance = wrapper.getInstanceByContextId(contextId);
 * ```
 *
 * @module
 */

import { Logger, LoggerService, Provider, Scope, Type } from '@nestjs/common';
import { EnhancerSubtype } from '@nestjs/common/constants';
import { FactoryProvider, InjectionToken } from '@nestjs/common/interfaces';
import { clc } from '@nestjs/common/utils/cli-colors.util';
import { randomStringGenerator } from '@nestjs/common/utils/random-string-generator.util';
import {
  isNil,
  isString,
  isUndefined,
} from '@nestjs/common/utils/shared.utils';
import { iterate } from 'iterare';
import { UuidFactory } from '../inspector/uuid-factory';
import { STATIC_CONTEXT } from './constants';
import {
  isClassProvider,
  isFactoryProvider,
  isValueProvider,
} from './helpers/provider-classifier';
import { Module } from './module';
import { SettlementSignal } from './settlement-signal';

/**
 * 实例元数据缓存符号
 * 用于存储依赖、属性、增强器等元数据
 */
export const INSTANCE_METADATA_SYMBOL = Symbol.for('instance_metadata:cache');

/**
 * 实例 ID 符号
 * 用于存储实例的唯一标识符
 */
export const INSTANCE_ID_SYMBOL = Symbol.for('instance_metadata:id');

/**
 * 宿主组件信息接口
 *
 * 提供组件的令牌和持久化信息，用于上下文 ID 的父级解析
 */
export interface HostComponentInfo {
  /** 注入令牌（类引用或字符串） */
  token: InjectionToken;
  /** 依赖子树是否持久化 */
  isTreeDurable: boolean;
}

/**
 * 上下文 ID 接口
 *
 * 用于标识特定的请求或作用域上下文
 *
 * @example
 * ```typescript
 * // 创建新的上下文 ID
 * const contextId = ContextIdFactory.create();
 *
 * // 带载荷的上下文 ID（用于持久化上下文）
 * const durableContextId = ContextIdFactory.create();
 * durableContextId.payload = { tenantId: 'tenant-1' };
 *
 * // 带父级解析器的上下文 ID
 * const contextIdWithParent: ContextId = {
 *   id: 1,
 *   getParent: (info) => {
 *     if (info.isTreeDurable) {
 *       return this; // 返回自身作为持久化上下文
 *     }
 *     return STATIC_CONTEXT; // 否则使用静态上下文
 *   }
 * };
 * ```
 */
export interface ContextId {
  /** 上下文的唯一数字标识符 */
  readonly id: number;
  /** 可选的载荷数据 */
  payload?: unknown;
  /** 可选的父级上下文解析函数 */
  getParent?(info: HostComponentInfo): ContextId;
}

/**
 * 上下文实例接口
 *
 * 存储特定上下文中的实例及其状态
 */
export interface InstancePerContext<T> {
  /** 实例对象 */
  instance: T;
  /** 是否已解析完成 */
  isResolved?: boolean;
  /** 是否正在解析中 */
  isPending?: boolean;
  /** 完成 Promise（用于等待异步解析） */
  donePromise?: Promise<unknown>;
  /** 构造函数是否已调用 */
  isConstructorCalled?: boolean;
}

/**
 * 属性元数据接口
 *
 * 存储属性注入的元数据
 */
export interface PropertyMetadata {
  /** 属性键 */
  key: symbol | string;
  /** 属性对应的实例包装器 */
  wrapper: InstanceWrapper;
}

/**
 * 实例元数据存储接口
 * @internal
 */
interface InstanceMetadataStore {
  /** 构造函数依赖 */
  dependencies?: InstanceWrapper[];
  /** 属性依赖 */
  properties?: PropertyMetadata[];
  /** 增强器（守卫、拦截器等） */
  enhancers?: InstanceWrapper[];
}

/**
 * 实例包装器类
 *
 * 核心类：封装提供者的所有信息，包括元类型、实例、作用域和依赖关系。
 *
 * 主要功能：
 * - 存储和管理不同上下文中的实例
 * - 跟踪依赖关系用于优化
 * - 支持单例、请求、瞬态三种作用域
 * - 处理循环依赖和前向引用
 *
 * @template T - 实例类型
 *
 * @example
 * ```typescript
 * // 单例提供者
 * const singletonWrapper = new InstanceWrapper({
 *   name: 'ConfigService',
 *   metatype: ConfigService,
 *   scope: Scope.DEFAULT
 * });
 *
 * // 请求作用域提供者
 * const requestWrapper = new InstanceWrapper({
 *   name: 'RequestContext',
 *   metatype: RequestContext,
 *   scope: Scope.REQUEST
 * });
 *
 * // 瞬态提供者
 * const transientWrapper = new InstanceWrapper({
 *   name: 'Logger',
 *   metatype: Logger,
 *   scope: Scope.TRANSIENT
 * });
 *
 * // 工厂提供者
 * const factoryWrapper = new InstanceWrapper({
 *   name: 'DATABASE_CONNECTION',
 *   metatype: createConnection,
 *   inject: [ConfigService]
 * });
 * ```
 */
export class InstanceWrapper<T = any> {
  /** 提供者名称 */
  public readonly name: any;
  /** 注入令牌 */
  public readonly token: InjectionToken;
  /** 是否为异步提供者 */
  public readonly async?: boolean;
  /** 宿主模块 */
  public readonly host?: Module;
  /** 是否为别名 */
  public readonly isAlias: boolean = false;
  /** 增强器子类型 */
  public readonly subtype?: EnhancerSubtype;
  /** 作用域 */
  public scope?: Scope = Scope.DEFAULT;
  /** 元类型（类或工厂函数） */
  public metatype: Type<T> | Function | null;
  /** 工厂依赖注入数组 */
  public inject?: FactoryProvider['inject'] | null;
  /** 是否为前向引用 */
  public forwardRef?: boolean;
  /** 是否为持久化实例 */
  public durable?: boolean;
  /** 初始化耗时（毫秒） */
  public initTime?: number;
  /** 结算信号（用于异步实例化） */
  public settlementSignal?: SettlementSignal;

  /** 静态日志器 */
  private static logger: LoggerService = new Logger(InstanceWrapper.name);

  /** 上下文实例映射（使用 WeakMap 避免内存泄漏） */
  private readonly values = new WeakMap<ContextId, InstancePerContext<T>>();
  /** 实例元数据存储 */
  private readonly [INSTANCE_METADATA_SYMBOL]: InstanceMetadataStore = {};
  /** 实例唯一 ID */
  private readonly [INSTANCE_ID_SYMBOL]: string;
  /** 瞬态实例映射（按请求者 ID 分组） */
  private transientMap?:
    | Map<string, WeakMap<ContextId, InstancePerContext<T>>>
    | undefined;
  /** 依赖树是否静态（缓存） */
  private isTreeStatic: boolean | undefined;
  /** 依赖树是否持久化（缓存） */
  private isTreeDurable: boolean | undefined;
  /** 根请求者引用（用于嵌套瞬态依赖） */
  private rootInquirer: InstanceWrapper | undefined;

  /**
   * 构造函数
   *
   * @param metadata - 实例包装器元数据
   */
  constructor(
    metadata: Partial<InstanceWrapper<T>> & Partial<InstancePerContext<T>> = {},
  ) {
    this.initialize(metadata);
    this[INSTANCE_ID_SYMBOL] =
      metadata[INSTANCE_ID_SYMBOL] ?? this.generateUuid();
  }

  /**
   * 获取实例 ID
   */
  get id(): string {
    return this[INSTANCE_ID_SYMBOL];
  }

  /**
   * 设置静态上下文实例
   */
  set instance(value: T) {
    this.values.set(STATIC_CONTEXT, { instance: value });
  }

  /**
   * 获取静态上下文实例
   */
  get instance(): T {
    const instancePerContext = this.getInstanceByContextId(STATIC_CONTEXT);
    return instancePerContext.instance;
  }

  /**
   * 判断是否不是元类型（值提供者或工厂提供者）
   */
  get isNotMetatype(): boolean {
    return !this.metatype || this.isFactory;
  }

  /**
   * 判断是否为工厂提供者
   */
  get isFactory(): boolean {
    return !!this.metatype && !isNil(this.inject);
  }

  /**
   * 判断是否为瞬态作用域
   */
  get isTransient(): boolean {
    return this.scope === Scope.TRANSIENT;
  }

  /**
   * 按上下文 ID 获取实例
   *
   * @param contextId - 上下文 ID
   * @param inquirerId - 请求者 ID（瞬态作用域使用）
   * @returns 上下文实例
   *
   * @example
   * ```typescript
   * // 获取静态上下文实例
   * const instance = wrapper.getInstanceByContextId(STATIC_CONTEXT);
   *
   * // 获取请求上下文实例
   * const requestInstance = wrapper.getInstanceByContextId(contextId);
   *
   * // 获取瞬态实例（需要请求者 ID）
   * const transientInstance = wrapper.getInstanceByContextId(contextId, inquirerId);
   * ```
   */
  public getInstanceByContextId(
    contextId: ContextId,
    inquirerId?: string,
  ): InstancePerContext<T> {
    // 瞬态作用域需要按请求者 ID 隔离
    if (this.scope === Scope.TRANSIENT && inquirerId) {
      return this.getInstanceByInquirerId(contextId, inquirerId);
    }

    const instancePerContext = this.values.get(contextId);
    return instancePerContext
      ? instancePerContext
      : contextId !== STATIC_CONTEXT
        ? this.cloneStaticInstance(contextId)
        : {
            instance: null as T,
            isResolved: true,
            isPending: false,
          };
  }

  /**
   * 按请求者 ID 获取瞬态实例
   *
   * @param contextId - 上下文 ID
   * @param inquirerId - 请求者 ID
   * @returns 上下文实例
   */
  public getInstanceByInquirerId(
    contextId: ContextId,
    inquirerId: string,
  ): InstancePerContext<T> {
    let collectionPerContext = this.transientMap!.get(inquirerId);
    if (!collectionPerContext) {
      collectionPerContext = new WeakMap();
      this.transientMap!.set(inquirerId, collectionPerContext);
    }
    const instancePerContext = collectionPerContext.get(contextId);
    return instancePerContext
      ? instancePerContext
      : this.cloneTransientInstance(contextId, inquirerId);
  }

  /**
   * 按上下文 ID 设置实例
   *
   * @param contextId - 上下文 ID
   * @param value - 上下文实例
   * @param inquirerId - 请求者 ID（瞬态作用域使用）
   */
  public setInstanceByContextId(
    contextId: ContextId,
    value: InstancePerContext<T>,
    inquirerId?: string,
  ) {
    if (this.scope === Scope.TRANSIENT && inquirerId) {
      return this.setInstanceByInquirerId(contextId, inquirerId, value);
    }
    this.values.set(contextId, value);
  }

  /**
   * 按请求者 ID 设置瞬态实例
   *
   * @param contextId - 上下文 ID
   * @param inquirerId - 请求者 ID
   * @param value - 上下文实例
   */
  public setInstanceByInquirerId(
    contextId: ContextId,
    inquirerId: string,
    value: InstancePerContext<T>,
  ) {
    let collection = this.transientMap!.get(inquirerId);
    if (!collection) {
      collection = new WeakMap();
      this.transientMap!.set(inquirerId, collection);
    }
    collection.set(contextId, value);
  }

  /**
   * 按上下文 ID 移除实例
   *
   * @param contextId - 上下文 ID
   * @param inquirerId - 请求者 ID
   */
  public removeInstanceByContextId(contextId: ContextId, inquirerId?: string) {
    if (this.scope === Scope.TRANSIENT && inquirerId) {
      return this.removeInstanceByInquirerId(contextId, inquirerId);
    }
    this.values.delete(contextId);
  }

  /**
   * 按请求者 ID 移除瞬态实例
   *
   * @param contextId - 上下文 ID
   * @param inquirerId - 请求者 ID
   */
  public removeInstanceByInquirerId(contextId: ContextId, inquirerId: string) {
    const collection = this.transientMap!.get(inquirerId);
    if (!collection) {
      return;
    }
    collection.delete(contextId);
  }

  /**
   * 添加构造函数依赖元数据
   *
   * @param index - 参数索引
   * @param wrapper - 依赖的实例包装器
   */
  public addCtorMetadata(index: number, wrapper: InstanceWrapper) {
    if (!this[INSTANCE_METADATA_SYMBOL].dependencies) {
      this[INSTANCE_METADATA_SYMBOL].dependencies = [];
    }
    this[INSTANCE_METADATA_SYMBOL].dependencies[index] = wrapper;
  }

  /**
   * 获取构造函数依赖元数据
   *
   * @returns 依赖实例包装器数组
   */
  public getCtorMetadata(): InstanceWrapper[] {
    return this[INSTANCE_METADATA_SYMBOL].dependencies!;
  }

  /**
   * 添加属性依赖元数据
   *
   * @param key - 属性键
   * @param wrapper - 依赖的实例包装器
   */
  public addPropertiesMetadata(key: symbol | string, wrapper: InstanceWrapper) {
    if (!this[INSTANCE_METADATA_SYMBOL].properties) {
      this[INSTANCE_METADATA_SYMBOL].properties = [];
    }
    this[INSTANCE_METADATA_SYMBOL].properties.push({
      key,
      wrapper,
    });
  }

  /**
   * 获取属性依赖元数据
   *
   * @returns 属性元数据数组
   */
  public getPropertiesMetadata(): PropertyMetadata[] {
    return this[INSTANCE_METADATA_SYMBOL].properties!;
  }

  /**
   * 添加增强器元数据
   *
   * @param wrapper - 增强器的实例包装器
   */
  public addEnhancerMetadata(wrapper: InstanceWrapper) {
    if (!this[INSTANCE_METADATA_SYMBOL].enhancers) {
      this[INSTANCE_METADATA_SYMBOL].enhancers = [];
    }
    this[INSTANCE_METADATA_SYMBOL].enhancers.push(wrapper);
  }

  /**
   * 获取增强器元数据
   *
   * @returns 增强器实例包装器数组
   */
  public getEnhancersMetadata(): InstanceWrapper[] {
    return this[INSTANCE_METADATA_SYMBOL].enhancers!;
  }

  /**
   * 判断依赖树是否持久化
   *
   * 持久化的依赖树意味着实例可以跨请求复用。
   *
   * @param lookupRegistry - 已检查的包装器 ID 数组（防止循环）
   * @returns 是否持久化
   */
  public isDependencyTreeDurable(lookupRegistry: string[] = []): boolean {
    if (!isUndefined(this.isTreeDurable)) {
      return this.isTreeDurable;
    }
    if (this.scope === Scope.REQUEST) {
      this.isTreeDurable = this.durable === undefined ? false : this.durable;
      if (this.isTreeDurable) {
        this.printIntrospectedAsDurable();
      }
      return this.isTreeDurable;
    }
    const isStatic = this.isDependencyTreeStatic();
    if (isStatic) {
      return false;
    }

    const isTreeNonDurable = this.introspectDepsAttribute(
      (collection, registry) =>
        collection.some(
          (item: InstanceWrapper) =>
            !item.isDependencyTreeStatic() &&
            !item.isDependencyTreeDurable(registry),
        ),
      lookupRegistry,
    );
    this.isTreeDurable = !isTreeNonDurable;
    if (this.isTreeDurable) {
      this.printIntrospectedAsDurable();
    }
    return this.isTreeDurable;
  }

  /**
   * 内省依赖属性
   *
   * 遍历依赖、属性和增强器，应用回调函数。
   *
   * @param callback - 回调函数
   * @param lookupRegistry - 已检查的包装器 ID 数组
   * @returns 回调结果
   */
  public introspectDepsAttribute(
    callback: (
      collection: InstanceWrapper[],
      lookupRegistry: string[],
    ) => boolean,
    lookupRegistry: string[] = [],
  ): boolean {
    // 防止循环检查
    if (lookupRegistry.includes(this[INSTANCE_ID_SYMBOL])) {
      return false;
    }
    lookupRegistry = lookupRegistry.concat(this[INSTANCE_ID_SYMBOL]);

    const { dependencies, properties, enhancers } =
      this[INSTANCE_METADATA_SYMBOL];

    let introspectionResult = dependencies
      ? callback(dependencies, lookupRegistry)
      : false;

    if (introspectionResult || !(properties || enhancers)) {
      return introspectionResult;
    }
    introspectionResult = properties
      ? callback(
          properties.map(item => item.wrapper),
          lookupRegistry,
        )
      : false;
    if (introspectionResult || !enhancers) {
      return introspectionResult;
    }
    return enhancers ? callback(enhancers, lookupRegistry) : false;
  }

  /**
   * 判断依赖树是否静态
   *
   * 静态依赖树意味着所有依赖都是单例。
   * 这是一个重要的优化：静态依赖树的实例可以直接重用。
   *
   * @param lookupRegistry - 已检查的包装器 ID 数组
   * @returns 是否静态
   *
   * @example
   * ```typescript
   * // 静态依赖树示例
   * @Injectable()
   * class ServiceA {} // Scope.DEFAULT
   *
   * @Injectable()
   * class ServiceB {
   *   constructor(private a: ServiceA) {} // 依赖也是单例
   * }
   * // ServiceB.isDependencyTreeStatic() === true
   *
   * // 非静态依赖树示例
   * @Injectable({ scope: Scope.REQUEST })
   * class RequestService {}
   *
   * @Injectable()
   * class ServiceC {
   *   constructor(private req: RequestService) {} // 依赖是请求作用域
   * }
   * // ServiceC.isDependencyTreeStatic() === false
   * ```
   */
  public isDependencyTreeStatic(lookupRegistry: string[] = []): boolean {
    // 使用缓存
    if (!isUndefined(this.isTreeStatic)) {
      return this.isTreeStatic;
    }

    // 请求作用域的依赖树一定不是静态的
    if (this.scope === Scope.REQUEST) {
      this.isTreeStatic = false;
      this.printIntrospectedAsRequestScoped();
      return this.isTreeStatic;
    }

    // 检查所有依赖
    this.isTreeStatic = !this.introspectDepsAttribute(
      (collection, registry) =>
        collection.some(
          (item: InstanceWrapper) => !item.isDependencyTreeStatic(registry),
        ),
      lookupRegistry,
    );

    if (!this.isTreeStatic) {
      this.printIntrospectedAsRequestScoped();
    }
    return this.isTreeStatic;
  }

  /**
   * 克隆静态实例到新上下文
   *
   * @param contextId - 目标上下文 ID
   * @returns 上下文实例
   */
  public cloneStaticInstance(contextId: ContextId): InstancePerContext<T> {
    const staticInstance = this.getInstanceByContextId(STATIC_CONTEXT);

    // 如果依赖树是静态的，直接返回静态实例
    if (this.isDependencyTreeStatic()) {
      return staticInstance;
    }

    // 否则创建新的上下文实例
    const instancePerContext: InstancePerContext<T> = {
      ...staticInstance,
      instance: undefined!,
      isResolved: false,
      isPending: false,
    };

    // 如果是类，创建原型
    if (this.isNewable()) {
      instancePerContext.instance = Object.create(this.metatype!.prototype);
    }
    this.setInstanceByContextId(contextId, instancePerContext);
    return instancePerContext;
  }

  /**
   * 克隆瞬态实例
   *
   * @param contextId - 上下文 ID
   * @param inquirerId - 请求者 ID
   * @returns 上下文实例
   */
  public cloneTransientInstance(
    contextId: ContextId,
    inquirerId: string,
  ): InstancePerContext<T> {
    const staticInstance = this.getInstanceByContextId(STATIC_CONTEXT);
    const instancePerContext: InstancePerContext<T> = {
      ...staticInstance,
      instance: undefined!,
      isResolved: false,
      isPending: false,
    };
    if (this.isNewable()) {
      instancePerContext.instance = Object.create(this.metatype!.prototype);
    }
    this.setInstanceByInquirerId(contextId, inquirerId, instancePerContext);
    return instancePerContext;
  }

  /**
   * 创建原型
   *
   * 用于处理循环依赖，先创建空原型再填充。
   *
   * @param contextId - 上下文 ID
   * @returns 原型对象或 undefined
   */
  public createPrototype(contextId: ContextId) {
    const host = this.getInstanceByContextId(contextId);
    if (!this.isNewable() || host.isResolved) {
      return;
    }
    return Object.create(this.metatype!.prototype);
  }

  /**
   * 判断是否在请求作用域中
   *
   * @param contextId - 上下文 ID
   * @param inquirer - 请求者包装器
   * @returns 是否在请求作用域中
   */
  public isInRequestScope(
    contextId: ContextId,
    inquirer?: InstanceWrapper,
  ): boolean {
    const isDependencyTreeStatic = this.isDependencyTreeStatic();

    return (
      !isDependencyTreeStatic &&
      contextId !== STATIC_CONTEXT &&
      (!this.isTransient || (this.isTransient && !!inquirer))
    );
  }

  /**
   * 判断是否为延迟瞬态
   *
   * 延迟瞬态：静态依赖树的瞬态实例，被请求作用域的组件请求
   *
   * @param contextId - 上下文 ID
   * @param inquirer - 请求者包装器
   * @returns 是否为延迟瞬态
   */
  public isLazyTransient(
    contextId: ContextId,
    inquirer: InstanceWrapper | undefined,
  ): boolean {
    const isInquirerRequestScoped = !!(
      inquirer && !inquirer.isDependencyTreeStatic()
    );

    return (
      this.isDependencyTreeStatic() &&
      contextId !== STATIC_CONTEXT &&
      this.isTransient &&
      isInquirerRequestScoped
    );
  }

  /**
   * 判断是否被显式请求
   *
   * @param contextId - 上下文 ID
   * @param inquirer - 请求者包装器
   * @returns 是否被显式请求
   */
  public isExplicitlyRequested(
    contextId: ContextId,
    inquirer?: InstanceWrapper,
  ): boolean {
    const isSelfRequested = inquirer === this;
    return (
      this.isDependencyTreeStatic() &&
      contextId !== STATIC_CONTEXT &&
      (isSelfRequested || !!(inquirer && inquirer.scope === Scope.TRANSIENT))
    );
  }

  /**
   * 判断是否为静态实例
   *
   * @param contextId - 上下文 ID
   * @param inquirer - 请求者包装器
   * @returns 是否为静态实例
   */
  public isStatic(
    contextId: ContextId,
    inquirer: InstanceWrapper | undefined,
  ): boolean {
    if (!this.isDependencyTreeStatic() || contextId !== STATIC_CONTEXT) {
      return false;
    }

    // 非瞬态提供者在静态上下文中
    if (!this.isTransient) {
      return true;
    }

    const isInquirerRequestScoped =
      inquirer && !inquirer.isDependencyTreeStatic();
    const isStaticTransient = this.isTransient && !isInquirerRequestScoped;
    const rootInquirer = inquirer?.getRootInquirer();

    // 瞬态提供者被非瞬态请求（如 DEFAULT -> TRANSIENT）
    if (isStaticTransient && inquirer && !inquirer.isTransient) {
      return true;
    }

    // 嵌套瞬态，根请求者为非瞬态（如 DEFAULT -> TRANSIENT -> TRANSIENT）
    if (isStaticTransient && rootInquirer && !rootInquirer.isTransient) {
      return true;
    }

    // 嵌套瞬态，初始实例化时（rootInquirer 尚未设置）
    if (isStaticTransient && inquirer?.isTransient && !rootInquirer) {
      return true;
    }

    return false;
  }

  /**
   * 附加根请求者
   *
   * 用于嵌套瞬态依赖的追踪
   *
   * @param inquirer - 请求者包装器
   */
  public attachRootInquirer(inquirer: InstanceWrapper) {
    if (!this.isTransient) {
      return;
    }
    this.rootInquirer = inquirer.getRootInquirer() ?? inquirer;
  }

  /**
   * 获取根请求者
   *
   * @returns 根请求者包装器或 undefined
   */
  getRootInquirer(): InstanceWrapper | undefined {
    return this.rootInquirer;
  }

  /**
   * 获取静态瞬态实例
   *
   * 获取在静态上下文中创建的所有瞬态实例。
   *
   * @returns 上下文实例数组
   */
  public getStaticTransientInstances() {
    if (!this.transientMap) {
      return [];
    }
    const instances = [...this.transientMap.values()];
    return iterate(instances)
      .map(item => item.get(STATIC_CONTEXT))
      .filter(item => {
        // 只返回构造函数已调用的实例
        return !!(item && item.isConstructorCalled);
      })
      .toArray();
  }

  /**
   * 与提供者合并
   *
   * 用于覆盖测试中的提供者。
   *
   * @param provider - 新的提供者定义
   */
  public mergeWith(provider: Provider) {
    if (isValueProvider(provider)) {
      this.metatype = null;
      this.inject = null;
      this.scope = Scope.DEFAULT;

      this.setInstanceByContextId(STATIC_CONTEXT, {
        instance: provider.useValue,
        isResolved: true,
        isPending: false,
      });
    } else if (isClassProvider(provider)) {
      this.inject = null;
      this.metatype = provider.useClass;
    } else if (isFactoryProvider(provider)) {
      this.metatype = provider.useFactory;
      this.inject = provider.inject || [];
    }
  }

  /**
   * 判断是否可 new
   *
   * @returns 是否可以使用 new 关键字实例化
   * @private
   */
  private isNewable(): boolean {
    return isNil(this.inject) && this.metatype && this.metatype.prototype;
  }

  /**
   * 初始化实例包装器
   *
   * @param metadata - 元数据
   * @private
   */
  private initialize(
    metadata: Partial<InstanceWrapper<T>> & Partial<InstancePerContext<T>>,
  ) {
    const { instance, isResolved, ...wrapperPartial } = metadata;
    Object.assign(this, wrapperPartial);

    this.setInstanceByContextId(STATIC_CONTEXT, {
      instance: instance as T,
      isResolved,
    });

    // 瞬态作用域需要初始化 transientMap
    this.scope === Scope.TRANSIENT && (this.transientMap = new Map());
  }

  /**
   * 打印被内省为请求作用域的日志
   * @private
   */
  private printIntrospectedAsRequestScoped() {
    if (!this.isDebugMode() || this.name === 'REQUEST') {
      return;
    }
    if (isString(this.name)) {
      InstanceWrapper.logger.log(
        `${clc.cyanBright(this.name)}${clc.green(
          ' 被内省为 ',
        )}${clc.magentaBright('请求作用域')}`,
      );
    }
  }

  /**
   * 打印被内省为持久化的日志
   * @private
   */
  private printIntrospectedAsDurable() {
    if (!this.isDebugMode()) {
      return;
    }
    if (isString(this.name)) {
      InstanceWrapper.logger.log(
        `${clc.cyanBright(this.name)}${clc.green(
          ' 被内省为 ',
        )}${clc.magentaBright('持久化')}`,
      );
    }
  }

  /**
   * 判断是否为调试模式
   * @private
   */
  private isDebugMode(): boolean {
    return !!process.env.NEST_DEBUG;
  }

  /**
   * 生成 UUID
   * @private
   */
  private generateUuid(): string {
    let key = this.name?.toString() ?? this.token?.toString();
    key += this.host?.name ?? '';

    return key ? UuidFactory.get(key) : randomStringGenerator();
  }
}
