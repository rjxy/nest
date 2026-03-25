/**
 * 注入器模块
 *
 * 这是 NestJS 依赖注入系统的核心实现。Injector 负责解析依赖关系、
 * 实例化类、注入依赖，是整个 IoC 容器的心脏。
 *
 * 核心功能：
 * - 构造器注入：解析并注入构造函数参数
 * - 属性注入：解析并注入使用 @Inject() 装饰的属性
 * - 依赖查找：在模块树中查找依赖的提供者
 * - 生命周期管理：处理不同作用域（单例、请求、瞬态）的实例创建
 *
 * 依赖解析流程：
 * 1. 获取构造函数参数类型（通过 TypeScript 元数据）
 * 2. 对每个参数，在当前模块的 providers 中查找
 * 3. 如果未找到，递归在导入的模块中查找
 * 4. 解析所有依赖后，实例化目标类
 * 5. 注入属性依赖
 *
 * @example
 * ```typescript
 * // Injector 的基本使用（通常由框架自动调用）
 * const injector = new Injector();
 *
 * // 加载提供者
 * await injector.loadProvider(
 *   userServiceWrapper,
 *   userModule,
 *   STATIC_CONTEXT
 * );
 *
 * // 加载控制器
 * await injector.loadController(
 *   userControllerWrapper,
 *   userModule
 * );
 *
 * // 按上下文加载（用于请求作用域）
 * const contextId = ContextIdFactory.create();
 * const instance = await injector.loadPerContext(
 *   requestService,
 *   moduleRef,
 *   providers,
 *   contextId
 * );
 * ```
 *
 * @module
 */

import {
  InjectionToken,
  Logger,
  LoggerService,
  OptionalFactoryDependency,
} from '@nestjs/common';
import {
  OPTIONAL_DEPS_METADATA,
  OPTIONAL_PROPERTY_DEPS_METADATA,
  PARAMTYPES_METADATA,
  PROPERTY_DEPS_METADATA,
  SELF_DECLARED_DEPS_METADATA,
} from '@nestjs/common/constants';
import {
  Controller,
  ForwardReference,
  Injectable,
  Type,
} from '@nestjs/common/interfaces';
import { clc } from '@nestjs/common/utils/cli-colors.util';
import {
  isFunction,
  isNil,
  isObject,
  isString,
  isSymbol,
  isUndefined,
} from '@nestjs/common/utils/shared.utils';
import { iterate } from 'iterare';
import { performance } from 'perf_hooks';
import { CircularDependencyException } from '../errors/exceptions';
import { RuntimeException } from '../errors/exceptions/runtime.exception';
import { UndefinedDependencyException } from '../errors/exceptions/undefined-dependency.exception';
import { UnknownDependenciesException } from '../errors/exceptions/unknown-dependencies.exception';
import { Barrier } from '../helpers/barrier';
import { STATIC_CONTEXT } from './constants';
import { INQUIRER } from './inquirer';
import {
  ContextId,
  InstancePerContext,
  InstanceWrapper,
  PropertyMetadata,
} from './instance-wrapper';
import { Module } from './module';
import { SettlementSignal } from './settlement-signal';

/**
 * 可注入依赖的类型
 * 可以是类、字符串或 Symbol
 */
export type InjectorDependency = InjectionToken;

/**
 * 属性依赖接口
 *
 * 表示通过 @Inject() 装饰器注入的属性依赖
 *
 * @example
 * ```typescript
 * class MyService {
 *   @Inject('CONFIG')
 *   private config: ConfigType; // 这会创建一个 PropertyDependency
 * }
 *
 * // 对应的 PropertyDependency:
 * {
 *   key: 'config',
 *   name: 'CONFIG',
 *   isOptional: false
 * }
 * ```
 */
export interface PropertyDependency {
  /** 属性键名 */
  key: symbol | string;
  /** 依赖名称（注入令牌） */
  name: InjectorDependency;
  /** 是否为可选依赖 */
  isOptional?: boolean;
  /** 解析后的实例 */
  instance?: any;
}

/**
 * 注入器依赖上下文接口
 *
 * 包含依赖解析过程中的上下文信息，用于错误报告和调试
 *
 * @example
 * ```typescript
 * // 构造器参数依赖
 * const context: InjectorDependencyContext = {
 *   name: UserRepository,
 *   index: 0,
 *   dependencies: [UserRepository, ConfigService]
 * };
 *
 * // 属性依赖
 * const context: InjectorDependencyContext = {
 *   key: 'logger',
 *   name: Logger
 * };
 * ```
 */
export interface InjectorDependencyContext {
  /** 属性键名（属性注入时使用） */
  key?: string | symbol;
  /** 函数本身、函数名或注入令牌 */
  name?: Function | string | symbol;
  /** 依赖在参数数组中的索引 */
  index?: number;
  /** 依赖数组 */
  dependencies?: InjectorDependency[];
}

/**
 * 注入器类
 *
 * NestJS 依赖注入的核心实现。负责：
 * - 解析依赖关系图
 * - 实例化提供者和控制器
 * - 处理循环依赖
 * - 支持多种作用域（单例、请求、瞬态）
 *
 * @example
 * ```typescript
 * // 创建注入器
 * const injector = new Injector({
 *   preview: false, // 是否为预览模式
 *   instanceDecorator: (instance) => instance // 实例装饰器
 * });
 *
 * // 依赖解析示例
 * // 假设有以下服务：
 * @Injectable()
 * class UserRepository {
 *   constructor(private db: DatabaseService) {}
 * }
 *
 * @Injectable()
 * class UserService {
 *   constructor(private repo: UserRepository) {}
 * }
 *
 * // 注入器会按以下顺序解析：
 * // 1. 解析 UserService 的依赖 -> 需要 UserRepository
 * // 2. 解析 UserRepository 的依赖 -> 需要 DatabaseService
 * // 3. 实例化 DatabaseService
 * // 4. 实例化 UserRepository（注入 DatabaseService）
 * // 5. 实例化 UserService（注入 UserRepository）
 * ```
 */
