/**
 * 模块类
 *
 * Module 类是 NestJS 依赖注入系统中模块的运行时表示。
 * 每个 @Module() 装饰的类在运行时都会创建对应的 Module 实例。
 *
 * 核心职责：
 * - 存储模块的 providers、controllers、injectables
 * - 管理模块间的导入导出关系
 * - 创建 ModuleRef 用于动态访问提供者
 *
 * 模块组成：
 * - providers: 模块提供的服务
 * - controllers: 模块的控制器
 * - injectables: 增强器（守卫、拦截器、管道等）
 * - imports: 导入的其他模块
 * - exports: 导出给其他模块使用的提供者
 *
 * @example
 * ```typescript
 * // 定义模块
 * @Module({
 *   imports: [DatabaseModule],
 *   controllers: [UserController],
 *   providers: [UserService, UserRepository],
 *   exports: [UserService]
 * })
 * class UserModule {}
 *
 * // 运行时创建 Module 实例
 * const moduleRef = new Module(UserModule, container);
 *
 * // 访问模块组件
 * const userService = moduleRef.providers.get(UserService);
 * const userController = moduleRef.controllers.get(UserController);
 * ```
 *
 * @module
 */

import {
  EnhancerSubtype,
  ENTRY_PROVIDER_WATERMARK,
} from '@nestjs/common/constants';
import {
  ClassProvider,
  Controller,
  DynamicModule,
  ExistingProvider,
  FactoryProvider,
  Injectable,
  InjectionToken,
  NestModule,
  Provider,
  Scope,
  Type,
  ValueProvider,
} from '@nestjs/common/interfaces';
import { randomStringGenerator } from '@nestjs/common/utils/random-string-generator.util';
import {
  isFunction,
  isNil,
  isObject,
  isString,
  isSymbol,
  isUndefined,
} from '@nestjs/common/utils/shared.utils';
import { iterate } from 'iterare';
import { ApplicationConfig } from '../application-config';
import {
  InvalidClassException,
  RuntimeException,
  UnknownExportException,
} from '../errors/exceptions';
import { createContextId } from '../helpers/context-id-factory';
import { getClassScope } from '../helpers/get-class-scope';
import { isDurable } from '../helpers/is-durable';
import { UuidFactory } from '../inspector/uuid-factory';
import { CONTROLLER_ID_KEY } from './constants';
import { NestContainer } from './container';
import { ContextId, InstanceWrapper } from './instance-wrapper';
import { ModuleRef, ModuleRefGetOrResolveOpts } from './module-ref';

/**
 * 模块类
 *
 * 表示一个 NestJS 模块的运行时实例。
 * 包含模块的所有组件（providers、controllers、injectables）和元数据。
 *
 * @example
 * ```typescript
 * // 获取模块的提供者
 * const providers = moduleRef.providers;
 * const userService = providers.get(UserService);
 *
 * // 获取模块的控制器
 * const controllers = moduleRef.controllers;
 * const userController = controllers.get(UserController);
 *
 * // 检查模块是否导出某个提供者
 * const isExported = moduleRef.exports.has(UserService);
 *
 * // 获取模块导入的其他模块
 * const imports = moduleRef.imports;
 * imports.forEach(importedModule => {
 *   console.log(importedModule.name);
 * });
 * ```
 */
export class Module {
  /** 模块唯一标识符 */
  private readonly _id: string;
  /** 导入的模块集合 */
  private readonly _imports = new Set<Module>();
  /** 提供者映射表 */
  private readonly _providers = new Map<
    InjectionToken,
    InstanceWrapper<Injectable>
  >();
  /** 可注入对象映射表（守卫、拦截器等） */
  private readonly _injectables = new Map<
    InjectionToken,
    InstanceWrapper<Injectable>
  >();
  /** 中间件映射表 */
  private readonly _middlewares = new Map<
    InjectionToken,
    InstanceWrapper<Injectable>
  >();
  /** 控制器映射表 */
  private readonly _controllers = new Map<
    InjectionToken,
    InstanceWrapper<Controller>
  >();
  /** 入口提供者键集合 */
  private readonly _entryProviderKeys = new Set<InjectionToken>();
  /** 导出的令牌集合 */
  private readonly _exports = new Set<InjectionToken>();

