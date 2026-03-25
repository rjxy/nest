/**
 * 依赖图检查器
 *
 * GraphInspector 是 NestJS 依赖注入系统的核心检查工具，负责分析和构建
 * 整个应用程序的依赖关系图。它会遍历所有模块、提供者、控制器等组件，
 * 并将它们的关系序列化为可视化的图结构。
 *
 * 核心职责：
 * - 检查所有模块及其依赖关系
 * - 构建类之间的依赖边（构造函数注入、属性注入、装饰器）
 * - 记录入口点定义（HTTP 路由、中间件等）
 * - 处理增强器（Guards、Interceptors、Pipes、Filters）
 * - 管理部分图（应用启动失败时的错误状态）
 *
 * 在 NestJS DevTools 中的应用：
 * - 可视化展示模块依赖树
 * - 分析循环依赖问题
 * - 追踪依赖注入路径
 * - 调试未知依赖异常
 *
 * @example
 * ```typescript
 * import { GraphInspector } from './graph-inspector';
 * import { NestContainer } from '../injector/container';
 *
 * // 创建检查器实例
 * const container = new NestContainer();
 * const inspector = new GraphInspector(container);
 *
 * // 检查所有模块（在应用初始化后调用）
 * inspector.inspectModules();
 *
 * // 获取序列化后的图数据
 * const graphJson = container.serializedGraph.toJSON();
 * console.log(graphJson);
 * // 输出类似：
 * // {
 * //   nodes: { 'module-1': {...}, 'provider-1': {...} },
 * //   edges: { 'edge-1': {...} },
 * //   entrypoints: { ... }
 * // }
 * ```
 */
import { UnknownDependenciesException } from '../errors/exceptions/unknown-dependencies.exception';
import { NestContainer } from '../injector/container';
import { InstanceWrapper } from '../injector/instance-wrapper';
import { Module } from '../injector/module';
import { DeterministicUuidRegistry } from './deterministic-uuid-registry';
import { EnhancerMetadataCacheEntry } from './interfaces/enhancer-metadata-cache-entry.interface';
import { Entrypoint } from './interfaces/entrypoint.interface';
import { OrphanedEnhancerDefinition } from './interfaces/extras.interface';
import { ClassNode, Node } from './interfaces/node.interface';
import { PartialGraphHost } from './partial-graph.host';
import { SerializedGraph } from './serialized-graph';

export class GraphInspector {
  /**
   * 序列化图实例，存储所有节点和边的数据
   */
  private readonly graph: SerializedGraph;

  /**
   * 增强器元数据缓存
   * 用于临时存储增强器信息，待所有类节点插入后再处理边关系
   */
  private readonly enhancersMetadataCache =
    new Array<EnhancerMetadataCacheEntry>();

  /**
   * 构造函数
   *
   * @param container - NestJS 依赖注入容器，包含所有模块和提供者信息
   *
   * @example
   * ```typescript
   * const container = new NestContainer();
   * const inspector = new GraphInspector(container);
   * ```
   */
  constructor(private readonly container: NestContainer) {
    this.graph = container.serializedGraph;
  }

  /**
   * 检查所有模块并构建依赖图
   *
   * 该方法是检查器的核心入口，执行以下步骤：
   * 1. 遍历所有模块，为每个模块创建节点
   * 2. 为模块中的所有类（providers、controllers、injectables）创建节点
   * 3. 创建模块间的导入关系边
   * 4. 处理缓存的增强器元数据，创建增强器相关的边
   * 5. 清理确定性 UUID 注册表
   *
   * @param modules - 要检查的模块集合，默认为容器中的所有模块
   *
   * @example
   * ```typescript
   * // 检查所有模块
   * inspector.inspectModules();
   *
   * // 检查特定模块集合
   * const modules = new Map();
   * modules.set('AppModule', appModule);
   * inspector.inspectModules(modules);
   * ```
   */
  public inspectModules(
    modules: Map<string, Module> = this.container.getModules(),
  ) {
    for (const moduleRef of modules.values()) {
      this.insertModuleNode(moduleRef);
      this.insertClassNodes(moduleRef);
      this.insertModuleToModuleEdges(moduleRef);
    }

    this.enhancersMetadataCache.forEach(entry =>
      this.insertEnhancerEdge(entry),
    );

    DeterministicUuidRegistry.clear();
  }

