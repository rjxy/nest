/**
 * NestJS 依赖注入容器模块
 *
 * 该模块是 NestJS 依赖注入系统的核心，负责管理整个应用的模块树和依赖关系。
 * NestContainer 是所有模块、提供者、控制器的中央存储和管理器。
 *
 * 核心职责：
 * - 模块管理：添加、替换、查询模块
 * - 依赖注册：注册 providers、controllers、injectables
 * - 全局模块：管理全局模块及其绑定
 * - HTTP 适配器：存储和管理 HTTP 适配器引用
 *
 * 模块生命周期：
 * 1. 扫描阶段：扫描所有模块及其依赖
 * 2. 编译阶段：编译模块定义生成唯一标识
 * 3. 初始化阶段：实例化所有提供者
 * 4. 绑定阶段：绑定全局模块到所有导入它的模块
 *
 * @example
 * ```typescript
 * // 创建容器
 * const container = new NestContainer(applicationConfig);
 *
 * // 添加模块
 * const { moduleRef } = await container.addModule(AppModule, []);
 *
 * // 添加提供者
 * container.addProvider(UserService, moduleRef.token);
 *
 * // 绑定全局模块
 * container.bindGlobalScope();
 * ```
 *
 * @module
 */

import { DynamicModule, Provider } from '@nestjs/common';
import {
  EnhancerSubtype,
  GLOBAL_MODULE_METADATA,
} from '@nestjs/common/constants';
import { Injectable, Type } from '@nestjs/common/interfaces';
import { NestApplicationContextOptions } from '@nestjs/common/interfaces/nest-application-context-options.interface';
import { ApplicationConfig } from '../application-config';
import { DiscoverableMetaHostCollection } from '../discovery/discoverable-meta-host-collection';
import {
  CircularDependencyException,
  UndefinedForwardRefException,
  UnknownModuleException,
} from '../errors/exceptions';
import { InitializeOnPreviewAllowlist } from '../inspector/initialize-on-preview.allowlist';
import { SerializedGraph } from '../inspector/serialized-graph';
import { REQUEST } from '../router/request/request-constants';
import { ModuleCompiler, ModuleFactory } from './compiler';
import { ContextId } from './instance-wrapper';
import { InternalCoreModule } from './internal-core-module/internal-core-module';
import { InternalProvidersStorage } from './internal-providers-storage';
import { Module } from './module';
import { ModulesContainer } from './modules-container';
import { ByReferenceModuleOpaqueKeyFactory } from './opaque-key-factory/by-reference-module-opaque-key-factory';
import { DeepHashedModuleOpaqueKeyFactory } from './opaque-key-factory/deep-hashed-module-opaque-key-factory';
import { ModuleOpaqueKeyFactory } from './opaque-key-factory/interfaces/module-opaque-key-factory.interface';

/**
 * 模块元类型
 * 表示可以作为模块导入的类型
 */
type ModuleMetatype = Type<any> | DynamicModule | Promise<DynamicModule>;

/**
 * 模块作用域
 * 表示模块在模块树中的路径（父模块链）
 */
type ModuleScope = Type<any>[];

/**
 * NestJS 依赖注入容器
 *
 * 管理整个 NestJS 应用的模块、提供者和依赖关系。
 * 容器是依赖注入系统的核心，负责：
 * - 存储所有已注册的模块
 * - 管理全局模块
 * - 处理动态模块的元数据
 * - 提供模块和提供者的查询接口
 *
 * @example
 * ```typescript
 * // 创建应用时自动创建容器
 * const app = await NestFactory.create(AppModule);
 *
 * // 容器内部工作流程：
 * // 1. 创建容器
 * const container = new NestContainer(appConfig, contextOptions);
 *
 * // 2. 扫描并添加模块
 * await container.addModule(AppModule, []);
 *
 * // 3. 添加提供者
 * container.addProvider(MyService, 'AppModule_token');
 *
 * // 4. 添加控制器
 * container.addController(MyController, 'AppModule_token');
 *
 * // 5. 绑定全局模块
 * container.bindGlobalScope();
 * ```
 */
export class NestContainer {
  /** 全局模块集合 */
  private readonly globalModules = new Set<Module>();
  /** 模块容器，存储所有模块 */
  private readonly modules = new ModulesContainer();
  /** 动态模块元数据映射 */
  private readonly dynamicModulesMetadata = new Map<
    string,
    Partial<DynamicModule>
  >();
  /** 内部提供者存储（HTTP 适配器等） */
  private readonly internalProvidersStorage = new InternalProvidersStorage();
  /** 序列化图（用于调试和可视化） */
  private readonly _serializedGraph = new SerializedGraph();
  /** 模块编译器 */
  private moduleCompiler: ModuleCompiler;
  /** 内部核心模块引用 */
  private internalCoreModule: Module;