  /** 模块在依赖树中的距离 */
  private _distance = 0;
  /** 是否在预览时初始化 */
  private _initOnPreview = false;
  /** 是否为全局模块 */
  private _isGlobal = false;
  /** 模块令牌 */
  private _token: string;

  /**
   * 构造函数
   *
   * @param _metatype - 模块类
   * @param container - NestJS 容器
   */
  constructor(
    private readonly _metatype: Type<any>,
    private readonly container: NestContainer,
  ) {
    this.addCoreProviders();
    this._id = this.generateUuid();
  }

  /**
   * 获取模块 ID
   */
  get id(): string {
    return this._id;
  }

  /**
   * 获取模块令牌
   */
  get token(): string {
    return this._token;
  }

  /**
   * 设置模块令牌
   */
  set token(token: string) {
    this._token = token;
  }

  /**
   * 获取模块名称
   */
  get name() {
    return this.metatype.name;
  }

  /**
   * 获取是否为全局模块
   */
  get isGlobal() {
    return this._isGlobal;
  }

  /**
   * 设置是否为全局模块
   */
  set isGlobal(global: boolean) {
    this._isGlobal = global;
  }

  /**
   * 获取是否在预览时初始化
   */
  get initOnPreview() {
    return this._initOnPreview;
  }

  /**
   * 设置是否在预览时初始化
   */
  set initOnPreview(initOnPreview: boolean) {
    this._initOnPreview = initOnPreview;
  }

  /**
   * 获取提供者映射表
   */
  get providers(): Map<InjectionToken, InstanceWrapper<Injectable>> {
    return this._providers;
  }

  /**
   * 获取中间件映射表
   */
  get middlewares(): Map<InjectionToken, InstanceWrapper<Injectable>> {
    return this._middlewares;
  }

  /**
   * 获取导入的模块集合
   */
  get imports(): Set<Module> {
    return this._imports;
  }

  /**
   * 获取可注入对象映射表
   */
  get injectables(): Map<InjectionToken, InstanceWrapper<Injectable>> {
    return this._injectables;
  }

  /**
   * 获取控制器映射表
   */
  get controllers(): Map<InjectionToken, InstanceWrapper<Controller>> {
    return this._controllers;
  }

  /**
   * 获取入口提供者数组
   */
  get entryProviders(): Array<InstanceWrapper<Injectable>> {
    return Array.from(this._entryProviderKeys).map(
      token => this.providers.get(token)!,
    );
  }

  /**
   * 获取导出的令牌集合
   */
  get exports(): Set<InjectionToken> {
    return this._exports;
  }

  /**
   * 获取模块实例
   */
  get instance(): NestModule {
    if (!this._providers.has(this._metatype)) {
      throw new RuntimeException();
    }
    const moduleRef = this._providers.get(this._metatype);
    return moduleRef!.instance as NestModule;
  }

  /**
   * 获取模块元类型
   */
  get metatype(): Type<any> {
    return this._metatype;
  }

  /**
   * 获取模块距离
   */
  get distance(): number {
    return this._distance;
  }

  /**
   * 设置模块距离
   */
  set distance(value: number) {
    this._distance = value;
  }

  /**
   * 添加核心提供者
   *
   * 每个模块都会自动添加以下核心提供者：
   * - 模块自身作为提供者
   * - ModuleRef（用于动态访问提供者）
   * - ApplicationConfig（应用配置）
   */
  public addCoreProviders() {
    this.addModuleAsProvider();
    this.addModuleRef();
    this.addApplicationConfig();
  }

  /**
   * 添加 ModuleRef 提供者
   *
   * ModuleRef 允许在运行时动态获取提供者。
   */
  public addModuleRef() {
    const moduleRef = this.createModuleReferenceType();
    this._providers.set(
      ModuleRef,
      new InstanceWrapper({
        token: ModuleRef,
        name: ModuleRef.name,
        metatype: ModuleRef as any,
        isResolved: true,
        instance: new moduleRef(),
        host: this,
      }),
    );
  }

