/**
 * 内部核心模块工厂
 *
 * InternalCoreModuleFactory 负责创建和配置 InternalCoreModule。
 * 它在应用启动时被调用，注册框架核心服务。
 *
 * 注册的核心服务：
 * - ExternalContextCreator: 外部上下文创建器
 * - ModulesContainer: 模块容器
 * - HttpAdapterHost: HTTP 适配器宿主
 * - LazyModuleLoader: 延迟模块加载器
 * - SerializedGraph: 序列化图（用于调试）
 *
 * @example
 * ```typescript
 * // 在 NestFactoryStatic 中使用
 * const internalModule = InternalCoreModuleFactory.create(
 *   container,
 *   scanner,
 *   moduleCompiler,
 *   httpAdapterHost,
 *   graphInspector
 * );
 * ```
 *
 * @module
 */

import { Logger } from '@nestjs/common';
import { ExternalContextCreator } from '../../helpers/external-context-creator';
import { HttpAdapterHost } from '../../helpers/http-adapter-host';
import { GraphInspector } from '../../inspector/graph-inspector';
import { InitializeOnPreviewAllowlist } from '../../inspector/initialize-on-preview.allowlist';
import { SerializedGraph } from '../../inspector/serialized-graph';
import { ModuleOverride } from '../../interfaces/module-override.interface';
import { DependenciesScanner } from '../../scanner';
import { ModuleCompiler } from '../compiler';
import { NestContainer } from '../container';
import { Injector } from '../injector';
import { InstanceLoader } from '../instance-loader';
import { LazyModuleLoader } from '../lazy-module-loader/lazy-module-loader';
import { ModulesContainer } from '../modules-container';
import { InternalCoreModule } from './internal-core-module';

/**
 * 内部核心模块工厂类
 *
 * 静态工厂类，用于创建配置完整的 InternalCoreModule。
 *
 * @example
 * ```typescript
 * // 创建内部核心模块
 * const coreModule = InternalCoreModuleFactory.create(
 *   container,
 *   scanner,
 *   moduleCompiler,
 *   httpAdapterHost,
 *   graphInspector,
 *   moduleOverrides
 * );
 *
 * // 之后可以在任何模块中注入这些服务
 * @Injectable()
 * class MyService {
 *   constructor(
 *     private httpAdapterHost: HttpAdapterHost,
 *     private lazyModuleLoader: LazyModuleLoader
 *   ) {}
 * }
 * ```
 */
export class InternalCoreModuleFactory {
  /**
   * 创建内部核心模块
   *
   * 创建并配置包含所有核心服务的动态模块。
   *
   * @param container - NestJS 依赖注入容器
   * @param scanner - 依赖扫描器
   * @param moduleCompiler - 模块编译器
   * @param httpAdapterHost - HTTP 适配器宿主
   * @param graphInspector - 图检查器
   * @param moduleOverrides - 模块覆盖配置（可选）
   * @returns 配置完成的动态模块
   *
   * @example
   * ```typescript
   * // 标准创建流程
   * const coreModule = InternalCoreModuleFactory.create(
   *   container,
   *   scanner,
   *   moduleCompiler,
   *   httpAdapterHost,
   *   graphInspector
   * );
   *
   * // 注册的服务可以这样使用：
   *
   * // 1. ExternalContextCreator - 创建外部执行上下文
   * @Injectable()
   * class CustomContextService {
   *   constructor(private contextCreator: ExternalContextCreator) {}
   * }
   *
   * // 2. ModulesContainer - 访问所有模块
   * @Injectable()
   * class ModuleDiscoveryService {
   *   constructor(private modulesContainer: ModulesContainer) {
   *     this.modulesContainer.forEach((module, key) => {
   *       console.log(module.name);
   *     });
   *   }
   * }
   *
   * // 3. HttpAdapterHost - 访问底层 HTTP 框架
   * @Injectable()
   * class FrameworkService {
   *   constructor(private httpAdapterHost: HttpAdapterHost) {
   *     const app = this.httpAdapterHost.httpAdapter.getInstance();
   *   }
   * }
   *
   * // 4. LazyModuleLoader - 延迟加载模块
   * @Injectable()
   * class FeatureLoader {
   *   constructor(private lazyModuleLoader: LazyModuleLoader) {}
   *
   *   async loadFeature() {
   *     const moduleRef = await this.lazyModuleLoader.load(() => FeatureModule);
   *     const service = moduleRef.get(FeatureService);
   *   }
   * }
   *
   * // 5. SerializedGraph - 访问依赖图（用于调试）
   * @Injectable()
   * class DebugService {
   *   constructor(private serializedGraph: SerializedGraph) {
   *     console.log(this.serializedGraph.toString());
   *   }
   * }
   * ```
   */
  static create(
    container: NestContainer,
    scanner: DependenciesScanner,
    moduleCompiler: ModuleCompiler,
    httpAdapterHost: HttpAdapterHost,
    graphInspector: GraphInspector,
    moduleOverrides?: ModuleOverride[],
  ) {
    /**
     * 延迟模块加载器工厂函数
     * 创建用于按需加载模块的 LazyModuleLoader 实例
     */
    const lazyModuleLoaderFactory = () => {
      const logger = new Logger(LazyModuleLoader.name, {
        timestamp: false,
      });
      const injector = new Injector({
        preview: container.contextOptions?.preview!,
        instanceDecorator:
          container.contextOptions?.instrument?.instanceDecorator,
      });
      const instanceLoader = new InstanceLoader(
        container,
        injector,
        graphInspector,
        logger,
      );
      return new LazyModuleLoader(
        scanner,
        instanceLoader,
        moduleCompiler,
        container.getModules(),
        moduleOverrides,
      );
    };

    // 将 InternalCoreModule 添加到预览初始化白名单
    InitializeOnPreviewAllowlist.add(InternalCoreModule);

    // 注册所有核心提供者
    return InternalCoreModule.register([
      {
        provide: ExternalContextCreator,
        useFactory: () => ExternalContextCreator.fromContainer(container),
      },
      {
        provide: ModulesContainer,
        useFactory: () => container.getModules(),
      },
      {
        provide: HttpAdapterHost,
        useFactory: () => httpAdapterHost,
      },
      {
        provide: LazyModuleLoader,
        useFactory: lazyModuleLoaderFactory,
      },
      {
        provide: SerializedGraph,
        useFactory: () => container.serializedGraph,
      },
    ]);
  }
}