  /**
   * 注册部分图（错误状态）
   *
   * 当应用启动过程中发生错误（如依赖解析失败）时调用此方法。
   * 它会将当前已构建的部分图保存下来，便于调试和错误分析。
   *
   * @param error - 导致应用启动失败的错误对象
   *
   * @example
   * ```typescript
   * try {
   *   await app.init();
   * } catch (error) {
   *   // 保存部分图用于调试
   *   inspector.registerPartial(error);
   *
   *   // 可以通过 PartialGraphHost 获取部分图数据
   *   console.log(PartialGraphHost.toJSON());
   * }
   * ```
   */
  public registerPartial(error: unknown) {
    this.graph.status = 'partial';

    if (error instanceof UnknownDependenciesException) {
      this.graph.metadata = {
        cause: {
          type: 'unknown-dependencies',
          context: error.context,
          moduleId: error.moduleRef?.id,
          nodeId: error.metadata?.id,
        },
      };
    } else {
      this.graph.metadata = {
        cause: {
          type: 'unknown',
          error,
        },
      };
    }
    PartialGraphHost.register(this.graph);
  }

  /**
   * 检查实例包装器的依赖关系
   *
   * 分析单个实例包装器（InstanceWrapper）的依赖关系，
   * 包括构造函数注入和属性注入两种方式。
   *
   * @param source - 要检查的实例包装器
   * @param moduleRef - 实例所属的模块引用
   *
   * @example
   * ```typescript
   * // 检查 UserService 的依赖
   * const userServiceWrapper = moduleRef.providers.get(UserService);
   * inspector.inspectInstanceWrapper(userServiceWrapper, moduleRef);
   *
   * // 这会分析 UserService 的:
   * // - 构造函数参数注入（@Inject() 装饰的参数）
   * // - 属性注入（@Inject() 装饰的属性）
   * ```
   */
  public inspectInstanceWrapper<T = any>(
    source: InstanceWrapper<T>,
    moduleRef: Module,
  ) {
    const ctorMetadata = source.getCtorMetadata();
    ctorMetadata?.forEach((target, index) =>
      this.insertClassToClassEdge(
        source,
        target,
        moduleRef,
        index,
        'constructor',
      ),
    );

    const propertiesMetadata = source.getPropertiesMetadata();
    propertiesMetadata?.forEach(({ key, wrapper: target }) =>
      this.insertClassToClassEdge(source, target, moduleRef, key, 'property'),
    );
  }

  /**
   * 缓存增强器元数据
   *
   * 将增强器（Guard、Interceptor、Pipe、Filter）的元数据添加到缓存中，
   * 待所有类节点创建完成后再统一处理边关系。
   *
   * @param entry - 增强器元数据缓存条目
   *
   * @example
   * ```typescript
   * inspector.insertEnhancerMetadataCache({
   *   moduleToken: 'AppModule',
   *   classRef: UserController,
   *   methodKey: 'findAll',
   *   enhancerInstanceWrapper: authGuardWrapper,
   *   subtype: EnhancerSubtype.GUARD
   * });
   * ```
   */
  public insertEnhancerMetadataCache(entry: EnhancerMetadataCacheEntry) {
    this.enhancersMetadataCache.push(entry);
  }

  /**
   * 插入孤立增强器定义
   *
   * 记录通过 app.useGlobalXxx() 方法注册的全局增强器。
   * 这些增强器没有与特定控制器/方法关联，被称为"孤立增强器"。
   *
   * @param entry - 孤立增强器定义
   *
   * @example
   * ```typescript
   * // 当使用 app.useGlobalGuards(new AuthGuard()) 时
   * inspector.insertOrphanedEnhancer({
   *   subtype: EnhancerSubtype.GUARD,
   *   ref: authGuardInstance
   * });
   * ```
   */
  public insertOrphanedEnhancer(entry: OrphanedEnhancerDefinition) {
    this.graph.insertOrphanedEnhancer({
      ...entry,
      ref: entry.ref?.constructor?.name ?? 'Object',
    });
  }

