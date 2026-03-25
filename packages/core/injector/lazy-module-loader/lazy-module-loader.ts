/**
 * 延迟模块加载器模块
 *
 * LazyModuleLoader 允许在应用运行时动态加载模块。
 * 这对于以下场景非常有用：
 * - 按需加载功能模块以减少启动时间
 * - 条件加载模块（基于配置或权限）
 * - 微服务中的动态模块加载
 *
 * @example
 * ```typescript
 * @Injectable()
 * class FeatureService {
 *   constructor(private lazyModuleLoader: LazyModuleLoader) {}
 *
 *   async loadAnalytics() {
 *     // 延迟加载分析模块
 *     const moduleRef = await this.lazyModuleLoader.load(() => AnalyticsModule);
 *
 *     // 获取模块中的服务
 *     const analyticsService = moduleRef.get(AnalyticsService);
 *     await analyticsService.track('page_view');
 *   }
 * }
 * ```
 *
 * @module
 */

import { DynamicModule, Type } from '@nestjs/common';
import { ModuleOverride } from '../../interfaces/module-override.interface';
import { DependenciesScanner } from '../../scanner';
import { ModuleCompiler } from '../compiler';
import { SilentLogger } from '../helpers/silent-logger';
import { InstanceLoader } from '../instance-loader';
import { Module } from '../module';
import { ModuleRef } from '../module-ref';
import { ModulesContainer } from '../modules-container';
import { LazyModuleLoaderLoadOptions } from './lazy-module-loader-options.interface';

/**
 * 延迟模块加载器类
 *
 * 提供在运行时动态加载模块的能力。
 * 加载的模块会被完全初始化，包括依赖解析和实例创建。
 *
 * @example
 * ```typescript
 * // 基本用法
 * @Injectable()
 * class DynamicFeatureService {
 *   constructor(private lazyModuleLoader: LazyModuleLoader) {}
 *
 *   async loadFeature() {
 *     // 加载模块
 *     const moduleRef = await this.lazyModuleLoader.load(() => FeatureModule);
 *
 *     // 使用模块中的服务
 *     const featureService = moduleRef.get(FeatureService);
 *     return featureService.doSomething();
 *   }
 * }
 *
 * // 加载动态模块
 * async loadDynamicModule() {
 *   const moduleRef = await this.lazyModuleLoader.load(() =>
 *     ConfigModule.forRoot({ isGlobal: true })
 *   );
 * }
 *
 * // 静默加载（无日志输出）
 * async loadSilently() {
 *   const moduleRef = await this.lazyModuleLoader.load(
 *     () => QuietModule,
 *     { logger: false }
 *   );
 * }
 *
 * // 异步模块加载
 * async loadAsyncModule() {
 *   const moduleRef = await this.lazyModuleLoader.load(async () => {
 *     const { HeavyModule } = await import('./heavy.module');
 *     return HeavyModule;
 *   });
 * }
 * ```
 */
export class LazyModuleLoader {
  /**
   * 构造函数
   *
   * @param dependenciesScanner - 依赖扫描器
   * @param instanceLoader - 实例加载器
   * @param moduleCompiler - 模块编译器
   * @param modulesContainer - 模块容器
   * @param moduleOverrides - 模块覆盖配置（可选）
   */
  constructor(
    private readonly dependenciesScanner: DependenciesScanner,
    private readonly instanceLoader: InstanceLoader,
    private readonly moduleCompiler: ModuleCompiler,
    private readonly modulesContainer: ModulesContainer,
    private readonly moduleOverrides?: ModuleOverride[],
  ) {}

  /**
   * 加载模块
   *
   * 动态加载并初始化一个模块。如果模块已经加载，返回现有的模块引用。
   *
   * @param loaderFn - 返回模块类或动态模块定义的加载函数
   * @param loadOpts - 加载选项
   * @returns Promise 模块引用
   *
   * @example
   * ```typescript
   * // 加载静态模块
   * const moduleRef = await lazyModuleLoader.load(() => UserModule);
   *
   * // 加载动态模块
   * const moduleRef = await lazyModuleLoader.load(() =>
   *   DatabaseModule.forRoot({ host: 'localhost' })
   * );
   *
   * // 使用动态导入
   * const moduleRef = await lazyModuleLoader.load(async () => {
   *   const { FeatureModule } = await import('./feature/feature.module');
   *   return FeatureModule;
   * });
   *
   * // 静默加载
   * const moduleRef = await lazyModuleLoader.load(
   *   () => Module,
   *   { logger: false }
   * );
   *
   * // 使用加载的模块
   * const service = moduleRef.get(MyService);
   * const result = await service.execute();
   * ```
   */
  public async load(
    loaderFn: () =>
      | Promise<Type<unknown> | DynamicModule>
      | Type<unknown>
      | DynamicModule,
    loadOpts?: LazyModuleLoaderLoadOptions,
  ): Promise<ModuleRef> {
    // 配置日志选项
    this.registerLoggerConfiguration(loadOpts);

    // 执行加载函数获取模块定义
    const moduleClassOrDynamicDefinition = await loaderFn();

    // 扫描模块依赖
    const moduleInstances = await this.dependenciesScanner.scanForModules({
      moduleDefinition: moduleClassOrDynamicDefinition,
      overrides: this.moduleOverrides,
      lazy: true,
    });

    // 如果模块已加载，从现有容器中获取引用
    if (moduleInstances.length === 0) {
      const { token } = await this.moduleCompiler.compile(
        moduleClassOrDynamicDefinition,
      );
      const moduleInstance = this.modulesContainer.get(token)!;
      return moduleInstance && this.getTargetModuleRef(moduleInstance);
    }

    // 创建延迟加载模块的容器
    const lazyModulesContainer =
      this.createLazyModulesContainer(moduleInstances);

    // 扫描模块依赖
    await this.dependenciesScanner.scanModulesForDependencies(
      lazyModulesContainer,
    );

    // 创建依赖实例
    await this.instanceLoader.createInstancesOfDependencies(
      lazyModulesContainer,
    );

    // 返回目标模块的引用
    const [targetModule] = moduleInstances;
    return this.getTargetModuleRef(targetModule);
  }

  /**
   * 注册日志配置
   *
   * @param loadOpts - 加载选项
   * @private
   */
  private registerLoggerConfiguration(loadOpts?: LazyModuleLoaderLoadOptions) {
    if (loadOpts?.logger === false) {
      this.instanceLoader.setLogger(new SilentLogger());
    }
  }

  /**
   * 创建延迟模块容器
   *
   * @param moduleInstances - 模块实例数组
   * @returns 模块映射
   * @private
   */
  private createLazyModulesContainer(
    moduleInstances: Module[],
  ): Map<string, Module> {
    // 去重
    moduleInstances = Array.from(new Set(moduleInstances));
    return new Map(moduleInstances.map(ref => [ref.token, ref]));
  }

  /**
   * 获取目标模块引用
   *
   * @param moduleInstance - 模块实例
   * @returns ModuleRef 实例
   * @private
   */
  private getTargetModuleRef(moduleInstance: Module): ModuleRef {
    const moduleRefInstanceWrapper = moduleInstance.getProviderByKey(ModuleRef);
    return moduleRefInstanceWrapper.instance;
  }
}
