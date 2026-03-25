/**
 * NestJS 依赖扫描器
 *
 * DependenciesScanner 是 NestJS 框架启动过程中的核心组件，负责扫描和注册
 * 应用中的所有模块、提供者、控制器和增强器。它在 NestFactory.create()
 * 初始化阶段被调用，构建完整的依赖关系图。
 *
 * **主要职责：**
 *
 * 1. **模块扫描** - 递归扫描所有导入的模块
 * 2. **提供者注册** - 注册所有 providers 到容器
 * 3. **控制器注册** - 注册所有 controllers 到容器
 * 4. **增强器处理** - 处理 Guards、Pipes、Interceptors、Filters
 * 5. **全局提供者** - 应用 APP_GUARD、APP_PIPE 等全局增强器
 *
 * **扫描流程：**
 *
 * ```
 * DependenciesScanner.scan(AppModule)
 *     │
 *     ├── 1. 注册核心模块（InternalCoreModule）
 *     │
 *     ├── 2. 递归扫描模块树
 *     │       ├── AppModule
 *     │       ├── UsersModule
 *     │       │   └── AuthModule
 *     │       └── OrdersModule
 *     │
 *     ├── 3. 扫描每个模块的依赖
 *     │       ├── 反射 imports
 *     │       ├── 反射 providers
 *     │       ├── 反射 controllers
 *     │       └── 反射 exports
 *     │
 *     ├── 4. 添加作用域增强器元数据
 *     │
 *     ├── 5. 计算模块距离（用于生命周期钩子顺序）
 *     │
 *     └── 6. 绑定全局作用域
 * ```
 *
 * @example
 * ```typescript
 * // 模块结构示例
 * @Module({
 *   imports: [UsersModule, OrdersModule],
 *   providers: [
 *     AppService,
 *     { provide: APP_GUARD, useClass: AuthGuard },
 *   ],
 *   controllers: [AppController],
 * })
 * export class AppModule {}
 *
 * // 扫描器会：
 * // 1. 扫描 AppModule 及其导入的 UsersModule、OrdersModule
 * // 2. 注册 AppService 到 AppModule 的 providers
 * // 3. 注册 AuthGuard 为全局守卫
 * // 4. 注册 AppController 到 AppModule 的 controllers
 * ```
 *
 * @module DependenciesScanner
 */