export class Injector {
  /** 日志记录器 */
  private logger: LoggerService = new Logger('InjectorLogger');
  /** 实例装饰器函数 */
  private readonly instanceDecorator: (target: unknown) => unknown = (
    target: unknown,
  ) => target;

  /**
   * 构造函数
   *
   * @param options - 注入器选项
   * @param options.preview - 是否启用预览模式
   * @param options.instanceDecorator - 实例装饰器函数
   */
  constructor(
    private readonly options?: {
      /** 是否启用预览模式 */
      preview: boolean;
      /** 实例装饰器函数，用于在创建实例后进行额外处理 */
      instanceDecorator?: (target: unknown) => unknown;
    },
  ) {
    if (options?.instanceDecorator) {
      this.instanceDecorator = options.instanceDecorator;
    }
  }

  /**
   * 加载原型
   *
   * 在实际实例化之前创建类的原型对象。
   * 这用于处理循环依赖，允许先创建一个"空壳"对象，稍后填充依赖。
   *
   * @template T - 实例类型
   * @param wrapper - 包含令牌的实例包装器
   * @param collection - 实例包装器集合
   * @param contextId - 上下文 ID
   *
   * @example
   * ```typescript
   * injector.loadPrototype(
   *   { token: UserService },
   *   providersMap,
   *   STATIC_CONTEXT
   * );
   * ```
   */
  public loadPrototype<T>(
    { token }: InstanceWrapper<T>,
    collection: Map<InjectionToken, InstanceWrapper<T>>,
    contextId = STATIC_CONTEXT,
  ) {
    if (!collection) {
      return;
    }
    const target = collection.get(token)!;
    const instance = target.createPrototype(contextId);
    if (instance) {
      const wrapper = new InstanceWrapper({
        ...target,
        instance,
      });
      collection.set(token, wrapper);
    }
  }

  /**
   * 加载实例
   *
   * 核心方法：加载并实例化一个提供者。
   * 处理依赖解析、循环依赖检测、异步工厂等复杂场景。
   *
   * @template T - 实例类型
   * @param wrapper - 实例包装器
   * @param collection - 实例包装器集合
   * @param moduleRef - 模块引用
   * @param contextId - 上下文 ID
   * @param inquirer - 请求者包装器（用于瞬态依赖）
   *
   * @example
   * ```typescript
   * await injector.loadInstance(
   *   userServiceWrapper,
   *   moduleRef.providers,
   *   moduleRef,
   *   STATIC_CONTEXT,
   *   undefined
   * );
   * ```
   */
  public async loadInstance<T>(
    wrapper: InstanceWrapper<T>,
    collection: Map<InjectionToken, InstanceWrapper>,
    moduleRef: Module,
    contextId = STATIC_CONTEXT,
    inquirer?: InstanceWrapper,
  ) {
    const inquirerId = this.getInquirerId(inquirer);
    const instanceHost = wrapper.getInstanceByContextId(
      this.getContextId(contextId, wrapper),
      inquirerId,
    );

    // 如果实例正在创建中（处理循环依赖）
    if (instanceHost.isPending) {
      const settlementSignal = wrapper.settlementSignal;
      if (inquirer && settlementSignal?.isCycle(inquirer.id)) {
        throw new CircularDependencyException(`"${wrapper.name}"`);
      }

      return instanceHost.donePromise!.then((err?: unknown) => {
        if (err) {
          throw err;
        }
      });
    }

    // 应用结算信号（用于异步实例化完成通知）
    const settlementSignal = this.applySettlementSignal(instanceHost, wrapper);
    const token = wrapper.token || wrapper.name;

    const { inject } = wrapper;
    const targetWrapper = collection.get(token);
    if (isUndefined(targetWrapper)) {
      throw new RuntimeException();
    }
    if (instanceHost.isResolved) {
      return settlementSignal.complete();
    }

    try {
      const t0 = this.getNowTimestamp();

      // 回调函数：在所有依赖解析后执行
      const callback = async (instances: unknown[]) => {
        // 解析属性依赖
        const properties = await this.resolveProperties(
          wrapper,
          moduleRef,
          inject as InjectionToken[],
          contextId,
          wrapper,
          inquirer,
        );

        // 实例化类
        const instance = await this.instantiateClass(
          instances,
          wrapper,
          targetWrapper,
          contextId,
          inquirer,
        );

        // 应用属性注入
        this.applyProperties(instance, properties);
        wrapper.initTime = this.getNowTimestamp() - t0;
        settlementSignal.complete();
      };

      // 解析构造函数参数
      await this.resolveConstructorParams<T>(
        wrapper,
        moduleRef,
        inject as InjectionToken[],
        callback,
        contextId,
        wrapper,
        inquirer,
      );
    } catch (err) {
      // 失败时清理实例
      wrapper.removeInstanceByContextId(
        this.getContextId(contextId, wrapper),
        inquirerId,
      );

      settlementSignal.error(err);
      throw err;
    }
  }

  /**
   * 加载中间件
   *
   * 特殊的加载方法，用于实例化中间件。
   * 中间件需要预先创建原型以支持某些框架特性。
   *
   * @param wrapper - 实例包装器
   * @param collection - 实例包装器集合
   * @param moduleRef - 模块引用
   * @param contextId - 上下文 ID
   * @param inquirer - 请求者包装器
   */
  public async loadMiddleware(
    wrapper: InstanceWrapper,
    collection: Map<InjectionToken, InstanceWrapper>,
    moduleRef: Module,
    contextId = STATIC_CONTEXT,
    inquirer?: InstanceWrapper,
  ) {
    const { metatype, token } = wrapper;
    const targetWrapper = collection.get(token)!;
    if (!isUndefined(targetWrapper.instance)) {
      return;
    }
    // 预先创建原型
    targetWrapper.instance = Object.create(metatype!.prototype);
    await this.loadInstance(
      wrapper,
      collection,
      moduleRef,
      contextId,
      inquirer || wrapper,
    );
  }