  /**
   * 添加模块自身作为提供者
   */
  public addModuleAsProvider() {
    this._providers.set(
      this._metatype,
      new InstanceWrapper({
        token: this._metatype,
        name: this._metatype.name,
        metatype: this._metatype,
        isResolved: false,
        instance: null,
        host: this,
      }),
    );
  }

  /**
   * 添加 ApplicationConfig 提供者
   */
  public addApplicationConfig() {
    this._providers.set(
      ApplicationConfig,
      new InstanceWrapper({
        token: ApplicationConfig,
        name: ApplicationConfig.name,
        isResolved: true,
        instance: this.container.applicationConfig,
        host: this,
      }),
    );
  }

  /**
   * 添加可注入对象（增强器）
   *
   * @template T - 可注入类型
   * @param injectable - 提供者定义
   * @param enhancerSubtype - 增强器子类型
   * @param host - 宿主类型
   * @returns 实例包装器
   *
   * @example
   * ```typescript
   * // 添加守卫
   * moduleRef.addInjectable(AuthGuard, 'guard', UserController);
   *
   * // 添加拦截器
   * moduleRef.addInjectable(LoggingInterceptor, 'interceptor');
   * ```
   */
  public addInjectable<T extends Injectable>(
    injectable: Provider,
    enhancerSubtype: EnhancerSubtype,
    host?: Type<T>,
  ) {
    if (this.isCustomProvider(injectable)) {
      return this.addCustomProvider(
        injectable,
        this._injectables,
        enhancerSubtype,
      );
    }
    let instanceWrapper = this.injectables.get(injectable);
    if (!instanceWrapper) {
      instanceWrapper = new InstanceWrapper({
        token: injectable,
        name: injectable.name,
        metatype: injectable,
        instance: null,
        isResolved: false,
        scope: getClassScope(injectable),
        durable: isDurable(injectable),
        subtype: enhancerSubtype,
        host: this,
      });
      this._injectables.set(injectable, instanceWrapper);
    }
    // 如果指定了宿主，将增强器添加到宿主的元数据中
    if (host) {
      const hostWrapper =
        this._controllers.get(host) || this._providers.get(host);
      hostWrapper && hostWrapper.addEnhancerMetadata(instanceWrapper);
    }
    return instanceWrapper;
  }

  /**
   * 添加提供者
   *
   * @param provider - 提供者定义
   * @param enhancerSubtype - 增强器子类型（可选）
   * @returns 注入令牌
   *
   * @example
   * ```typescript
   * // 添加类提供者
   * moduleRef.addProvider(UserService);
   *
   * // 添加值提供者
   * moduleRef.addProvider({
   *   provide: 'CONFIG',
   *   useValue: { debug: true }
   * });
   *
   * // 添加工厂提供者
   * moduleRef.addProvider({
   *   provide: 'DATABASE',
   *   useFactory: (config) => createConnection(config),
   *   inject: ['CONFIG']
   * });
   * ```
   */
  public addProvider(provider: Provider): InjectionToken;
  public addProvider(
    provider: Provider,
    enhancerSubtype: EnhancerSubtype,
  ): InjectionToken;
  public addProvider(provider: Provider, enhancerSubtype?: EnhancerSubtype) {
    if (this.isCustomProvider(provider)) {
      if (this.isEntryProvider(provider.provide)) {
        this._entryProviderKeys.add(provider.provide);
      }
      return this.addCustomProvider(provider, this._providers, enhancerSubtype);
    }

    // 检查是否已声明
    const isAlreadyDeclared = this._providers.has(provider);
    if (
      (this.isTransientProvider(provider) ||
        this.isRequestScopeProvider(provider)) &&
      isAlreadyDeclared
    ) {
      return provider;
    }

    this._providers.set(
      provider,
      new InstanceWrapper({
        token: provider,
        name: (provider as Type<Injectable>).name,
        metatype: provider as Type<Injectable>,
        instance: null,
        isResolved: false,
        scope: getClassScope(provider),
        durable: isDurable(provider),
        host: this,
      }),
    );

    if (this.isEntryProvider(provider)) {
      this._entryProviderKeys.add(provider);
    }

    return provider as Type<Injectable>;
  }