  /**
   * 插入已附加的增强器
   *
   * 记录通过 APP_GUARD、APP_INTERCEPTOR 等 token 注册的全局增强器。
   * 这些增强器有对应的依赖注入节点。
   *
   * @param wrapper - 增强器的实例包装器
   *
   * @example
   * ```typescript
   * // 当使用 { provide: APP_GUARD, useClass: AuthGuard } 注册时
   * const guardWrapper = moduleRef.providers.get(AuthGuard);
   * inspector.insertAttachedEnhancer(guardWrapper);
   * ```
   */
  public insertAttachedEnhancer(wrapper: InstanceWrapper) {
    const existingNode = this.graph.getNodeById(wrapper.id)!;
    existingNode.metadata.global = true;

    this.graph.insertAttachedEnhancer(existingNode.id);
  }

  /**
   * 插入入口点定义
   *
   * 记录应用程序的入口点（如 HTTP 路由、WebSocket 网关等）。
   * 入口点定义了外部请求如何进入应用程序。
   *
   * @param definition - 入口点定义
   * @param parentId - 父节点 ID（通常是控制器节点）
   *
   * @example
   * ```typescript
   * // 记录 GET /users 路由
   * inspector.insertEntrypointDefinition(
   *   {
   *     type: 'http',
   *     methodName: 'findAll',
   *     className: 'UserController',
   *     classNodeId: userControllerWrapper.id,
   *     metadata: {
   *       key: 'GET /users',
   *       path: '/users',
   *       requestMethod: 'GET'
   *     }
   *   },
   *   moduleRef.id
   * );
   * ```
   */
  public insertEntrypointDefinition<T>(
    definition: Entrypoint<T>,
    parentId: string,
  ) {
    definition = {
      ...definition,
      id: `${definition.classNodeId}_${definition.methodName}`,
    };
    this.graph.insertEntrypoint(definition, parentId);
  }

  /**
   * 插入类节点
   *
   * 为提供者、控制器或可注入项创建图节点，包含详细的元数据信息。
   *
   * @param moduleRef - 类所属的模块引用
   * @param wrapper - 类的实例包装器
   * @param type - 节点类型（provider | controller | injectable）
   *
   * @example
   * ```typescript
   * // 插入 UserService 提供者节点
   * const userServiceWrapper = moduleRef.providers.get(UserService);
   * inspector.insertClassNode(moduleRef, userServiceWrapper, 'provider');
   *
   * // 插入 UserController 控制器节点
   * const userControllerWrapper = moduleRef.controllers.get(UserController);
   * inspector.insertClassNode(moduleRef, userControllerWrapper, 'controller');
   * ```
   */
  public insertClassNode(
    moduleRef: Module,
    wrapper: InstanceWrapper,
    type: Exclude<Node['metadata']['type'], 'module'>,
  ) {
    this.graph.insertNode({
      id: wrapper.id,
      label: wrapper.name,
      parent: moduleRef.id,
      metadata: {
        type,
        internal: wrapper.metatype === moduleRef.metatype,
        sourceModuleName: moduleRef.name,
        durable: wrapper.isDependencyTreeDurable(),
        static: wrapper.isDependencyTreeStatic(),
        scope: wrapper.scope!,
        transient: wrapper.isTransient,
        exported: moduleRef.exports.has(wrapper.token),
        token: wrapper.token,
        subtype: wrapper.subtype,
        initTime: wrapper.initTime!,
      },
    });
  }

  /**
   * 插入模块节点
   *
   * 为模块创建图节点，记录模块的基本信息和元数据。
   *
   * @param moduleRef - 模块引用
   */
  private insertModuleNode(moduleRef: Module) {
    const dynamicMetadata = this.container.getDynamicMetadataByToken(
      moduleRef.token,
    );
    const node: Node = {
      id: moduleRef.id,
      label: moduleRef.name,
      metadata: {
        type: 'module',
        global: moduleRef.isGlobal,
        dynamic: !!dynamicMetadata,
        internal: moduleRef.name === 'InternalCoreModule',
      },
    };
    this.graph.insertNode(node);
  }