  /**
   * 加载控制器
   *
   * 加载并实例化控制器，同时加载其增强器（守卫、拦截器等）。
   *
   * @param wrapper - 控制器包装器
   * @param moduleRef - 模块引用
   * @param contextId - 上下文 ID
   *
   * @example
   * ```typescript
   * await injector.loadController(
   *   userControllerWrapper,
   *   userModule,
   *   STATIC_CONTEXT
   * );
   * ```
   */
  public async loadController(
    wrapper: InstanceWrapper<Controller>,
    moduleRef: Module,
    contextId = STATIC_CONTEXT,
  ) {
    const controllers = moduleRef.controllers;
    await this.loadInstance<Controller>(
      wrapper,
      controllers,
      moduleRef,
      contextId,
      wrapper,
    );
    // 加载控制器的增强器
    await this.loadEnhancersPerContext(wrapper, contextId, wrapper);
  }

  /**
   * 加载可注入对象（增强器）
   *
   * 用于加载守卫、拦截器、管道等增强器。
   *
   * @template T - 实例类型
   * @param wrapper - 实例包装器
   * @param moduleRef - 模块引用
   * @param contextId - 上下文 ID
   * @param inquirer - 请求者包装器
   */
  public async loadInjectable<T = any>(
    wrapper: InstanceWrapper<T>,
    moduleRef: Module,
    contextId = STATIC_CONTEXT,
    inquirer?: InstanceWrapper,
  ) {
    const injectables = moduleRef.injectables;
    await this.loadInstance<T>(
      wrapper,
      injectables,
      moduleRef,
      contextId,
      inquirer,
    );
  }

  /**
   * 加载提供者
   *
   * 加载并实例化提供者，同时处理其增强器。
   *
   * @param wrapper - 提供者包装器
   * @param moduleRef - 模块引用
   * @param contextId - 上下文 ID
   * @param inquirer - 请求者包装器
   *
   * @example
   * ```typescript
   * await injector.loadProvider(
   *   userServiceWrapper,
   *   userModule,
   *   STATIC_CONTEXT
   * );
   * ```
   */
  public async loadProvider(
    wrapper: InstanceWrapper<Injectable>,
    moduleRef: Module,
    contextId = STATIC_CONTEXT,
    inquirer?: InstanceWrapper,
  ) {
    const providers = moduleRef.providers;
    await this.loadInstance<Injectable>(
      wrapper,
      providers,
      moduleRef,
      contextId,
      inquirer,
    );
    await this.loadEnhancersPerContext(wrapper, contextId, wrapper);
  }

  /**
   * 应用结算信号
   *
   * 为实例创建设置完成信号，用于处理异步实例化和循环依赖检测。
   *
   * @template T - 实例类型
   * @param instancePerContext - 上下文实例
   * @param host - 宿主包装器
   * @returns 结算信号
   */
  public applySettlementSignal<T>(
    instancePerContext: InstancePerContext<T>,
    host: InstanceWrapper<T>,
  ) {
    const settlementSignal = new SettlementSignal();
    instancePerContext.donePromise = settlementSignal.asPromise();
    instancePerContext.isPending = true;
    host.settlementSignal = settlementSignal;

    return settlementSignal;
  }

  /**
   * 解析构造函数参数
   *
   * 核心方法：解析类的所有构造函数参数依赖。
   * 使用 Barrier 确保所有并行解析的依赖都完成后再继续。
   *
   * @template T - 实例类型
   * @param wrapper - 实例包装器
   * @param moduleRef - 模块引用
   * @param inject - 注入数组（工厂提供者使用）
   * @param callback - 解析完成后的回调
   * @param contextId - 上下文 ID
   * @param inquirer - 请求者包装器
   * @param parentInquirer - 父请求者包装器
   */
  public async resolveConstructorParams<T>(
    wrapper: InstanceWrapper<T>,
    moduleRef: Module,
    inject: InjectorDependency[] | undefined,
    callback: (args: unknown[]) => void | Promise<void>,
    contextId = STATIC_CONTEXT,
    inquirer?: InstanceWrapper,
    parentInquirer?: InstanceWrapper,
  ) {
    // 尝试使用缓存的元数据
    const metadata = wrapper.getCtorMetadata();

    if (metadata && contextId !== STATIC_CONTEXT) {
      const deps = await this.loadCtorMetadata(
        metadata,
        contextId,
        inquirer,
        parentInquirer,
      );
      return callback(deps);
    }

    // 区分工厂提供者和类提供者
    const isFactoryProvider = !isNil(inject);
    const [dependencies, optionalDependenciesIds] = isFactoryProvider
      ? this.getFactoryProviderDependencies(wrapper)
      : this.getClassDependencies(wrapper);

    // 使用屏障确保所有依赖同步解析
    const paramBarrier = new Barrier(dependencies.length);
    let isResolved = true;

    /**
     * 解析单个参数
     */
    const resolveParam = async (param: unknown, index: number) => {
      try {
        // 处理 INQUIRER 特殊令牌
        if (this.isInquirer(param, parentInquirer)) {
          paramBarrier.signal();
          return parentInquirer && parentInquirer.instance;
        }

        // 处理瞬态依赖的根请求者
        if (inquirer?.isTransient && parentInquirer) {
          inquirer.attachRootInquirer(parentInquirer);
        }

        // 解析单个参数
        const paramWrapper = await this.resolveSingleParam<T>(
          wrapper,
          param as Type | string | symbol,
          { index, dependencies },
          moduleRef,
          contextId,
          inquirer,
          index,
        );

        // 等待所有参数解析完成
        await paramBarrier.signalAndWait();

        // 获取有效的请求者
        const effectiveInquirer = this.getEffectiveInquirer(
          paramWrapper,
          inquirer,
          parentInquirer,
          contextId,
        );

        // 解析组件宿主
        const paramWrapperWithInstance = await this.resolveComponentHost(
          moduleRef,
          paramWrapper,
          contextId,
          effectiveInquirer,
        );

        const instanceHost = paramWrapperWithInstance.getInstanceByContextId(
          this.getContextId(contextId, paramWrapperWithInstance),
          this.getInquirerId(effectiveInquirer),
        );

        if (!instanceHost.isResolved && !paramWrapperWithInstance.forwardRef) {
          isResolved = false;
        }
        return instanceHost?.instance;
      } catch (err) {
        // 发出信号，避免其他依赖永久等待
        paramBarrier.signal();

        const isOptional = optionalDependenciesIds.includes(index);
        if (!isOptional) {
          throw err;
        }
        return undefined;
      }
    };

    // 并行解析所有依赖
    const instances = await Promise.all(dependencies.map(resolveParam));
    isResolved && (await callback(instances));
  }