  /**
   * 判断是否为自定义提供者
   *
   * 自定义提供者包括：ClassProvider、FactoryProvider、ValueProvider、ExistingProvider
   *
   * @param provider - 提供者定义
   * @returns 是否为自定义提供者
   */
  public isCustomProvider(
    provider: Provider,
  ): provider is
    | ClassProvider
    | FactoryProvider
    | ValueProvider
    | ExistingProvider {
    return !isNil(
      (
        provider as
          | ClassProvider
          | FactoryProvider
          | ValueProvider
          | ExistingProvider
      ).provide,
    );
  }

  /**
   * 添加自定义提供者
   *
   * @param provider - 自定义提供者定义
   * @param collection - 目标集合
   * @param enhancerSubtype - 增强器子类型
   * @returns 提供者令牌
   */
  public addCustomProvider(
    provider:
      | ClassProvider
      | FactoryProvider
      | ValueProvider
      | ExistingProvider,
    collection: Map<Function | string | symbol, any>,
    enhancerSubtype?: EnhancerSubtype,
  ) {
    if (this.isCustomClass(provider)) {
      this.addCustomClass(provider, collection, enhancerSubtype);
    } else if (this.isCustomValue(provider)) {
      this.addCustomValue(provider, collection, enhancerSubtype);
    } else if (this.isCustomFactory(provider)) {
      this.addCustomFactory(provider, collection, enhancerSubtype);
    } else if (this.isCustomUseExisting(provider)) {
      this.addCustomUseExisting(provider, collection, enhancerSubtype);
    }
    return provider.provide;
  }

  /**
   * 判断是否为类提供者
   */
  public isCustomClass(provider: any): provider is ClassProvider {
    return !isUndefined((provider as ClassProvider).useClass);
  }

  /**
   * 判断是否为值提供者
   */
  public isCustomValue(provider: any): provider is ValueProvider {
    return (
      isObject(provider) &&
      Object.prototype.hasOwnProperty.call(provider, 'useValue')
    );
  }

  /**
   * 判断是否为工厂提供者
   */
  public isCustomFactory(provider: any): provider is FactoryProvider {
    return !isUndefined((provider as FactoryProvider).useFactory);
  }

  /**
   * 判断是否为别名提供者
   */
  public isCustomUseExisting(provider: any): provider is ExistingProvider {
    return !isUndefined((provider as ExistingProvider).useExisting);
  }

  /**
   * 判断是否为动态模块
   */
  public isDynamicModule(exported: any): exported is DynamicModule {
    return exported && exported.module;
  }

  /**
   * 添加类提供者
   *
   * @param provider - 类提供者定义
   * @param collection - 目标集合
   * @param enhancerSubtype - 增强器子类型
   *
   * @example
   * ```typescript
   * // 类提供者示例
   * {
   *   provide: UserService,
   *   useClass: MockUserService
   * }
   * ```
   */
  public addCustomClass(
    provider: ClassProvider,
    collection: Map<InjectionToken, InstanceWrapper>,
    enhancerSubtype?: EnhancerSubtype,
  ) {
    let { scope, durable } = provider;

    const { useClass } = provider;
    if (isUndefined(scope)) {
      scope = getClassScope(useClass);
    }
    if (isUndefined(durable)) {
      durable = isDurable(useClass);
    }

    const token = provider.provide;
    collection.set(
      token,
      new InstanceWrapper({
        token,
        name: useClass?.name || useClass,
        metatype: useClass,
        instance: null,
        isResolved: false,
        scope,
        durable,
        host: this,
        subtype: enhancerSubtype,
      }),
    );
  }