  /**
   * 插入模块到模块的边
   *
   * 为模块的导入关系创建边，表示模块之间的依赖关系。
   *
   * @param moduleRef - 源模块引用
   */
  private insertModuleToModuleEdges(moduleRef: Module) {
    for (const targetModuleRef of moduleRef.imports) {
      this.graph.insertEdge({
        source: moduleRef.id,
        target: targetModuleRef.id,
        metadata: {
          type: 'module-to-module',
          sourceModuleName: moduleRef.name,
          targetModuleName: targetModuleRef.name,
        },
      });
    }
  }

  /**
   * 插入增强器边
   *
   * 根据缓存的增强器元数据创建类到类的依赖边，
   * 并更新目标节点的增强器元数据。
   *
   * @param entry - 增强器元数据缓存条目
   */
  private insertEnhancerEdge(entry: EnhancerMetadataCacheEntry) {
    const moduleRef = this.container.getModuleByKey(entry.moduleToken)!;
    const sourceInstanceWrapper =
      moduleRef.controllers.get(entry.classRef) ??
      moduleRef.providers.get(entry.classRef)!;
    const existingSourceNode = this.graph.getNodeById(
      sourceInstanceWrapper.id,
    ) as ClassNode;
    const enhancers = existingSourceNode.metadata.enhancers ?? [];

    if (entry.enhancerInstanceWrapper) {
      this.insertClassToClassEdge(
        sourceInstanceWrapper,
        entry.enhancerInstanceWrapper,
        moduleRef,
        undefined,
        'decorator',
      );

      enhancers.push({
        id: entry.enhancerInstanceWrapper.id,
        methodKey: entry.methodKey,
        subtype: entry.subtype,
      });
    } else {
      const name =
        entry.enhancerRef!.constructor?.name ??
        (entry.enhancerRef as Function).name;

      enhancers.push({
        name,
        methodKey: entry.methodKey,
        subtype: entry.subtype,
      });
    }
    existingSourceNode.metadata.enhancers = enhancers;
  }

  /**
   * 插入类到类的边
   *
   * 创建表示类之间依赖关系的边，可以是构造函数注入、属性注入或装饰器关系。
   *
   * @param source - 源类的实例包装器
   * @param target - 目标类的实例包装器
   * @param moduleRef - 源类所属的模块引用
   * @param keyOrIndex - 依赖的键（属性名）或索引（构造函数参数位置）
   * @param injectionType - 注入类型（constructor | property | decorator）
   */
  private insertClassToClassEdge<T>(
    source: InstanceWrapper<T>,
    target: InstanceWrapper,
    moduleRef: Module,
    keyOrIndex: number | string | symbol | undefined,
    injectionType: 'constructor' | 'property' | 'decorator',
  ) {
    this.graph.insertEdge({
      source: source.id,
      target: target.id,
      metadata: {
        type: 'class-to-class',
        sourceModuleName: moduleRef.name,
        sourceClassName: source.name,
        targetClassName: target.name,
        sourceClassToken: source.token,
        targetClassToken: target.token,
        targetModuleName: target.host?.name as string,
        keyOrIndex,
        injectionType,
      },
    });
  }

  /**
   * 插入类节点集合
   *
   * 为模块中的所有提供者、可注入项和控制器创建图节点。
   *
   * @param moduleRef - 模块引用
   */
  private insertClassNodes(moduleRef: Module) {
    moduleRef.providers.forEach(value =>
      this.insertClassNode(moduleRef, value, 'provider'),
    );
    moduleRef.injectables.forEach(value =>
      this.insertClassNode(moduleRef, value, 'injectable'),
    );
    moduleRef.controllers.forEach(value =>
      this.insertClassNode(moduleRef, value, 'controller'),
    );
  }
}