  /**
   * 构造函数
   *
   * @param _applicationConfig - 应用配置（可选）
   * @param _contextOptions - 上下文选项（可选）
   *
   * @example
   * ```typescript
   * // 使用默认配置
   * const container = new NestContainer();
   *
   * // 使用自定义配置
   * const container = new NestContainer(appConfig, {
   *   moduleIdGeneratorAlgorithm: 'deep-hash', // 使用深度哈希生成模块 ID
   *   snapshot: true // 启用快照模式
   * });
   * ```
   */
  constructor(
    private readonly _applicationConfig:
      | ApplicationConfig
      | undefined = undefined,
    private readonly _contextOptions:
      | NestApplicationContextOptions
      | undefined = undefined,
  ) {
    // 根据配置选择模块 ID 生成策略
    // deep-hash: 基于模块内容的深度哈希，适合需要确定性 ID 的场景
    // by-reference: 基于引用的 ID，可选 shallow（浅层）或 random（随机）策略
    const moduleOpaqueKeyFactory =
      this._contextOptions?.moduleIdGeneratorAlgorithm === 'deep-hash'
        ? new DeepHashedModuleOpaqueKeyFactory()
        : new ByReferenceModuleOpaqueKeyFactory({
            keyGenerationStrategy: this._contextOptions?.snapshot
              ? 'shallow'
              : 'random',
          });
    this.moduleCompiler = new ModuleCompiler(moduleOpaqueKeyFactory);
  }

  /**
   * 获取序列化图
   * 用于调试和可视化依赖关系
   */
  get serializedGraph(): SerializedGraph {
    return this._serializedGraph;
  }

  /**
   * 获取应用配置
   */
  get applicationConfig(): ApplicationConfig | undefined {
    return this._applicationConfig;
  }

  /**
   * 获取上下文选项
   */
  get contextOptions(): NestApplicationContextOptions | undefined {
    return this._contextOptions;
  }

  /**
   * 设置 HTTP 适配器
   *
   * 将 HTTP 适配器（如 Express、Fastify）存储到内部存储中，
   * 并更新 HttpAdapterHost 的引用。
   *
   * @param httpAdapter - HTTP 适配器实例
   *
   * @example
   * ```typescript
   * const expressAdapter = new ExpressAdapter();
   * container.setHttpAdapter(expressAdapter);
   * ```
   */
  public setHttpAdapter(httpAdapter: any) {
    this.internalProvidersStorage.httpAdapter = httpAdapter;

    if (!this.internalProvidersStorage.httpAdapterHost) {
      return;
    }
    const host = this.internalProvidersStorage.httpAdapterHost;
    host.httpAdapter = httpAdapter;
  }

  /**
   * 获取 HTTP 适配器引用
   */
  public getHttpAdapterRef() {
    return this.internalProvidersStorage.httpAdapter;
  }

  /**
   * 获取 HTTP 适配器宿主引用
   */
  public getHttpAdapterHostRef() {
    return this.internalProvidersStorage.httpAdapterHost;
  }

  /**
   * 添加模块
   *
   * 将模块添加到容器中。如果模块已存在，返回现有引用。
   *
   * @param metatype - 模块元类型（类、动态模块或 Promise）
   * @param scope - 模块作用域（父模块链）
   * @returns 包含模块引用和插入状态的 Promise
   * @throws {UndefinedForwardRefException} 当模块为 undefined 时抛出
   *
   * @example
   * ```typescript
   * // 添加静态模块
   * const result = await container.addModule(UserModule, [AppModule]);
   * console.log(result.moduleRef); // Module 实例
   * console.log(result.inserted); // true（新添加）或 false（已存在）
   *
   * // 添加动态模块
   * const dynamicResult = await container.addModule(
   *   ConfigModule.forRoot({ isGlobal: true }),
   *   [AppModule]
   * );
   * ```
   */
  public async addModule(
    metatype: ModuleMetatype,
    scope: ModuleScope,
  ): Promise<
    | {
        moduleRef: Module;
        inserted: boolean;
      }
    | undefined
  > {
    // 检查 forwardRef(() => undefined) 的边界情况
    if (!metatype) {
      throw new UndefinedForwardRefException(scope);
    }

    // 编译模块定义
    const { type, dynamicMetadata, token } =
      await this.moduleCompiler.compile(metatype);

    // 如果模块已存在，返回现有引用
    if (this.modules.has(token)) {
      return {
        moduleRef: this.modules.get(token)!,
        inserted: true,
      };
    }

    // 创建并设置新模块
    return {
      moduleRef: await this.setModule(
        {
          token,
          type,
          dynamicMetadata,
        },
        scope,
      ),
      inserted: true,
    };
  }