  /**
   * 获取类的依赖
   *
   * 从类的元数据中提取构造函数参数类型和可选参数索引。
   *
   * @template T - 类类型
   * @param wrapper - 实例包装器
   * @returns 元组：[依赖数组, 可选依赖索引数组]
   */
  public getClassDependencies<T>(
    wrapper: InstanceWrapper<T>,
  ): [InjectorDependency[], number[]] {
    const ctorRef = wrapper.metatype as Type<any>;
    return [
      this.reflectConstructorParams(ctorRef),
      this.reflectOptionalParams(ctorRef),
    ];
  }

  /**
   * 获取工厂提供者的依赖
   *
   * 从工厂提供者的 inject 数组中提取依赖。
   *
   * @template T - 类型
   * @param wrapper - 实例包装器
   * @returns 元组：[依赖数组, 可选依赖索引数组]
   */
  public getFactoryProviderDependencies<T>(
    wrapper: InstanceWrapper<T>,
  ): [InjectorDependency[], number[]] {
    const optionalDependenciesIds: number[] = [];

    /**
     * 判断是否为可选工厂依赖
     */
    function isOptionalFactoryDependency(
      value: InjectionToken | OptionalFactoryDependency,
    ): value is OptionalFactoryDependency {
      return (
        !isUndefined((value as OptionalFactoryDependency).token) &&
        !isUndefined((value as OptionalFactoryDependency).optional) &&
        !(value as any).prototype
      );
    }

    /**
     * 映射工厂提供者的 inject 数组
     */
    const mapFactoryProviderInjectArray = (
      item: InjectionToken | OptionalFactoryDependency,
      index: number,
    ): InjectionToken => {
      if (typeof item !== 'object') {
        return item;
      }
      if (isOptionalFactoryDependency(item)) {
        if (item.optional) {
          optionalDependenciesIds.push(index);
        }
        return item?.token;
      }
      return item;
    };

    return [
      wrapper.inject?.map?.(mapFactoryProviderInjectArray) as any[],
      optionalDependenciesIds,
    ];
  }

  /**
   * 反射构造函数参数
   *
   * 使用 TypeScript 元数据反射获取构造函数参数类型。
   *
   * @template T - 类类型
   * @param type - 类
   * @returns 参数类型数组
   */
  public reflectConstructorParams<T>(type: Type<T>): any[] {
    const paramtypes = [
      ...(Reflect.getMetadata(PARAMTYPES_METADATA, type) || []),
    ];
    // 获取自声明的依赖（使用 @Inject() 装饰器）
    const selfParams = this.reflectSelfParams<T>(type);
    selfParams.forEach(({ index, param }) => (paramtypes[index] = param));
    return paramtypes;
  }

  /**
   * 反射可选参数
   *
   * 获取使用 @Optional() 装饰器标记的参数索引。
   *
   * @template T - 类类型
   * @param type - 类
   * @returns 可选参数索引数组
   */
  public reflectOptionalParams<T>(type: Type<T>): any[] {
    return Reflect.getMetadata(OPTIONAL_DEPS_METADATA, type) || [];
  }

  /**
   * 反射自声明参数
   *
   * 获取使用 @Inject() 装饰器显式声明的参数。
   *
   * @template T - 类类型
   * @param type - 类
   * @returns 自声明参数数组
   */
  public reflectSelfParams<T>(type: Type<T>): any[] {
    return Reflect.getMetadata(SELF_DECLARED_DEPS_METADATA, type) || [];
  }

  /**
   * 解析单个参数
   *
   * 根据参数类型查找对应的提供者包装器。
   *
   * @template T - 类类型
   * @param wrapper - 实例包装器
   * @param param - 参数类型
   * @param dependencyContext - 依赖上下文
   * @param moduleRef - 模块引用
   * @param contextId - 上下文 ID
   * @param inquirer - 请求者
   * @param keyOrIndex - 键或索引
   * @returns Promise<InstanceWrapper>
   */
  public async resolveSingleParam<T>(
    wrapper: InstanceWrapper<T>,
    param: Type<any> | string | symbol,
    dependencyContext: InjectorDependencyContext,
    moduleRef: Module,
    contextId = STATIC_CONTEXT,
    inquirer?: InstanceWrapper,
    keyOrIndex?: symbol | string | number,
  ) {
    if (isUndefined(param)) {
      this.logger.log(
        'Nest 遇到了未定义的依赖。这可能是由于循环导入或缺少依赖声明。',
      );
      throw new UndefinedDependencyException(
        wrapper.name,
        dependencyContext,
        moduleRef,
      );
    }
    const token = this.resolveParamToken(wrapper, param);
    return this.resolveComponentWrapper(
      moduleRef,
      token,
      dependencyContext,
      wrapper,
      contextId,
      inquirer,
      keyOrIndex,
    );
  }

  /**
   * 解析参数令牌
   *
   * 处理前向引用（forwardRef）和普通令牌。
   *
   * @template T - 类型
   * @param wrapper - 实例包装器
   * @param param - 参数
   * @returns 解析后的令牌
   */
  public resolveParamToken<T>(
    wrapper: InstanceWrapper<T>,
    param: Type<any> | string | symbol | ForwardReference,
  ) {
    if (typeof param === 'object' && 'forwardRef' in param) {
      wrapper.forwardRef = true;
      return param.forwardRef();
    }
    return param;
  }