  /**
   * 添加值提供者
   *
   * @param provider - 值提供者定义
   * @param collection - 目标集合
   * @param enhancerSubtype - 增强器子类型
   *
   * @example
   * ```typescript
   * // 值提供者示例
   * {
   *   provide: 'CONFIG',
   *   useValue: { apiUrl: 'https://api.example.com' }
   * }
   * ```
   */
  public addCustomValue(
    provider: ValueProvider,
    collection: Map<Function | string | symbol, InstanceWrapper>,
    enhancerSubtype?: EnhancerSubtype,
  ) {
    const { useValue: value, provide: providerToken } = provider;

    // 应用实例装饰器（如果配置了）
    const instanceDecorator =
      this.container.contextOptions?.instrument?.instanceDecorator;
    collection.set(
      providerToken,
      new InstanceWrapper({
        token: providerToken,
        name: (providerToken as Function)?.name || providerToken,
        metatype: null!,
        instance: instanceDecorator ? instanceDecorator(value) : value,
        isResolved: true,
        async: value instanceof Promise,
        host: this,
        subtype: enhancerSubtype,
      }),
    );
  }

  /**
   * 添加工厂提供者
   *
   * @param provider - 工厂提供者定义
   * @param collection - 目标集合
   * @param enhancerSubtype - 增强器子类型
   *
   * @example
   * ```typescript
   * // 工厂提供者示例
   * {
   *   provide: 'DATABASE_CONNECTION',
   *   useFactory: async (config: ConfigService) => {
   *     return createConnection(config.get('database'));
   *   },
   *   inject: [ConfigService]
   * }
   * ```
   */
  public addCustomFactory(
    provider: FactoryProvider,
    collection: Map<Function | string | symbol, InstanceWrapper>,
    enhancerSubtype?: EnhancerSubtype,
  ) {
    const {
      useFactory: factory,
      inject,
      scope,
      durable,
      provide: providerToken,
    } = provider;

    collection.set(
      providerToken,
      new InstanceWrapper({
        token: providerToken,
        name: (providerToken as Function)?.name || providerToken,
        metatype: factory as any,
        instance: null,
        isResolved: false,
        inject: inject || [],
        scope,
        durable,
        host: this,
        subtype: enhancerSubtype,
      }),
    );
  }

  /**
   * 添加别名提供者
   *
   * @param provider - 别名提供者定义
   * @param collection - 目标集合
   * @param enhancerSubtype - 增强器子类型
   *
   * @example
   * ```typescript
   * // 别名提供者示例
   * {
   *   provide: 'AliasedService',
   *   useExisting: RealService
   * }
   * ```
   */
  public addCustomUseExisting(
    provider: ExistingProvider,
    collection: Map<Function | string | symbol, InstanceWrapper>,
    enhancerSubtype?: EnhancerSubtype,
  ) {
    const { useExisting, provide: providerToken } = provider;
    collection.set(
      providerToken,
      new InstanceWrapper({
        token: providerToken,
        name: (providerToken as Function)?.name || providerToken,
        metatype: (instance => instance) as any,
        instance: null,
        isResolved: false,
        inject: [useExisting],
        host: this,
        isAlias: true,
        subtype: enhancerSubtype,
      }),
    );
  }

  /**
   * 添加导出的提供者或模块
   *
   * @param toExport - 要导出的提供者或模块
   *
   * @example
   * ```typescript
   * // 导出类提供者
   * moduleRef.addExportedProviderOrModule(UserService);
   *
   * // 导出字符串令牌
   * moduleRef.addExportedProviderOrModule('CONFIG');
   *
   * // 导出模块
   * moduleRef.addExportedProviderOrModule(DatabaseModule);
   * ```
   */
  public addExportedProviderOrModule(
    toExport: Provider | string | symbol | DynamicModule,
  ) {
    const addExportedUnit = (token: InjectionToken) =>
      this._exports.add(this.validateExportedProvider(token));

    if (this.isCustomProvider(toExport as any)) {
      return this.addCustomExportedProvider(toExport as any);
    } else if (isString(toExport) || isSymbol(toExport)) {
      return addExportedUnit(toExport);
    } else if (this.isDynamicModule(toExport)) {
      const { module: moduleClassRef } = toExport;
      return addExportedUnit(moduleClassRef);
    }
    addExportedUnit(toExport as Type<any>);
  }