  /**
   * 替换模块
   *
   * 使用新模块替换现有模块（保持原有令牌）。
   * 主要用于测试和模块覆盖场景。
   *
   * @param metatypeToReplace - 要替换的模块
   * @param newMetatype - 新模块
   * @param scope - 模块作用域
   * @returns 包含模块引用的 Promise
   *
   * @example
   * ```typescript
   * // 在测试中替换模块
   * await container.replaceModule(
   *   DatabaseModule,
   *   MockDatabaseModule,
   *   []
   * );
   * ```
   */
  public async replaceModule(
    metatypeToReplace: ModuleMetatype,
    newMetatype: ModuleMetatype,
    scope: ModuleScope,
  ): Promise<
    | {
        moduleRef: Module;
        inserted: boolean;
      }
    | undefined
  > {
    if (!metatypeToReplace || !newMetatype) {
      throw new UndefinedForwardRefException(scope);
    }

    // 获取原模块的令牌
    const { token } = await this.moduleCompiler.compile(metatypeToReplace);
    // 获取新模块的类型和元数据
    const { type, dynamicMetadata } =
      await this.moduleCompiler.compile(newMetatype);

    return {
      moduleRef: await this.setModule(
        {
          token,
          type,
          dynamicMetadata,
        },
        scope,
      ),
      inserted: false,
    };
  }

  /**
   * 设置模块（内部方法）
   *
   * 创建模块实例并配置其属性。
   *
   * @param moduleFactory - 模块工厂对象
   * @param scope - 模块作用域
   * @returns Promise<Module> 模块实例
   * @private
   */
  private async setModule(
    { token, dynamicMetadata, type }: ModuleFactory,
    scope: ModuleScope,
  ): Promise<Module> {
    // 创建模块实例
    const moduleRef = new Module(type, this);
    moduleRef.token = token;
    moduleRef.initOnPreview = this.shouldInitOnPreview(type);
    this.modules.set(token, moduleRef);

    // 更新作用域并添加动态元数据
    const updatedScope = ([] as ModuleScope).concat(scope, type);
    await this.addDynamicMetadata(token, dynamicMetadata!, updatedScope);

    // 检查是否为全局模块
    if (this.isGlobalModule(type, dynamicMetadata)) {
      moduleRef.isGlobal = true;

      // 设置全局模块距离为最大值，确保其生命周期钩子最先执行
      moduleRef.distance = Number.MAX_VALUE;
      this.addGlobalModule(moduleRef);
    }

    return moduleRef;
  }

  /**
   * 添加动态元数据
   *
   * 存储动态模块的元数据并处理其 imports。
   *
   * @param token - 模块令牌
   * @param dynamicModuleMetadata - 动态模块元数据
   * @param scope - 模块作用域
   */
  public async addDynamicMetadata(
    token: string,
    dynamicModuleMetadata: Partial<DynamicModule>,
    scope: Type<any>[],
  ) {
    if (!dynamicModuleMetadata) {
      return;
    }
    this.dynamicModulesMetadata.set(token, dynamicModuleMetadata);

    const { imports } = dynamicModuleMetadata;
    await this.addDynamicModules(imports!, scope);
  }

  /**
   * 添加动态模块的导入
   *
   * @param modules - 要导入的模块数组
   * @param scope - 模块作用域
   */
  public async addDynamicModules(modules: any[], scope: Type<any>[]) {
    if (!modules) {
      return;
    }
    await Promise.all(modules.map(module => this.addModule(module, scope)));
  }

  /**
   * 判断是否为全局模块
   *
   * 全局模块的提供者对所有模块可见，无需显式导入。
   *
   * @param metatype - 模块类型
   * @param dynamicMetadata - 动态元数据
   * @returns 是否为全局模块
   *
   * @example
   * ```typescript
   * // 使用 @Global() 装饰器
   * @Global()
   * @Module({ providers: [ConfigService] })
   * class ConfigModule {}
   *
   * // 或在动态模块中设置 global: true
   * ConfigModule.forRoot({ isGlobal: true });
   * ```
   */
  public isGlobalModule(
    metatype: Type<any>,
    dynamicMetadata?: Partial<DynamicModule>,
  ): boolean {
    if (dynamicMetadata && dynamicMetadata.global) {
      return true;
    }
    return !!Reflect.getMetadata(GLOBAL_MODULE_METADATA, metatype);
  }