  /**
   * 解析组件包装器
   *
   * 在模块中查找指定令牌的提供者。
   *
   * @template T - 类型
   * @param moduleRef - 模块引用
   * @param token - 注入令牌
   * @param dependencyContext - 依赖上下文
   * @param wrapper - 实例包装器
   * @param contextId - 上下文 ID
   * @param inquirer - 请求者
   * @param keyOrIndex - 键或索引
   * @returns Promise<InstanceWrapper>
   */
  public async resolveComponentWrapper<T>(
    moduleRef: Module,
    token: InjectionToken,
    dependencyContext: InjectorDependencyContext,
    wrapper: InstanceWrapper<T>,
    contextId = STATIC_CONTEXT,
    inquirer?: InstanceWrapper,
    keyOrIndex?: symbol | string | number,
  ): Promise<InstanceWrapper> {
    this.printResolvingDependenciesLog(token, inquirer);
    this.printLookingForProviderLog(token, moduleRef);

    const providers = moduleRef.providers;
    return this.lookupComponent(
      providers,
      moduleRef,
      { ...dependencyContext, name: token },
      wrapper,
      contextId,
      inquirer,
      keyOrIndex,
    );
  }

  /**
   * 解析组件宿主
   *
   * 确保组件已实例化，处理前向引用和异步工厂。
   *
   * @template T - 类型
   * @param moduleRef - 模块引用
   * @param instanceWrapper - 实例包装器
   * @param contextId - 上下文 ID
   * @param inquirer - 请求者
   * @returns Promise<InstanceWrapper>
   */
  public async resolveComponentHost<T>(
    moduleRef: Module,
    instanceWrapper: InstanceWrapper<T | Promise<T>>,
    contextId = STATIC_CONTEXT,
    inquirer?: InstanceWrapper,
  ): Promise<InstanceWrapper> {
    const inquirerId = this.getInquirerId(inquirer);
    const instanceHost = instanceWrapper.getInstanceByContextId(
      this.getContextId(contextId, instanceWrapper),
      inquirerId,
    );

    // 如果未解析且非前向引用，加载提供者
    if (!instanceHost.isResolved && !instanceWrapper.forwardRef) {
      inquirer?.settlementSignal?.insertRef(instanceWrapper.id);

      await this.loadProvider(
        instanceWrapper,
        instanceWrapper.host ?? moduleRef,
        contextId,
        inquirer,
      );
    } else if (
      !instanceHost.isResolved &&
      instanceWrapper.forwardRef &&
      (contextId !== STATIC_CONTEXT || !!inquirerId)
    ) {
      // 处理请求/瞬态提供者之间的循环依赖
      // 需要异步解析以确保延迟创建的实例与预先实例化的原型合并
      instanceHost.donePromise &&
        void instanceHost.donePromise
          .then(() =>
            this.loadProvider(instanceWrapper, moduleRef, contextId, inquirer),
          )
          .catch(err => {
            instanceWrapper.settlementSignal?.error(err);
          });
    }

    // 处理异步提供者
    if (instanceWrapper.async) {
      const host = instanceWrapper.getInstanceByContextId(
        this.getContextId(contextId, instanceWrapper),
        inquirerId,
      );
      host.instance = await host.instance;
      instanceWrapper.setInstanceByContextId(contextId, host, inquirerId);
    }
    return instanceWrapper;
  }

  /**
   * 查找组件
   *
   * 在当前模块的 providers 中查找指定的依赖。
   *
   * @template T - 类型
   * @param providers - 提供者映射
   * @param moduleRef - 模块引用
   * @param dependencyContext - 依赖上下文
   * @param wrapper - 实例包装器
   * @param contextId - 上下文 ID
   * @param inquirer - 请求者
   * @param keyOrIndex - 键或索引
   * @returns Promise<InstanceWrapper<T>>
   */
  public async lookupComponent<T = any>(
    providers: Map<Function | string | symbol, InstanceWrapper>,
    moduleRef: Module,
    dependencyContext: InjectorDependencyContext,
    wrapper: InstanceWrapper<T>,
    contextId = STATIC_CONTEXT,
    inquirer?: InstanceWrapper,
    keyOrIndex?: symbol | string | number,
  ): Promise<InstanceWrapper<T>> {
    const token = wrapper.token || wrapper.name;
    const { name } = dependencyContext;

    // 检查自身依赖（防止自我注入导致的问题）
    if (wrapper && token === name) {
      throw new UnknownDependenciesException(
        wrapper.name,
        dependencyContext,
        moduleRef,
        { id: wrapper.id },
      );
    }

    // 在当前模块中查找
    if (name && providers.has(name)) {
      const instanceWrapper = providers.get(name)!;
      this.printFoundInModuleLog(name, moduleRef);
      this.addDependencyMetadata(keyOrIndex!, wrapper, instanceWrapper);
      return instanceWrapper;
    }

    // 在父模块中查找
    return this.lookupComponentInParentModules(
      dependencyContext,
      moduleRef,
      wrapper,
      contextId,
      inquirer,
      keyOrIndex,
    );
  }

  /**
   * 在父模块中查找组件
   *
   * 当在当前模块中找不到依赖时，递归在导入的模块中查找。
   *
   * @template T - 类型
   * @param dependencyContext - 依赖上下文
   * @param moduleRef - 模块引用
   * @param wrapper - 实例包装器
   * @param contextId - 上下文 ID
   * @param inquirer - 请求者
   * @param keyOrIndex - 键或索引
   * @returns Promise<InstanceWrapper>
   */
  public async lookupComponentInParentModules<T = any>(
    dependencyContext: InjectorDependencyContext,
    moduleRef: Module,
    wrapper: InstanceWrapper<T>,
    contextId = STATIC_CONTEXT,
    inquirer?: InstanceWrapper,
    keyOrIndex?: symbol | string | number,
  ) {
    const instanceWrapper = await this.lookupComponentInImports(
      moduleRef,
      dependencyContext.name!,
      wrapper,
      new Set<string>(),
      contextId,
      inquirer,
      keyOrIndex,
    );
    if (isNil(instanceWrapper)) {
      throw new UnknownDependenciesException(
        wrapper.name,
        dependencyContext,
        moduleRef,
        { id: wrapper.id },
      );
    }
    return instanceWrapper;
  }