  /**
   * 添加自定义导出提供者
   *
   * @param provider - 自定义提供者定义
   */
  public addCustomExportedProvider(
    provider:
      | FactoryProvider
      | ValueProvider
      | ClassProvider
      | ExistingProvider,
  ) {
    const provide = provider.provide;
    if (isString(provide) || isSymbol(provide)) {
      return this._exports.add(this.validateExportedProvider(provide));
    }
    this._exports.add(this.validateExportedProvider(provide));
  }

  /**
   * 验证导出的提供者
   *
   * 确保导出的提供者存在于当前模块或导入的模块中。
   *
   * @param token - 注入令牌
   * @returns 验证后的令牌
   * @throws {UnknownExportException} 当提供者不存在时抛出
   */
  public validateExportedProvider(token: InjectionToken) {
    if (this._providers.has(token)) {
      return token;
    }
    // 检查导入的模块
    const imports = iterate(this._imports.values())
      .filter(item => !!item)
      .map(({ metatype }) => metatype)
      .filter(metatype => !!metatype)
      .toArray();

    if (!imports.includes(token as Type<unknown>)) {
      const { name } = this.metatype;
      const providerName = isFunction(token) ? (token as Function).name : token;
      throw new UnknownExportException(providerName as string, name);
    }
    return token;
  }

  /**
   * 添加控制器
   *
   * @param controller - 控制器类
   *
   * @example
   * ```typescript
   * moduleRef.addController(UserController);
   * ```
   */
  public addController(controller: Type<Controller>) {
    this._controllers.set(
      controller,
      new InstanceWrapper({
        token: controller,
        name: controller.name,
        metatype: controller,
        instance: null!,
        isResolved: false,
        scope: getClassScope(controller),
        durable: isDurable(controller),
        host: this,
      }),
    );

    this.assignControllerUniqueId(controller);
  }

  /**
   * 为控制器分配唯一 ID
   *
   * @param controller - 控制器类
   */
  public assignControllerUniqueId(controller: Type<Controller>) {
    Object.defineProperty(controller, CONTROLLER_ID_KEY, {
      enumerable: false,
      writable: false,
      configurable: true,
      value: randomStringGenerator(),
    });
  }

  /**
   * 添加导入的模块
   *
   * @param moduleRef - 模块引用
   */
  public addImport(moduleRef: Module) {
    this._imports.add(moduleRef);
  }

  /**
   * 替换提供者
   *
   * 用于测试时覆盖提供者。
   *
   * @param toReplace - 要替换的令牌
   * @param options - 替换选项
   */
  public replace(toReplace: InjectionToken, options: any) {
    if (options.isProvider && this.hasProvider(toReplace)) {
      const originalProvider = this._providers.get(toReplace);
      return originalProvider!.mergeWith({ provide: toReplace, ...options });
    } else if (!options.isProvider && this.hasInjectable(toReplace)) {
      const originalInjectable = this._injectables.get(toReplace);
      return originalInjectable!.mergeWith({
        provide: toReplace,
        ...options,
      });
    }
  }

  /**
   * 检查是否存在提供者
   *
   * @param token - 注入令牌
   * @returns 是否存在
   */
  public hasProvider(token: InjectionToken): boolean {
    return this._providers.has(token);
  }

  /**
   * 检查是否存在可注入对象
   *
   * @param token - 注入令牌
   * @returns 是否存在
   */
  public hasInjectable(token: InjectionToken): boolean {
    return this._injectables.has(token);
  }

  /**
   * 根据键获取提供者
   *
   * @template T - 实例类型
   * @param name - 注入令牌
   * @returns 实例包装器
   */
  public getProviderByKey<T = any>(
    name: InjectionToken<T>,
  ): InstanceWrapper<T> {
    return this._providers.get(name) as InstanceWrapper<T>;
  }

  /**
   * 根据 ID 获取提供者
   *
   * @template T - 实例类型
   * @param id - 实例 ID
   * @returns 实例包装器或 undefined
   */
  public getProviderById<T = any>(id: string): InstanceWrapper<T> | undefined {
    return Array.from(this._providers.values()).find(
      item => item.id === id,
    ) as InstanceWrapper<T>;
  }

