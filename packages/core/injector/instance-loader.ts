/**
 * 实例加载器模块
 *
 * 该模块负责协调整个应用的实例创建过程。
 * InstanceLoader 使用 Injector 来实例化所有模块中的 providers、controllers 和 injectables。
 *
 * 加载流程：
 * 1. 创建原型阶段：为所有类创建原型对象（用于处理循环依赖）
 * 2. 创建实例阶段：实际实例化所有类并注入依赖
 *
 * @example
 * ```typescript
 * // 在 NestFactory 中使用
 * const container = new NestContainer();
 * const injector = new Injector();
 * const graphInspector = new GraphInspector(container);
 * const instanceLoader = new InstanceLoader(container, injector, graphInspector);
 *
 * // 扫描模块后，创建所有实例
 * await instanceLoader.createInstancesOfDependencies();
 * ```
 *
 * @module
 */

import { Logger, LoggerService } from '@nestjs/common';
import { Controller } from '@nestjs/common/interfaces/controllers/controller.interface';
import { Injectable } from '@nestjs/common/interfaces/injectable.interface';
import { MODULE_INIT_MESSAGE } from '../helpers/messages';
import { GraphInspector } from '../inspector/graph-inspector';
import { NestContainer } from './container';
import { Injector } from './injector';
import { InternalCoreModule } from './internal-core-module/internal-core-module';
import { Module } from './module';

/**
 * 实例加载器类
 *
 * 负责在应用启动时创建所有依赖实例。
 * 这是一个两阶段过程：先创建原型，再创建实际实例。
 *
 * 为什么需要两阶段？
 * - 循环依赖处理：先创建"空壳"原型对象，再填充依赖
 * - 性能优化：原型阶段是同步的，实例阶段可以并行
 *
 * @template TInjector - 注入器类型
 *
 * @example
 * ```typescript
 * // 基本用法
 * const loader = new InstanceLoader(container, injector, graphInspector);
 *
 * // 加载所有依赖
 * await loader.createInstancesOfDependencies();
 *
 * // 使用自定义日志器
 * loader.setLogger(customLogger);
 * await loader.createInstancesOfDependencies();
 *
 * // 加载特定模块
 * const modules = container.getModules();
 * const selectedModules = new Map([...modules].filter(...));
 * await loader.createInstancesOfDependencies(selectedModules);
 * ```
 */
export class InstanceLoader<TInjector extends Injector = Injector> {
  /**
   * 构造函数
   *
   * @param container - NestJS 依赖注入容器
   * @param injector - 注入器实例
   * @param graphInspector - 图检查器（用于调试和可视化）
   * @param logger - 日志服务
   */
  constructor(
    protected readonly container: NestContainer,
    protected readonly injector: TInjector,
    protected readonly graphInspector: GraphInspector,
    private logger: LoggerService = new Logger(InstanceLoader.name, {
      timestamp: true,
    }),
  ) {}

  /**
   * 设置日志器
   *
   * @param logger - 日志器实例
   */
  public setLogger(logger: Logger) {
    this.logger = logger;
  }

  /**
   * 创建依赖实例
   *
   * 主入口方法：创建所有模块中的 providers、injectables 和 controllers 实例。
   *
   * 执行流程：
   * 1. 创建原型：为所有类创建原型对象
   * 2. 创建实例：实例化所有类，解析并注入依赖
   * 3. 检查模块图：记录依赖关系用于调试
   *
   * @param modules - 要处理的模块映射（默认为容器中的所有模块）
   * @throws 如果实例化失败，会抛出相应异常
   *
   * @example
   * ```typescript
   * // 加载所有模块
   * await instanceLoader.createInstancesOfDependencies();
   *
   * // 只加载特定模块
   * const myModules = new Map([['MyModule', myModuleRef]]);
   * await instanceLoader.createInstancesOfDependencies(myModules);
   * ```
   */
  public async createInstancesOfDependencies(
    modules: Map<string, Module> = this.container.getModules(),
  ) {
    // 阶段 1：创建原型
    this.createPrototypes(modules);

    try {
      // 阶段 2：创建实例
      await this.createInstances(modules);
    } catch (err) {
      // 失败时记录部分图信息
      this.graphInspector.inspectModules(modules);
      this.graphInspector.registerPartial(err);
      throw err;
    }

    // 成功后检查完整的模块图
    this.graphInspector.inspectModules(modules);
  }