  /**
   * 添加全局模块
   *
   * @param module - 模块实例
   */
  public addGlobalModule(module: Module) {
    this.globalModules.add(module);
  }

  /**
   * 获取所有模块
   *
   * @returns 模块容器
   */
  public getModules(): ModulesContainer {
    return this.modules;
  }

  /**
   * 获取模块编译器
   *
   * @returns 模块编译器实例
   */
  public getModuleCompiler(): ModuleCompiler {
    return this.moduleCompiler;
  }

  /**
   * 根据键获取模块
   *
   * @param moduleKey - 模块令牌
   * @returns 模块实例或 undefined
   */
  public getModuleByKey(moduleKey: string): Module | undefined {
    return this.modules.get(moduleKey);
  }

  /**
   * 获取内部核心模块引用
   *
   * @returns 内部核心模块或 undefined
   */
  public getInternalCoreModuleRef(): Module | undefined {
    return this.internalCoreModule;
  }

  /**
   * 添加导入关系
   *
   * 将一个模块添加到另一个模块的导入列表中。
   *
   * @param relatedModule - 要导入的模块
   * @param token - 目标模块的令牌
   *
   * @example
   * ```typescript
   * // UserModule 导入 DatabaseModule
   * await container.addImport(DatabaseModule, userModuleToken);
   * ```
   */
  public async addImport(
    relatedModule: Type<any> | DynamicModule,
    token: string,
  ) {
    if (!this.modules.has(token)) {
      return;
    }
    const moduleRef = this.modules.get(token)!;
    const { token: relatedModuleToken } =
      await this.moduleCompiler.compile(relatedModule);
    const related = this.modules.get(relatedModuleToken)!;
    moduleRef.addImport(related);
  }

  /**
   * 添加提供者
   *
   * 将提供者注册到指定模块中。
   *
   * @param provider - 提供者定义
   * @param token - 模块令牌
   * @param enhancerSubtype - 增强器子类型（可选）
   * @returns 提供者键
   * @throws {CircularDependencyException} 当检测到循环依赖时抛出
   * @throws {UnknownModuleException} 当模块不存在时抛出
   *
   * @example
   * ```typescript
   * // 添加类提供者
   * container.addProvider(UserService, moduleToken);
   *
   * // 添加工厂提供者
   * container.addProvider({
   *   provide: 'CONFIG',
   *   useFactory: () => ({ debug: true })
   * }, moduleToken);
   * ```
   */
  public addProvider(
    provider: Provider,
    token: string,
    enhancerSubtype?: EnhancerSubtype,
  ): string | symbol | Function {
    const moduleRef = this.modules.get(token);
    if (!provider) {
      throw new CircularDependencyException(moduleRef?.metatype.name);
    }
    if (!moduleRef) {
      throw new UnknownModuleException();
    }
    const providerKey = moduleRef.addProvider(provider, enhancerSubtype!);
    const providerRef = moduleRef.getProviderByKey(providerKey);

    // 检查提供者是否可发现
    DiscoverableMetaHostCollection.inspectProvider(this.modules, providerRef);

    return providerKey as Function;
  }

  /**
   * 添加可注入对象（增强器）
   *
   * 注册守卫、拦截器、管道等增强器。
   *
   * @param injectable - 可注入对象
   * @param token - 模块令牌
   * @param enhancerSubtype - 增强器子类型
   * @param host - 宿主类型（可选）
   * @throws {UnknownModuleException} 当模块不存在时抛出
   *
   * @example
   * ```typescript
   * // 添加守卫
   * container.addInjectable(AuthGuard, moduleToken, 'guard', UserController);
   * ```
   */
  public addInjectable(
    injectable: Provider,
    token: string,
    enhancerSubtype: EnhancerSubtype,
    host?: Type<Injectable>,
  ) {
    if (!this.modules.has(token)) {
      throw new UnknownModuleException();
    }
    const moduleRef = this.modules.get(token)!;
    return moduleRef.addInjectable(injectable, enhancerSubtype, host);
  }

  /**
   * 添加导出的提供者或模块
   *
   * @param toExport - 要导出的提供者或模块
   * @param token - 模块令牌
   * @throws {UnknownModuleException} 当模块不存在时抛出
   */
  public addExportedProviderOrModule(
    toExport: Type<any> | DynamicModule,
    token: string,
  ) {
    if (!this.modules.has(token)) {
      throw new UnknownModuleException();
    }
    const moduleRef = this.modules.get(token)!;
    moduleRef.addExportedProviderOrModule(toExport);
  }