  /**
   * 在导入的模块中查找组件
   *
   * 递归遍历模块导入树，查找导出的提供者。
   *
   * @param moduleRef - 模块引用
   * @param name - 注入令牌
   * @param wrapper - 实例包装器
   * @param moduleRegistry - 已访问模块注册表（防止循环）
   * @param contextId - 上下文 ID
   * @param inquirer - 请求者
   * @param keyOrIndex - 键或索引
   * @param isTraversing - 是否正在遍历（影响导出检查）
   * @returns Promise<InstanceWrapper | null>
   */
  public async lookupComponentInImports(
    moduleRef: Module,
    name: InjectionToken,
    wrapper: InstanceWrapper,
    moduleRegistry: Set<string> = new Set<string>(),
    contextId = STATIC_CONTEXT,
    inquirer?: InstanceWrapper,
    keyOrIndex?: symbol | string | number,
    isTraversing?: boolean,
  ): Promise<any> {
    let instanceWrapperRef: InstanceWrapper | null = null;
    const imports = moduleRef.imports || new Set<Module>();
    const identity = (item: any) => item;

    let children = [...imports.values()].filter(identity);
    if (isTraversing) {
      // 遍历时只检查已导出的模块
      const contextModuleExports = moduleRef.exports;
      children = children.filter(child =>
        contextModuleExports.has(child.metatype),
      );
    }

    for (const relatedModule of children) {
      if (moduleRegistry.has(relatedModule.id)) {
        continue;
      }
      this.printLookingForProviderLog(name, relatedModule);
      moduleRegistry.add(relatedModule.id);

      const { providers, exports } = relatedModule;

      // 检查是否导出且存在该提供者
      if (!exports.has(name) || !providers.has(name)) {
        const instanceRef = await this.lookupComponentInImports(
          relatedModule,
          name,
          wrapper,
          moduleRegistry,
          contextId,
          inquirer,
          keyOrIndex,
          true,
        );
        if (instanceRef) {
          this.addDependencyMetadata(keyOrIndex!, wrapper, instanceRef);
          return instanceRef;
        }
        continue;
      }

      this.printFoundInModuleLog(name, relatedModule);
      instanceWrapperRef = providers.get(name)!;
      this.addDependencyMetadata(keyOrIndex!, wrapper, instanceWrapperRef);

      const inquirerId = this.getInquirerId(inquirer);
      const instanceHost = instanceWrapperRef.getInstanceByContextId(
        this.getContextId(contextId, instanceWrapperRef),
        inquirerId,
      );

      if (!instanceHost.isResolved && !instanceWrapperRef.forwardRef) {
        // 提供者将在通过 Barrier 后在 resolveComponentHost() 中加载
        break;
      }
    }
    return instanceWrapperRef;
  }

  /**
   * 解析属性依赖
   *
   * 解析使用 @Inject() 装饰器标记的属性。
   *
   * @template T - 类型
   * @param wrapper - 实例包装器
   * @param moduleRef - 模块引用
   * @param inject - 注入数组
   * @param contextId - 上下文 ID
   * @param inquirer - 请求者
   * @param parentInquirer - 父请求者
   * @returns Promise<PropertyDependency[]>
   */
  public async resolveProperties<T>(
    wrapper: InstanceWrapper<T>,
    moduleRef: Module,
    inject?: InjectorDependency[],
    contextId = STATIC_CONTEXT,
    inquirer?: InstanceWrapper,
    parentInquirer?: InstanceWrapper,
  ): Promise<PropertyDependency[]> {
    // 工厂提供者不支持属性注入
    if (!isNil(inject)) {
      return [];
    }

    // 尝试使用缓存的属性元数据
    const metadata = wrapper.getPropertiesMetadata();
    if (metadata && contextId !== STATIC_CONTEXT) {
      return this.loadPropertiesMetadata(metadata, contextId, inquirer);
    }

    // 反射属性依赖
    const properties = this.reflectProperties(wrapper.metatype as Type<any>);
    const propertyBarrier = new Barrier(properties.length);

    const instances = await Promise.all(
      properties.map(async (item: PropertyDependency) => {
        try {
          const dependencyContext = {
            key: item.key,
            name: item.name as Function | string | symbol,
          };

          // 处理 INQUIRER 特殊令牌
          if (this.isInquirer(item.name, parentInquirer)) {
            propertyBarrier.signal();
            return parentInquirer && parentInquirer.instance;
          }

          const paramWrapper = await this.resolveSingleParam<T>(
            wrapper,
            item.name as string,
            dependencyContext,
            moduleRef,
            contextId,
            inquirer,
            item.key,
          );

          await propertyBarrier.signalAndWait();

          const effectivePropertyInquirer = this.getEffectiveInquirer(
            paramWrapper,
            inquirer,
            parentInquirer,
            contextId,
          );

          const paramWrapperWithInstance = await this.resolveComponentHost(
            moduleRef,
            paramWrapper,
            contextId,
            effectivePropertyInquirer,
          );

          if (!paramWrapperWithInstance) {
            return undefined;
          }

          const instanceHost = paramWrapperWithInstance.getInstanceByContextId(
            this.getContextId(contextId, paramWrapperWithInstance),
            this.getInquirerId(effectivePropertyInquirer),
          );
          return instanceHost.instance;
        } catch (err) {
          propertyBarrier.signal();

          if (!item.isOptional) {
            throw err;
          }
          return undefined;
        }
      }),
    );

    return properties.map((item: PropertyDependency, index: number) => ({
      ...item,
      instance: instances[index],
    }));
  }

  /**
   * 反射属性
   *
   * 获取类中使用 @Inject() 装饰器标记的属性。
   *
   * @template T - 类类型
   * @param type - 类
   * @returns 属性依赖数组
   */
  public reflectProperties<T>(type: Type<T>): PropertyDependency[] {
    const properties = Reflect.getMetadata(PROPERTY_DEPS_METADATA, type) || [];
    const optionalKeys: string[] =
      Reflect.getMetadata(OPTIONAL_PROPERTY_DEPS_METADATA, type) || [];

    return properties.map((item: any) => ({
      ...item,
      name: item.type,
      isOptional: optionalKeys.includes(item.key),
    }));
  }