  /**
   * 创建原型
   *
   * 为所有模块中的 providers、injectables、controllers 创建原型对象。
   * 这是同步操作，为后续的异步实例化做准备。
   *
   * @param modules - 模块映射
   * @private
   */
  private createPrototypes(modules: Map<string, Module>) {
    modules.forEach(moduleRef => {
      this.createPrototypesOfProviders(moduleRef);
      this.createPrototypesOfInjectables(moduleRef);
      this.createPrototypesOfControllers(moduleRef);
    });
  }

  /**
   * 创建实例
   *
   * 异步创建所有模块中的实例。所有模块并行处理以提高性能。
   *
   * @param modules - 模块映射
   * @private
   */
  private async createInstances(modules: Map<string, Module>) {
    await Promise.all(
      [...modules.values()].map(async moduleRef => {
        // 按顺序：提供者 -> 可注入对象 -> 控制器
        await this.createInstancesOfProviders(moduleRef);
        await this.createInstancesOfInjectables(moduleRef);
        await this.createInstancesOfControllers(moduleRef);

        // 记录模块初始化日志
        const { name } = moduleRef;
        this.isModuleWhitelisted(name) &&
          this.logger.log(MODULE_INIT_MESSAGE`${name}`);
      }),
    );
  }

  /**
   * 创建提供者原型
   *
   * @param moduleRef - 模块引用
   * @private
   */
  private createPrototypesOfProviders(moduleRef: Module) {
    const { providers } = moduleRef;
    providers.forEach(wrapper =>
      this.injector.loadPrototype<Injectable>(wrapper, providers),
    );
  }

  /**
   * 创建提供者实例
   *
   * 并行实例化模块中的所有提供者。
   *
   * @param moduleRef - 模块引用
   * @private
   */
  private async createInstancesOfProviders(moduleRef: Module) {
    const { providers } = moduleRef;
    const wrappers = [...providers.values()];
    await Promise.all(
      wrappers.map(async item => {
        await this.injector.loadProvider(item, moduleRef);
        // 检查实例包装器
        this.graphInspector.inspectInstanceWrapper(item, moduleRef);
      }),
    );
  }

  /**
   * 创建控制器原型
   *
   * @param moduleRef - 模块引用
   * @private
   */
  private createPrototypesOfControllers(moduleRef: Module) {
    const { controllers } = moduleRef;
    controllers.forEach(wrapper =>
      this.injector.loadPrototype<Controller>(wrapper, controllers),
    );
  }

  /**
   * 创建控制器实例
   *
   * 并行实例化模块中的所有控制器。
   *
   * @param moduleRef - 模块引用
   * @private
   */
  private async createInstancesOfControllers(moduleRef: Module) {
    const { controllers } = moduleRef;
    const wrappers = [...controllers.values()];
    await Promise.all(
      wrappers.map(async item => {
        await this.injector.loadController(item, moduleRef);
        this.graphInspector.inspectInstanceWrapper(item, moduleRef);
      }),
    );
  }

  /**
   * 创建可注入对象原型
   *
   * 可注入对象包括守卫、拦截器、管道等增强器。
   *
   * @param moduleRef - 模块引用
   * @private
   */
  private createPrototypesOfInjectables(moduleRef: Module) {
    const { injectables } = moduleRef;
    injectables.forEach(wrapper =>
      this.injector.loadPrototype(wrapper, injectables),
    );
  }

  /**
   * 创建可注入对象实例
   *
   * @param moduleRef - 模块引用
   * @private
   */
  private async createInstancesOfInjectables(moduleRef: Module) {
    const { injectables } = moduleRef;
    const wrappers = [...injectables.values()];
    await Promise.all(
      wrappers.map(async item => {
        await this.injector.loadInjectable(item, moduleRef);
        this.graphInspector.inspectInstanceWrapper(item, moduleRef);
      }),
    );
  }

  /**
   * 判断模块是否在白名单中
   *
   * 内部核心模块不需要日志输出。
   *
   * @param name - 模块名称
   * @returns 是否应该输出日志
   * @private
   */
  private isModuleWhitelisted(name: string): boolean {
    return name !== InternalCoreModule.name;
  }
}