  /**
   * 添加控制器
   *
   * @param controller - 控制器类
   * @param token - 模块令牌
   * @throws {UnknownModuleException} 当模块不存在时抛出
   *
   * @example
   * ```typescript
   * container.addController(UserController, moduleToken);
   * ```
   */
  public addController(controller: Type<any>, token: string) {
    if (!this.modules.has(token)) {
      throw new UnknownModuleException();
    }
    const moduleRef = this.modules.get(token)!;
    moduleRef.addController(controller);

    const controllerRef = moduleRef.controllers.get(controller)!;
    DiscoverableMetaHostCollection.inspectController(
      this.modules,
      controllerRef,
    );
  }

  /**
   * 清空容器
   *
   * 移除所有已注册的模块。
   */
  public clear() {
    this.modules.clear();
  }

  /**
   * 替换提供者
   *
   * 在所有模块中替换指定的提供者。主要用于测试。
   *
   * @param toReplace - 要替换的提供者
   * @param options - 替换选项
   *
   * @example
   * ```typescript
   * // 替换服务实现
   * container.replace(DatabaseService, {
   *   scope: [AppModule]
   * });
   * ```
   */
  public replace(toReplace: any, options: { scope: any[] | null }) {
    this.modules.forEach(moduleRef => moduleRef.replace(toReplace, options));
  }

  /**
   * 绑定全局作用域
   *
   * 将所有全局模块绑定到其他模块的导入列表中。
   */
  public bindGlobalScope() {
    this.modules.forEach(moduleRef => this.bindGlobalsToImports(moduleRef));
  }

  /**
   * 将全局模块绑定到指定模块的导入列表
   *
   * @param moduleRef - 目标模块
   */
  public bindGlobalsToImports(moduleRef: Module) {
    this.globalModules.forEach(globalModule =>
      this.bindGlobalModuleToModule(moduleRef, globalModule),
    );
  }

  /**
   * 将全局模块绑定到目标模块
   *
   * @param target - 目标模块
   * @param globalModule - 全局模块
   */
  public bindGlobalModuleToModule(target: Module, globalModule: Module) {
    // 跳过自身和内部核心模块
    if (target === globalModule || target === this.internalCoreModule) {
      return;
    }
    target.addImport(globalModule);
  }

  /**
   * 根据令牌获取动态元数据
   *
   * @param token - 模块令牌
   * @returns 动态模块元数据
   */
  public getDynamicMetadataByToken(token: string): Partial<DynamicModule>;
  public getDynamicMetadataByToken<
    K extends Exclude<keyof DynamicModule, 'global' | 'module'>,
  >(token: string, metadataKey: K): DynamicModule[K];
  public getDynamicMetadataByToken(
    token: string,
    metadataKey?: Exclude<keyof DynamicModule, 'global' | 'module'>,
  ) {
    const metadata = this.dynamicModulesMetadata.get(token);
    return metadataKey ? (metadata?.[metadataKey] ?? []) : metadata;
  }

  /**
   * 注册核心模块引用
   *
   * @param moduleRef - 内部核心模块引用
   */
  public registerCoreModuleRef(moduleRef: Module) {
    this.internalCoreModule = moduleRef;
    this.modules[InternalCoreModule.name] = moduleRef;
  }

  /**
   * 获取模块令牌工厂
   *
   * @returns 模块不透明键工厂
   */
  public getModuleTokenFactory(): ModuleOpaqueKeyFactory {
    return this.moduleCompiler.moduleOpaqueKeyFactory;
  }

  /**
   * 注册请求提供者
   *
   * 在特定上下文中注册请求对象。
   *
   * @template T - 请求类型
   * @param request - 请求对象
   * @param contextId - 上下文 ID
   *
   * @example
   * ```typescript
   * // 在请求处理中注册请求对象
   * const contextId = ContextIdFactory.create();
   * container.registerRequestProvider(expressRequest, contextId);
   * ```
   */
  public registerRequestProvider<T = any>(request: T, contextId: ContextId) {
    const wrapper = this.internalCoreModule.getProviderByKey(REQUEST);
    wrapper.setInstanceByContextId(contextId, {
      instance: request,
      isResolved: true,
    });
  }

  /**
   * 判断是否应在预览时初始化
   *
   * @param type - 模块类型
   * @returns 是否应在预览时初始化
   * @private
   */
  private shouldInitOnPreview(type: Type) {
    return InitializeOnPreviewAllowlist.has(type);
  }
}