  /**
   * 应用属性
   *
   * 将解析后的属性依赖注入到实例中。
   *
   * @template T - 实例类型
   * @param instance - 实例
   * @param properties - 属性依赖数组
   */
  public applyProperties<T = any>(
    instance: T,
    properties: PropertyDependency[],
  ): void {
    if (!isObject(instance)) {
      return undefined;
    }
    iterate(properties)
      .filter(item => !isNil(item.instance))
      .forEach(item => (instance[item.key] = item.instance));
  }

  /**
   * 实例化类
   *
   * 使用解析后的依赖实例化目标类。
   *
   * @template T - 实例类型
   * @param instances - 构造函数参数实例数组
   * @param wrapper - 实例包装器
   * @param targetMetatype - 目标元类型
   * @param contextId - 上下文 ID
   * @param inquirer - 请求者
   * @returns Promise<T> 实例
   */
  public async instantiateClass<T = any>(
    instances: any[],
    wrapper: InstanceWrapper,
    targetMetatype: InstanceWrapper,
    contextId = STATIC_CONTEXT,
    inquirer?: InstanceWrapper,
  ): Promise<T> {
    const { metatype, inject } = wrapper;
    const inquirerId = this.getInquirerId(inquirer);
    const instanceHost = targetMetatype.getInstanceByContextId(
      this.getContextId(contextId, targetMetatype),
      inquirerId,
    );

    // 检查是否应该实例化
    const isInContext =
      wrapper.isStatic(contextId, inquirer) ||
      wrapper.isInRequestScope(contextId, inquirer) ||
      wrapper.isLazyTransient(contextId, inquirer) ||
      wrapper.isExplicitlyRequested(contextId, inquirer);

    // 预览模式跳过实例化
    if (this.options?.preview && !wrapper.host?.initOnPreview) {
      instanceHost.isResolved = true;
      return instanceHost.instance;
    }

    // 类提供者实例化
    if (isNil(inject) && isInContext) {
      instanceHost.instance = wrapper.forwardRef
        ? Object.assign(
            instanceHost.instance,
            new (metatype as Type<any>)(...instances),
          )
        : new (metatype as Type<any>)(...instances);

      instanceHost.instance = this.instanceDecorator(instanceHost.instance);
      instanceHost.isConstructorCalled = true;
    } else if (isInContext) {
      // 工厂提供者实例化
      const factoryReturnValue = (targetMetatype.metatype as any as Function)(
        ...instances,
      );
      instanceHost.instance = await factoryReturnValue;
      instanceHost.instance = this.instanceDecorator(instanceHost.instance);
      instanceHost.isConstructorCalled = true;
    }

    instanceHost.isResolved = true;
    return instanceHost.instance;
  }

  /**
   * 按上下文加载
   *
   * 用于在特定上下文（如请求）中加载实例。
   *
   * @template T - 实例类型
   * @param instance - 实例
   * @param moduleRef - 模块引用
   * @param collection - 实例包装器集合
   * @param ctx - 上下文 ID
   * @param wrapper - 实例包装器（可选）
   * @returns Promise<T>
   *
   * @example
   * ```typescript
   * // 在请求处理中获取请求作用域的服务
   * const contextId = ContextIdFactory.create();
   * const requestScopedService = await injector.loadPerContext(
   *   serviceInstance,
   *   moduleRef,
   *   moduleRef.providers,
   *   contextId
   * );
   * ```
   */
  public async loadPerContext<T = any>(
    instance: T,
    moduleRef: Module,
    collection: Map<InjectionToken, InstanceWrapper>,
    ctx: ContextId,
    wrapper?: InstanceWrapper,
  ): Promise<T> {
    if (!wrapper) {
      const injectionToken = (instance as any).constructor!;
      wrapper = collection.get(injectionToken);
    }
    await this.loadInstance(wrapper!, collection, moduleRef, ctx, wrapper);
    await this.loadEnhancersPerContext(wrapper!, ctx, wrapper);

    const host = wrapper!.getInstanceByContextId(
      this.getContextId(ctx, wrapper!),
      wrapper!.id,
    );
    return host && (host.instance as T);
  }

  /**
   * 按上下文加载增强器
   *
   * 加载与包装器关联的所有增强器（守卫、拦截器等）。
   *
   * @param wrapper - 实例包装器
   * @param ctx - 上下文 ID
   * @param inquirer - 请求者
   */
  public async loadEnhancersPerContext(
    wrapper: InstanceWrapper,
    ctx: ContextId,
    inquirer?: InstanceWrapper,
  ) {
    const enhancers = wrapper.getEnhancersMetadata() || [];
    const loadEnhancer = (item: InstanceWrapper) => {
      const hostModule = item.host!;
      return this.loadInstance(
        item,
        hostModule.injectables,
        hostModule,
        ctx,
        inquirer,
      );
    };
    await Promise.all(enhancers.map(loadEnhancer));
  }

  /**
   * 加载构造函数元数据
   *
   * 使用缓存的元数据加载构造函数依赖。
   *
   * @param metadata - 元数据数组
   * @param contextId - 上下文 ID
   * @param inquirer - 请求者
   * @param parentInquirer - 父请求者
   * @returns Promise<any[]>
   */
  public async loadCtorMetadata(
    metadata: InstanceWrapper<any>[],
    contextId: ContextId,
    inquirer?: InstanceWrapper,
    parentInquirer?: InstanceWrapper,
  ): Promise<any[]> {
    const hosts: Array<InstanceWrapper<any> | undefined> = await Promise.all(
      metadata.map(async item =>
        this.resolveScopedComponentHost(
          item,
          contextId,
          inquirer,
          parentInquirer,
        ),
      ),
    );
    return hosts.map((item, index) => {
      const dependency = metadata[index];
      const effectiveInquirer = this.getEffectiveInquirer(
        dependency,
        inquirer,
        parentInquirer,
        contextId,
      );

      return item?.getInstanceByContextId(
        this.getContextId(contextId, item),
        this.getInquirerId(effectiveInquirer),
      ).instance;
    });
  }