  /**
   * 根据 ID 获取控制器
   *
   * @template T - 实例类型
   * @param id - 实例 ID
   * @returns 实例包装器或 undefined
   */
  public getControllerById<T = any>(
    id: string,
  ): InstanceWrapper<T> | undefined {
    return Array.from(this._controllers.values()).find(
      item => item.id === id,
    ) as InstanceWrapper<T>;
  }

  /**
   * 根据 ID 获取可注入对象
   *
   * @template T - 实例类型
   * @param id - 实例 ID
   * @returns 实例包装器或 undefined
   */
  public getInjectableById<T = any>(
    id: string,
  ): InstanceWrapper<T> | undefined {
    return Array.from(this._injectables.values()).find(
      item => item.id === id,
    ) as InstanceWrapper<T>;
  }

  /**
   * 根据 ID 获取中间件
   *
   * @template T - 实例类型
   * @param id - 实例 ID
   * @returns 实例包装器或 undefined
   */
  public getMiddlewareById<T = any>(
    id: string,
  ): InstanceWrapper<T> | undefined {
    return Array.from(this._middlewares.values()).find(
      item => item.id === id,
    ) as InstanceWrapper<T>;
  }

  /**
   * 获取非别名提供者
   *
   * @returns 提供者数组
   */
  public getNonAliasProviders(): Array<
    [InjectionToken, InstanceWrapper<Injectable>]
  > {
    return [...this._providers].filter(([_, wrapper]) => !wrapper.isAlias);
  }

  /**
   * 创建 ModuleRef 类型
   *
   * 创建绑定到当前模块的 ModuleRef 子类。
   *
   * @returns ModuleRef 子类
   */
  public createModuleReferenceType(): Type<ModuleRef> {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const self = this;
    return class extends ModuleRef {
      constructor() {
        super(self.container);
      }

      /**
       * 获取实例
       */
      public get<TInput = any, TResult = TInput>(
        typeOrToken: Type<TInput> | string | symbol,
        options: ModuleRefGetOrResolveOpts = {},
      ): TResult | Array<TResult> {
        options.strict ??= true;
        options.each ??= false;

        return this.find<TInput, TResult>(
          typeOrToken,
          options.strict
            ? {
                moduleId: self.id,
                each: options.each,
              }
            : options,
        );
      }

      /**
       * 解析实例（支持请求作用域和瞬态作用域）
       */
      public resolve<TInput = any, TResult = TInput>(
        typeOrToken: Type<TInput> | string | symbol,
        contextId = createContextId(),
        options: ModuleRefGetOrResolveOpts = {},
      ): Promise<TResult | Array<TResult>> {
        options.strict ??= true;
        options.each ??= false;

        return this.resolvePerContext<TInput, TResult>(
          typeOrToken,
          self,
          contextId,
          options,
        );
      }

      /**
       * 动态创建实例
       */
      public async create<T = any>(
        type: Type<T>,
        contextId?: ContextId,
      ): Promise<T> {
        if (!(type && isFunction(type) && type.prototype)) {
          throw new InvalidClassException(type);
        }
        return this.instantiateClass<T>(type, self, contextId);
      }
    };
  }

  /**
   * 判断是否为入口提供者
   * @private
   */
  private isEntryProvider(metatype: InjectionToken): boolean {
    return typeof metatype === 'function'
      ? !!Reflect.getMetadata(ENTRY_PROVIDER_WATERMARK, metatype)
      : false;
  }

  /**
   * 生成 UUID
   * @private
   */
  private generateUuid(): string {
    const prefix = 'M_';
    const key = this.token
      ? this.token.includes(':')
        ? this.token.split(':')[1]
        : this.token
      : this.name;

    return key ? UuidFactory.get(`${prefix}_${key}`) : randomStringGenerator();
  }

  /**
   * 判断是否为瞬态提供者
   * @private
   */
  private isTransientProvider(provider: Type<any>): boolean {
    return getClassScope(provider) === Scope.TRANSIENT;
  }

  /**
   * 判断是否为请求作用域提供者
   * @private
   */
  private isRequestScopeProvider(provider: Type<any>): boolean {
    return getClassScope(provider) === Scope.REQUEST;
  }
}