import { DynamicModule, ForwardReference, Provider } from '@nestjs/common';
import {
  CATCH_WATERMARK,
  CONTROLLER_WATERMARK,
  ENHANCER_KEY_TO_SUBTYPE_MAP,
  EXCEPTION_FILTERS_METADATA,
  EnhancerSubtype,
  GUARDS_METADATA,
  INJECTABLE_WATERMARK,
  INTERCEPTORS_METADATA,
  MODULE_METADATA,
  PIPES_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants';
import {
  CanActivate,
  ClassProvider,
  Controller,
  ExceptionFilter,
  ExistingProvider,
  FactoryProvider,
  Injectable,
  InjectionToken,
  NestInterceptor,
  PipeTransform,
  Scope,
  Type,
  ValueProvider,
} from '@nestjs/common/interfaces';
import {
  isFunction,
  isNil,
  isUndefined,
} from '@nestjs/common/utils/shared.utils';
import { iterate } from 'iterare';
import { ApplicationConfig } from './application-config';
import {
  APP_FILTER,
  APP_GUARD,
  APP_INTERCEPTOR,
  APP_PIPE,
  ENHANCER_TOKEN_TO_SUBTYPE_MAP,
} from './constants';
import { CircularDependencyException } from './errors/exceptions/circular-dependency.exception';
import { InvalidClassModuleException } from './errors/exceptions/invalid-class-module.exception';
import { InvalidModuleException } from './errors/exceptions/invalid-module.exception';
import { UndefinedModuleException } from './errors/exceptions/undefined-module.exception';
import { getClassScope } from './helpers/get-class-scope';
import { NestContainer } from './injector/container';
import { InstanceWrapper } from './injector/instance-wrapper';
import { InternalCoreModuleFactory } from './injector/internal-core-module/internal-core-module-factory';
import { Module } from './injector/module';
import { TopologyTree } from './injector/topology-tree/topology-tree';
import { GraphInspector } from './inspector/graph-inspector';
import { UuidFactory } from './inspector/uuid-factory';
import { ModuleDefinition } from './interfaces/module-definition.interface';
import { ModuleOverride } from './interfaces/module-override.interface';
import { MetadataScanner } from './metadata-scanner';

/**
 * 应用提供者包装器接口
 *
 * 用于跟踪全局增强器（APP_GUARD、APP_PIPE 等）的注册信息。
 *
 * @internal
 */
interface ApplicationProviderWrapper {
  /** 模块令牌 */
  moduleKey: string;
  /** 提供者令牌 */
  providerKey: string;
  /** 注入令牌类型 */
  type: InjectionToken;
  /** 作用域 */
  scope?: Scope;
}

/**
 * 模块扫描参数接口
 *
 * @internal
 */
interface ModulesScanParameters {
  /** 模块定义 */
  moduleDefinition: ModuleDefinition;
  /** 作用域链 */
  scope?: Type<unknown>[];
  /** 上下文注册表（用于检测循环依赖） */
  ctxRegistry?: (ForwardReference | DynamicModule | Type<unknown>)[];
  /** 模块覆盖配置 */
  overrides?: ModuleOverride[];
  /** 是否延迟加载 */
  lazy?: boolean;
}

/**
 * 依赖扫描器类
 *
 * 负责扫描 NestJS 应用的所有模块和依赖，构建完整的依赖注入容器。
 *
 * **核心功能：**
 *
 * 1. **模块树扫描**
 *    - 从根模块开始递归扫描所有导入的模块
 *    - 处理动态模块和前向引用
 *    - 检测循环依赖
 *
 * 2. **依赖注册**
 *    - 注册 providers 到模块容器
 *    - 注册 controllers 到模块容器
 *    - 处理模块导出
 *
 * 3. **增强器处理**
 *    - 扫描和注册装饰器定义的增强器
 *    - 处理全局增强器（APP_* 令牌）
 *
 * 4. **模块距离计算**
 *    - 计算每个模块到根模块的距离
 *    - 用于确定生命周期钩子的调用顺序
 *
 * @example
 * ```typescript
 * // 内部使用示例（通常由 NestFactory 自动调用）
 * const scanner = new DependenciesScanner(
 *   container,
 *   metadataScanner,
 *   graphInspector,
 *   applicationConfig,
 * );
 *
 * // 扫描根模块
 * await scanner.scan(AppModule);
 *
 * // 扫描后，容器中已注册所有模块和提供者
 * const modules = container.getModules();
 * ```
 */
export class DependenciesScanner {
  /**
   * 应用提供者映射表
   *
   * 存储所有全局增强器（APP_GUARD、APP_PIPE 等）的注册信息，
   * 用于在扫描完成后应用这些全局增强器。
   */
  private readonly applicationProvidersApplyMap: ApplicationProviderWrapper[] =
    [];

  /**
   * 创建依赖扫描器实例
   *
   * @param container - NestJS 依赖注入容器
   * @param metadataScanner - 元数据扫描器，用于扫描类方法
   * @param graphInspector - 依赖图检查器，用于可视化和调试
   * @param applicationConfig - 应用配置
   */
  constructor(
    private readonly container: NestContainer,
    private readonly metadataScanner: MetadataScanner,
    private readonly graphInspector: GraphInspector,
    private readonly applicationConfig = new ApplicationConfig(),
  ) {}

  /**
   * 扫描应用模块
   *
   * 这是扫描器的主入口方法，执行完整的模块扫描流程。
   *
   * @param module - 根模块类型
   * @param options - 扫描选项
   *
   * @example
   * ```typescript
   * // 基本扫描
   * await scanner.scan(AppModule);
   *
   * // 带模块覆盖的扫描（用于测试）
   * await scanner.scan(AppModule, {
   *   overrides: [
   *     { moduleToReplace: DatabaseModule, newModule: MockDatabaseModule },
   *   ],
   * });
   * ```
   */
  public async scan(
    module: Type<any>,
    options?: { overrides?: ModuleOverride[] },
  ) {
    // 1. 注册核心内部模块
    await this.registerCoreModule(options?.overrides);

    // 2. 递归扫描所有模块
    await this.scanForModules({
      moduleDefinition: module,
      overrides: options?.overrides,
    });

    // 3. 扫描每个模块的依赖（providers、controllers、imports、exports）
    await this.scanModulesForDependencies();

    // 4. 添加作用域增强器元数据
    this.addScopedEnhancersMetadata();

    // 5. 计算模块距离
    // 模块距离计算应该在所有模块扫描完成后，
    // 但在全局模块绑定之前进行。
    // 全局模块的距离会被设置为最大值。
    this.calculateModulesDistance();

    // 6. 绑定全局作用域
    this.container.bindGlobalScope();
  }

  /**
   * 递归扫描模块
   *
   * 从给定模块开始，递归扫描所有导入的模块。
   *
   * @param params - 扫描参数
   * @returns 已注册的模块引用数组
   */
  public async scanForModules({
    moduleDefinition,
    lazy,
    scope = [],
    ctxRegistry = [],
    overrides = [],
  }: ModulesScanParameters): Promise<Module[]> {
    // 插入或覆盖模块
    const { moduleRef: moduleInstance, inserted: moduleInserted } =
      (await this.insertOrOverrideModule(moduleDefinition, overrides, scope)) ??
      {};

    // 处理模块覆盖
    moduleDefinition =
      this.getOverrideModuleByModule(moduleDefinition, overrides)?.newModule ??
      moduleDefinition;

    // 处理 Promise 模块
    moduleDefinition =
      moduleDefinition instanceof Promise
        ? await moduleDefinition
        : moduleDefinition;

    // 添加到上下文注册表（用于循环依赖检测）
    ctxRegistry.push(moduleDefinition);

    // 处理前向引用
    if (this.isForwardReference(moduleDefinition)) {
      moduleDefinition = (moduleDefinition as ForwardReference).forwardRef();
    }

    // 获取要导入的子模块
    const modules = !this.isDynamicModule(
      moduleDefinition as Type<any> | DynamicModule,
    )
      ? this.reflectMetadata(
          MODULE_METADATA.IMPORTS,
          moduleDefinition as Type<any>,
        )
      : [
          ...this.reflectMetadata(
            MODULE_METADATA.IMPORTS,
            (moduleDefinition as DynamicModule).module,
          ),
          ...((moduleDefinition as DynamicModule).imports || []),
        ];

    // 递归扫描子模块
    let registeredModuleRefs: Module[] = [];
    for (const [index, innerModule] of modules.entries()) {
      // 在循环依赖（ES 模块系统）的情况下，JavaScript 会将类型解析为 `undefined`
      if (innerModule === undefined) {
        throw new UndefinedModuleException(moduleDefinition, index, scope);
      }
      if (!innerModule) {
        throw new InvalidModuleException(moduleDefinition, index, scope);
      }
      // 跳过已扫描的模块（避免循环扫描）
      if (ctxRegistry.includes(innerModule)) {
        continue;
      }
      const moduleRefs = await this.scanForModules({
        moduleDefinition: innerModule,
        scope: ([] as Array<Type>).concat(scope, moduleDefinition as Type),
        ctxRegistry,
        overrides,
        lazy,
      });
      registeredModuleRefs = registeredModuleRefs.concat(moduleRefs);
    }
    if (!moduleInstance) {
      return registeredModuleRefs;
    }

    // 延迟加载模块时，绑定全局模块
    if (lazy && moduleInserted) {
      this.container.bindGlobalsToImports(moduleInstance);
    }
    return [moduleInstance].concat(registeredModuleRefs);
  }

  /**
   * 插入模块到容器
   *
   * @param moduleDefinition - 模块定义
   * @param scope - 作用域链
   * @returns 模块引用和插入状态
   */
  public async insertModule(
    moduleDefinition: any,
    scope: Type<unknown>[],
  ): Promise<
    | {
        moduleRef: Module;
        inserted: boolean;
      }
    | undefined
  > {
    // 处理前向引用
    const moduleToAdd = this.isForwardReference(moduleDefinition)
      ? moduleDefinition.forwardRef()
      : moduleDefinition;

    // 验证模块类型（不能是 Injectable、Controller 或 ExceptionFilter）
    if (
      this.isInjectable(moduleToAdd) ||
      this.isController(moduleToAdd) ||
      this.isExceptionFilter(moduleToAdd)
    ) {
      throw new InvalidClassModuleException(moduleDefinition, scope);
    }

    return this.container.addModule(moduleToAdd, scope);
  }

  /**
   * 扫描所有模块的依赖
   *
   * 遍历所有已注册的模块，反射并注册它们的依赖。
   *
   * @param modules - 模块映射表
   */
  public async scanModulesForDependencies(
    modules: Map<string, Module> = this.container.getModules(),
  ) {
    for (const [token, { metatype }] of modules) {
      // 反射并注册 imports
      await this.reflectImports(metatype, token, metatype.name);
      // 反射并注册 providers
      this.reflectProviders(metatype, token);
      // 反射并注册 controllers
      this.reflectControllers(metatype, token);
      // 反射并注册 exports
      this.reflectExports(metatype, token);
    }
  }

  /**
   * 反射模块的 imports
   *
   * @param module - 模块类型
   * @param token - 模块令牌
   * @param context - 上下文名称（用于错误信息）
   */
  public async reflectImports(
    module: Type<unknown>,
    token: string,
    context: string,
  ) {
    // 合并装饰器元数据和动态元数据中的 imports
    const modules = [
      ...this.reflectMetadata(MODULE_METADATA.IMPORTS, module),
      ...this.container.getDynamicMetadataByToken(
        token,
        MODULE_METADATA.IMPORTS as 'imports',
      )!,
    ];
    for (const related of modules) {
      await this.insertImport(related, token, context);
    }
  }

  /**
   * 反射模块的 providers
   *
   * @param module - 模块类型
   * @param token - 模块令牌
   */
  public reflectProviders(module: Type<any>, token: string) {
    // 合并装饰器元数据和动态元数据中的 providers
    const providers = [
      ...this.reflectMetadata(MODULE_METADATA.PROVIDERS, module),
      ...this.container.getDynamicMetadataByToken(
        token,
        MODULE_METADATA.PROVIDERS as 'providers',
      )!,
    ];
    providers.forEach(provider => {
      // 插入提供者
      this.insertProvider(provider, token);
      // 反射提供者上的动态元数据（Guards、Pipes 等装饰器）
      this.reflectDynamicMetadata(provider, token);
    });
  }

  /**
   * 反射模块的 controllers
   *
   * @param module - 模块类型
   * @param token - 模块令牌
   */
  public reflectControllers(module: Type<any>, token: string) {
    // 合并装饰器元数据和动态元数据中的 controllers
    const controllers = [
      ...this.reflectMetadata(MODULE_METADATA.CONTROLLERS, module),
      ...this.container.getDynamicMetadataByToken(
        token,
        MODULE_METADATA.CONTROLLERS as 'controllers',
      )!,
    ];
    controllers.forEach(item => {
      // 插入控制器
      this.insertController(item, token);
      // 反射控制器上的动态元数据
      this.reflectDynamicMetadata(item, token);
    });
  }

  /**
   * 反射类的动态元数据
   *
   * 扫描类上的 Guards、Interceptors、Pipes、ExceptionFilters 装饰器，
   * 并注册相应的增强器。
   *
   * @param cls - 类类型
   * @param token - 模块令牌
   */
  public reflectDynamicMetadata(cls: Type<Injectable>, token: string) {
    if (!cls || !cls.prototype) {
      return;
    }
    // 反射各类增强器
    this.reflectInjectables(cls, token, GUARDS_METADATA);
    this.reflectInjectables(cls, token, INTERCEPTORS_METADATA);
    this.reflectInjectables(cls, token, EXCEPTION_FILTERS_METADATA);
    this.reflectInjectables(cls, token, PIPES_METADATA);
    // 反射参数级别的管道
    this.reflectParamInjectables(cls, token, ROUTE_ARGS_METADATA);
  }

  /**
   * 反射模块的 exports
   *
   * @param module - 模块类型
   * @param token - 模块令牌
   */
  public reflectExports(module: Type<unknown>, token: string) {
    // 合并装饰器元数据和动态元数据中的 exports
    const exports = [
      ...this.reflectMetadata(MODULE_METADATA.EXPORTS, module),
      ...this.container.getDynamicMetadataByToken(
        token,
        MODULE_METADATA.EXPORTS as 'exports',
      )!,
    ];
    exports.forEach(exportedProvider =>
      this.insertExportedProviderOrModule(exportedProvider, token),
    );
  }

  /**
   * 反射可注入的增强器
   *
   * 扫描类和方法上的增强器装饰器（如 @UseGuards、@UseInterceptors）。
   *
   * @param component - 组件类型
   * @param token - 模块令牌
   * @param metadataKey - 元数据键
   */
  public reflectInjectables(
    component: Type<Injectable>,
    token: string,
    metadataKey: string,
  ) {
    // 获取类级别的增强器
    const controllerInjectables = this.reflectMetadata<Type<Injectable>>(
      metadataKey,
      component,
    );

    // 获取方法级别的增强器
    const methodInjectables = this.metadataScanner
      .getAllMethodNames(component.prototype)
      .reduce(
        (acc, method) => {
          const methodInjectable = this.reflectKeyMetadata(
            component,
            metadataKey,
            method,
          );

          if (methodInjectable) {
            acc.push(methodInjectable);
          }

          return acc;
        },
        [] as Array<{
          methodKey: string;
          metadata: Type<Injectable>[];
        }>,
      );

    // 注册类级别的增强器
    controllerInjectables.forEach(injectable =>
      this.insertInjectable(
        injectable,
        token,
        component,
        ENHANCER_KEY_TO_SUBTYPE_MAP[metadataKey],
      ),
    );

    // 注册方法级别的增强器
    methodInjectables.forEach(methodInjectable => {
      methodInjectable.metadata.forEach(injectable =>
        this.insertInjectable(
          injectable,
          token,
          component,
          ENHANCER_KEY_TO_SUBTYPE_MAP[metadataKey],
          methodInjectable.methodKey,
        ),
      );
    });
  }

  /**
   * 反射参数级别的可注入增强器
   *
   * 扫描方法参数上的管道装饰器（如 @Body(ValidationPipe)）。
   *
   * @param component - 组件类型
   * @param token - 模块令牌
   * @param metadataKey - 元数据键
   */
  public reflectParamInjectables(
    component: Type<Injectable>,
    token: string,
    metadataKey: string,
  ) {
    const paramsMethods = this.metadataScanner.getAllMethodNames(
      component.prototype,
    );

    paramsMethods.forEach(methodKey => {
      const metadata: Record<
        string,
        {
          index: number;
          data: unknown;
          pipes: Array<Type<PipeTransform> | PipeTransform>;
        }
      > = Reflect.getMetadata(metadataKey, component, methodKey);

      if (!metadata) {
        return;
      }

      const params = Object.values(metadata);
      params
        .map(item => item.pipes)
        .flat(1)
        .forEach(injectable =>
          this.insertInjectable(
            injectable,
            token,
            component,
            'pipe',
            methodKey,
          ),
        );
    });
  }

  /**
   * 反射键元数据
   *
   * 获取方法上的特定元数据。
   *
   * @param component - 组件类型
   * @param key - 元数据键
   * @param methodKey - 方法名
   * @returns 方法元数据对象
   */
  public reflectKeyMetadata(
    component: Type<Injectable>,
    key: string,
    methodKey: string,
  ): { methodKey: string; metadata: any } | undefined {
    let prototype = component.prototype;
    do {
      const descriptor = Reflect.getOwnPropertyDescriptor(prototype, methodKey);
      if (!descriptor) {
        continue;
      }
      const metadata = Reflect.getMetadata(key, descriptor.value);
      if (!metadata) {
        return;
      }
      return { methodKey, metadata };
    } while (
      (prototype = Reflect.getPrototypeOf(prototype)) &&
      prototype !== Object.prototype &&
      prototype
    );
    return undefined;
  }

  /**
   * 计算模块距离
   *
   * 计算每个模块到根模块的距离，用于确定生命周期钩子的调用顺序。
   * 距离越大的模块，其 onModuleInit 越早调用，onModuleDestroy 越晚调用。
   */
  public calculateModulesDistance() {
    const modulesGenerator = this.container.getModules().values();
    // 跳过 InternalCoreModule
    // 第二个元素是实际的根模块
    modulesGenerator.next();

    const rootModule = modulesGenerator.next().value!;
    if (!rootModule) {
      return;
    }

    // 将模块转换为无环连通图
    const tree = new TopologyTree(rootModule);
    tree.walk((moduleRef, depth) => {
      // 全局模块不计算距离
      if (moduleRef.isGlobal) {
        return;
      }
      moduleRef.distance = depth;
    });
  }

  /**
   * 插入导入关系
   *
   * @param related - 被导入的模块
   * @param token - 当前模块令牌
   * @param context - 上下文名称
   */
  public async insertImport(related: any, token: string, context: string) {
    if (isUndefined(related)) {
      throw new CircularDependencyException(context);
    }
    if (this.isForwardReference(related)) {
      return this.container.addImport(related.forwardRef(), token);
    }
    await this.container.addImport(related, token);
  }

  /**
   * 检查是否为自定义提供者
   *
   * @param provider - 提供者
   * @returns 是否为自定义提供者
   */
  public isCustomProvider(
    provider: Provider,
  ): provider is
    | ClassProvider
    | ValueProvider
    | FactoryProvider
    | ExistingProvider {
    return provider && !isNil((provider as any).provide);
  }

  /**
   * 插入提供者
   *
   * 将提供者注册到模块容器。对于全局增强器（APP_GUARD 等），
   * 会进行特殊处理。
   *
   * @param provider - 提供者
   * @param token - 模块令牌
   */
  public insertProvider(provider: Provider, token: string) {
    const isCustomProvider = this.isCustomProvider(provider);
    if (!isCustomProvider) {
      return this.container.addProvider(provider, token);
    }

    // 处理全局增强器
    const applyProvidersMap = this.getApplyProvidersMap();
    const providersKeys = Object.keys(applyProvidersMap);
    const type = provider.provide;

    if (!providersKeys.includes(type as string)) {
      return this.container.addProvider(provider as any, token);
    }

    // 为全局增强器生成唯一令牌
    const uuid = UuidFactory.get(type.toString());
    const providerToken = `${type as string} (UUID: ${uuid})`;

    // 获取作用域
    let scope = (provider as ClassProvider | FactoryProvider).scope;
    if (isNil(scope) && (provider as ClassProvider).useClass) {
      scope = getClassScope((provider as ClassProvider).useClass);
    }

    // 记录全局增强器信息
    this.applicationProvidersApplyMap.push({
      type,
      moduleKey: token,
      providerKey: providerToken,
      scope,
    });

    const newProvider = {
      ...provider,
      provide: providerToken,
      scope,
    } as Provider;

    const enhancerSubtype =
      ENHANCER_TOKEN_TO_SUBTYPE_MAP[
        type as
          | typeof APP_GUARD
          | typeof APP_PIPE
          | typeof APP_FILTER
          | typeof APP_INTERCEPTOR
      ];

    // 请求作用域或瞬态作用域的增强器需要作为 injectable 添加
    const factoryOrClassProvider = newProvider as
      | FactoryProvider
      | ClassProvider;
    if (this.isRequestOrTransient(factoryOrClassProvider.scope!)) {
      return this.container.addInjectable(newProvider, token, enhancerSubtype);
    }
    this.container.addProvider(newProvider, token, enhancerSubtype);
  }

  /**
   * 插入可注入的增强器
   *
   * @param injectable - 可注入的增强器
   * @param token - 模块令牌
   * @param host - 宿主类
   * @param subtype - 增强器子类型
   * @param methodKey - 方法名（可选）
   */
  public insertInjectable(
    injectable: Type<Injectable> | object,
    token: string,
    host: Type<Injectable>,
    subtype: EnhancerSubtype,
    methodKey?: string,
  ) {
    if (isFunction(injectable)) {
      // 类类型的增强器
      const instanceWrapper = this.container.addInjectable(
        injectable as Type,
        token,
        subtype,
        host,
      ) as InstanceWrapper;

      // 记录增强器元数据到依赖图
      this.graphInspector.insertEnhancerMetadataCache({
        moduleToken: token,
        classRef: host,
        enhancerInstanceWrapper: instanceWrapper,
        targetNodeId: instanceWrapper.id,
        subtype,
        methodKey,
      });
      return instanceWrapper;
    } else {
      // 实例类型的增强器
      this.graphInspector.insertEnhancerMetadataCache({
        moduleToken: token,
        classRef: host,
        enhancerRef: injectable,
        methodKey,
        subtype,
      });
    }
  }

  /**
   * 插入导出的提供者或模块
   *
   * @param toExport - 要导出的提供者或模块
   * @param token - 模块令牌
   */
  public insertExportedProviderOrModule(
    toExport: ForwardReference | DynamicModule | Type<unknown>,
    token: string,
  ) {
    const fulfilledProvider = this.isForwardReference(toExport)
      ? toExport.forwardRef()
      : toExport;
    this.container.addExportedProviderOrModule(fulfilledProvider, token);
  }

  /**
   * 插入控制器
   *
   * @param controller - 控制器类型
   * @param token - 模块令牌
   */
  public insertController(controller: Type<Controller>, token: string) {
    this.container.addController(controller, token);
  }

  /**
   * 插入或覆盖模块
   *
   * @param moduleDefinition - 模块定义
   * @param overrides - 模块覆盖配置
   * @param scope - 作用域链
   * @returns 模块引用和插入状态
   * @private
   */
  private insertOrOverrideModule(
    moduleDefinition: ModuleDefinition,
    overrides: ModuleOverride[],
    scope: Type<unknown>[],
  ): Promise<
    | {
        moduleRef: Module;
        inserted: boolean;
      }
    | undefined
  > {
    const overrideModule = this.getOverrideModuleByModule(
      moduleDefinition,
      overrides,
    );
    if (overrideModule !== undefined) {
      return this.overrideModule(
        moduleDefinition,
        overrideModule.newModule,
        scope,
      );
    }

    return this.insertModule(moduleDefinition, scope);
  }

  /**
   * 获取模块覆盖配置
   *
   * @param module - 模块定义
   * @param overrides - 覆盖配置数组
   * @returns 匹配的覆盖配置
   * @private
   */
  private getOverrideModuleByModule(
    module: ModuleDefinition,
    overrides: ModuleOverride[],
  ): ModuleOverride | undefined {
    if (this.isForwardReference(module)) {
      return overrides.find(moduleToOverride => {
        return (
          moduleToOverride.moduleToReplace === module.forwardRef() ||
          (
            moduleToOverride.moduleToReplace as ForwardReference
          ).forwardRef?.() === module.forwardRef()
        );
      });
    }

    return overrides.find(
      moduleToOverride => moduleToOverride.moduleToReplace === module,
    );
  }

  /**
   * 覆盖模块
   *
   * @param moduleToOverride - 要被覆盖的模块
   * @param newModule - 新模块
   * @param scope - 作用域链
   * @returns 模块引用和插入状态
   * @private
   */
  private async overrideModule(
    moduleToOverride: ModuleDefinition,
    newModule: ModuleDefinition,
    scope: Type<unknown>[],
  ): Promise<
    | {
        moduleRef: Module;
        inserted: boolean;
      }
    | undefined
  > {
    return this.container.replaceModule(
      this.isForwardReference(moduleToOverride)
        ? moduleToOverride.forwardRef()
        : moduleToOverride,
      this.isForwardReference(newModule) ? newModule.forwardRef() : newModule,
      scope,
    );
  }

  /**
   * 反射元数据
   *
   * @param metadataKey - 元数据键
   * @param metatype - 元类型
   * @returns 元数据数组
   */
  public reflectMetadata<T = any>(
    metadataKey: string,
    metatype: Type<any>,
  ): T[] {
    return Reflect.getMetadata(metadataKey, metatype) || [];
  }

  /**
   * 注册核心模块
   *
   * 注册 NestJS 内部核心模块，提供基础服务。
   *
   * @param overrides - 模块覆盖配置
   */
  public async registerCoreModule(overrides?: ModuleOverride[]) {
    const moduleDefinition = InternalCoreModuleFactory.create(
      this.container,
      this,
      this.container.getModuleCompiler(),
      this.container.getHttpAdapterHostRef(),
      this.graphInspector,
      overrides,
    );
    const [instance] = await this.scanForModules({
      moduleDefinition,
      overrides,
    });
    this.container.registerCoreModuleRef(instance);
  }

  /**
   * 添加作用域增强器元数据
   *
   * 将请求作用域或瞬态作用域的全局增强器添加到所有控制器的元数据存储中。
   */
  public addScopedEnhancersMetadata() {
    iterate(this.applicationProvidersApplyMap)
      .filter(wrapper => this.isRequestOrTransient(wrapper.scope!))
      .forEach(({ moduleKey, providerKey }) => {
        const modulesContainer = this.container.getModules();
        const { injectables } = modulesContainer.get(moduleKey)!;
        const instanceWrapper = injectables.get(providerKey);

        const iterableIterator = modulesContainer.values();
        iterate(iterableIterator)
          .map(moduleRef =>
            Array.from<InstanceWrapper>(moduleRef.controllers.values()).concat(
              moduleRef.entryProviders,
            ),
          )
          .flatten()
          .forEach(controllerOrEntryProvider =>
            controllerOrEntryProvider.addEnhancerMetadata(instanceWrapper!),
          );
      });
  }

  /**
   * 应用全局提供者
   *
   * 将所有注册的全局增强器（APP_GUARD、APP_PIPE 等）应用到应用配置。
   */
  public applyApplicationProviders() {
    const applyProvidersMap = this.getApplyProvidersMap();
    const applyRequestProvidersMap = this.getApplyRequestProvidersMap();

    const getInstanceWrapper = (
      moduleKey: string,
      providerKey: string,
      collectionKey: 'providers' | 'injectables',
    ) => {
      const modules = this.container.getModules();
      const collection = modules.get(moduleKey)![collectionKey];
      return collection.get(providerKey);
    };

    // 将全局增强器添加到应用配置
    this.applicationProvidersApplyMap.forEach(
      ({ moduleKey, providerKey, type, scope }) => {
        let instanceWrapper: InstanceWrapper;
        if (this.isRequestOrTransient(scope!)) {
          // 请求作用域或瞬态作用域的增强器
          instanceWrapper = getInstanceWrapper(
            moduleKey,
            providerKey,
            'injectables',
          )!;

          this.graphInspector.insertAttachedEnhancer(instanceWrapper);
          return applyRequestProvidersMap[type as string](instanceWrapper);
        }
        // 单例作用域的增强器
        instanceWrapper = getInstanceWrapper(
          moduleKey,
          providerKey,
          'providers',
        )!;
        this.graphInspector.insertAttachedEnhancer(instanceWrapper);
        applyProvidersMap[type as string](instanceWrapper.instance);
      },
    );
  }

  /**
   * 获取提供者应用映射
   *
   * 返回全局增强器的应用函数映射。
   *
   * @returns 提供者类型到应用函数的映射
   */
  public getApplyProvidersMap(): { [type: string]: Function } {
    return {
      [APP_INTERCEPTOR]: (interceptor: NestInterceptor) =>
        this.applicationConfig.addGlobalInterceptor(interceptor),
      [APP_PIPE]: (pipe: PipeTransform) =>
        this.applicationConfig.addGlobalPipe(pipe),
      [APP_GUARD]: (guard: CanActivate) =>
        this.applicationConfig.addGlobalGuard(guard),
      [APP_FILTER]: (filter: ExceptionFilter) =>
        this.applicationConfig.addGlobalFilter(filter),
    };
  }

  /**
   * 获取请求作用域提供者应用映射
   *
   * @returns 请求作用域提供者的应用函数映射
   */
  public getApplyRequestProvidersMap(): { [type: string]: Function } {
    return {
      [APP_INTERCEPTOR]: (interceptor: InstanceWrapper<NestInterceptor>) =>
        this.applicationConfig.addGlobalRequestInterceptor(interceptor),
      [APP_PIPE]: (pipe: InstanceWrapper<PipeTransform>) =>
        this.applicationConfig.addGlobalRequestPipe(pipe),
      [APP_GUARD]: (guard: InstanceWrapper<CanActivate>) =>
        this.applicationConfig.addGlobalRequestGuard(guard),
      [APP_FILTER]: (filter: InstanceWrapper<ExceptionFilter>) =>
        this.applicationConfig.addGlobalRequestFilter(filter),
    };
  }

  /**
   * 检查是否为动态模块
   *
   * @param module - 模块类型
   * @returns 是否为动态模块
   */
  public isDynamicModule(
    module: Type<any> | DynamicModule,
  ): module is DynamicModule {
    return module && !!(module as DynamicModule).module;
  }

  /**
   * 检查是否标注了 @Injectable() 装饰器
   *
   * @param metatype - 元类型
   * @returns 是否为可注入类型
   * @private
   */
  private isInjectable(metatype: Type<any>): boolean {
    return !!Reflect.getMetadata(INJECTABLE_WATERMARK, metatype);
  }

  /**
   * 检查是否标注了 @Controller() 装饰器
   *
   * @param metatype - 元类型
   * @returns 是否为控制器类型
   * @private
   */
  private isController(metatype: Type<any>): boolean {
    return !!Reflect.getMetadata(CONTROLLER_WATERMARK, metatype);
  }

  /**
   * 检查是否标注了 @Catch() 装饰器
   *
   * @param metatype - 元类型
   * @returns 是否为异常过滤器类型
   * @private
   */
  private isExceptionFilter(metatype: Type<any>): boolean {
    return !!Reflect.getMetadata(CATCH_WATERMARK, metatype);
  }

  /**
   * 检查是否为前向引用
   *
   * @param module - 模块定义
   * @returns 是否为前向引用
   * @private
   */
  private isForwardReference(
    module: ModuleDefinition,
  ): module is ForwardReference {
    return module && !!(module as ForwardReference).forwardRef;
  }

  /**
   * 检查是否为请求作用域或瞬态作用域
   *
   * @param scope - 作用域
   * @returns 是否为请求或瞬态作用域
   * @private
   */
  private isRequestOrTransient(scope: Scope): boolean {
    return scope === Scope.REQUEST || scope === Scope.TRANSIENT;
  }
}