  /**
   * 加载属性元数据
   *
   * 使用缓存的元数据加载属性依赖。
   *
   * @param metadata - 属性元数据数组
   * @param contextId - 上下文 ID
   * @param inquirer - 请求者
   * @returns Promise<PropertyDependency[]>
   */
  public async loadPropertiesMetadata(
    metadata: PropertyMetadata[],
    contextId: ContextId,
    inquirer?: InstanceWrapper,
  ): Promise<PropertyDependency[]> {
    const dependenciesHosts = await Promise.all(
      metadata.map(async ({ wrapper: item, key }) => ({
        key,
        host: await this.resolveComponentHost(
          item.host!,
          item,
          contextId,
          inquirer,
        ),
      })),
    );
    const inquirerId = this.getInquirerId(inquirer);
    return dependenciesHosts.map(({ key, host }) => ({
      key,
      name: key,
      instance: host.getInstanceByContextId(
        this.getContextId(contextId, host),
        inquirerId,
      ).instance,
    }));
  }

  /**
   * 获取请求者 ID
   * @private
   */
  private getInquirerId(
    inquirer: InstanceWrapper | undefined,
  ): string | undefined {
    return inquirer ? inquirer.id : undefined;
  }

  /**
   * 获取有效的请求者
   *
   * 对于嵌套的 TRANSIENT 依赖，返回 parentInquirer 以确保
   * 每个父 TRANSIENT 获得自己的实例。
   *
   * @private
   */
  private getEffectiveInquirer(
    dependency: InstanceWrapper | undefined,
    inquirer: InstanceWrapper | undefined,
    parentInquirer: InstanceWrapper | undefined,
    contextId: ContextId,
  ): InstanceWrapper | undefined {
    return dependency?.isTransient &&
      inquirer?.isTransient &&
      parentInquirer &&
      contextId !== STATIC_CONTEXT
      ? parentInquirer
      : inquirer;
  }

  /**
   * 解析作用域组件宿主
   * @private
   */
  private resolveScopedComponentHost(
    item: InstanceWrapper,
    contextId: ContextId,
    inquirer?: InstanceWrapper,
    parentInquirer?: InstanceWrapper,
  ) {
    return this.isInquirerRequest(item, parentInquirer)
      ? parentInquirer
      : this.resolveComponentHost(
          item.host!,
          item,
          contextId,
          this.getEffectiveInquirer(item, inquirer, parentInquirer, contextId),
        );
  }

  /**
   * 判断是否为 INQUIRER 请求
   * @private
   */
  private isInquirerRequest(
    item: InstanceWrapper,
    parentInquirer: InstanceWrapper | undefined,
  ) {
    return item.isTransient && item.name === INQUIRER && parentInquirer;
  }

  /**
   * 判断参数是否为 INQUIRER
   * @private
   */
  private isInquirer(
    param: unknown,
    parentInquirer: InstanceWrapper | undefined,
  ) {
    return param === INQUIRER && parentInquirer;
  }

  /**
   * 添加依赖元数据
   *
   * 将依赖关系记录到宿主包装器中，用于后续的依赖树分析。
   *
   * @protected
   */
  protected addDependencyMetadata(
    keyOrIndex: symbol | string | number,
    hostWrapper: InstanceWrapper,
    instanceWrapper: InstanceWrapper,
  ) {
    if (isSymbol(keyOrIndex) || isString(keyOrIndex)) {
      hostWrapper.addPropertiesMetadata(keyOrIndex, instanceWrapper);
    } else {
      hostWrapper.addCtorMetadata(keyOrIndex, instanceWrapper);
    }
  }

  /**
   * 获取令牌名称
   * @private
   */
  private getTokenName(token: InjectionToken): string {
    return isFunction(token) ? (token as Function).name : token.toString();
  }

  /**
   * 打印解析依赖日志
   * @private
   */
  private printResolvingDependenciesLog(
    token: InjectionToken,
    inquirer?: InstanceWrapper,
  ): void {
    if (!this.isDebugMode()) {
      return;
    }
    const tokenName = this.getTokenName(token);
    const dependentName =
      (inquirer?.name && inquirer.name.toString?.()) ?? 'unknown';
    const isAlias = dependentName === tokenName;

    const messageToPrint = `正在解析依赖 ${clc.cyanBright(
      tokenName,
    )}${clc.green(' 在 ')}${clc.yellow(dependentName)}${clc.green(
      ` 提供者中 ${isAlias ? '(别名)' : ''}`,
    )}`;

    this.logger.log(messageToPrint);
  }

  /**
   * 打印查找提供者日志
   * @private
   */
  private printLookingForProviderLog(
    token: InjectionToken,
    moduleRef: Module,
  ): void {
    if (!this.isDebugMode()) {
      return;
    }
    const tokenName = this.getTokenName(token);
    const moduleRefName = moduleRef?.metatype?.name ?? 'unknown';
    this.logger.log(
      `正在查找 ${clc.cyanBright(tokenName)}${clc.green(
        ' 在 ',
      )}${clc.magentaBright(moduleRefName)}`,
    );
  }

  /**
   * 打印在模块中找到日志
   * @private
   */
  private printFoundInModuleLog(
    token: InjectionToken,
    moduleRef: Module,
  ): void {
    if (!this.isDebugMode()) {
      return;
    }
    const tokenName = this.getTokenName(token);
    const moduleRefName = moduleRef?.metatype?.name ?? 'unknown';
    this.logger.log(
      `在 ${clc.magentaBright(moduleRefName)} 中找到 ${clc.cyanBright(
        tokenName,
      )}`,
    );
  }

  /**
   * 判断是否为调试模式
   * @private
   */
  private isDebugMode(): boolean {
    return !!process.env.NEST_DEBUG;
  }

  /**
   * 获取上下文 ID
   *
   * 处理持久化上下文的父上下文获取。
   *
   * @private
   */
  private getContextId(
    contextId: ContextId,
    instanceWrapper: InstanceWrapper,
  ): ContextId {
    return contextId.getParent
      ? contextId.getParent({
          token: instanceWrapper.token,
          isTreeDurable: instanceWrapper.isDependencyTreeDurable(),
        })
      : contextId;
  }

  /**
   * 获取当前时间戳
   * @private
   */
  private getNowTimestamp() {
    return performance.now();
  }
}
