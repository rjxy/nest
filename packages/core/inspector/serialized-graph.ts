/**
 * 序列化图
 *
 * SerializedGraph 是 NestJS 依赖注入图的核心数据结构，用于存储和管理
 * 应用程序中所有模块、提供者、控制器之间的依赖关系。该类提供了完整的
 * 图数据存储、查询和序列化功能。
 *
 * 图结构概述：
 * - 节点（Nodes）：表示模块、提供者、控制器等实体
 * - 边（Edges）：表示实体之间的依赖关系（模块导入、依赖注入等）
 * - 入口点（Entrypoints）：表示应用的外部访问点（HTTP 路由等）
 * - 额外信息（Extras）：存储全局增强器等附加信息
 *
 * 核心功能：
 * - 节点和边的增删改查
 * - 自动标记内部提供者
 * - JSON 序列化和字符串输出
 * - 支持完整图和部分图状态
 *
 * @example
 * ```typescript
 * import { SerializedGraph } from './serialized-graph';
 *
 * const graph = new SerializedGraph();
 *
 * // 插入模块节点
 * graph.insertNode({
 *   id: 'module-1',
 *   label: 'AppModule',
 *   metadata: {
 *     type: 'module',
 *     global: false,
 *     dynamic: false,
 *     internal: false
 *   }
 * });
 *
 * // 插入提供者节点
 * graph.insertNode({
 *   id: 'provider-1',
 *   label: 'UserService',
 *   parent: 'module-1',
 *   metadata: {
 *     type: 'provider',
 *     scope: Scope.DEFAULT,
 *     // ... 其他元数据
 *   }
 * });
 *
 * // 插入依赖边
 * graph.insertEdge({
 *   source: 'provider-1',
 *   target: 'provider-2',
 *   metadata: {
 *     type: 'class-to-class',
 *     injectionType: 'constructor',
 *     // ... 其他元数据
 *   }
 * });
 *
 * // 序列化为 JSON
 * const json = graph.toJSON();
 * console.log(json);
 * ```
 */
import { InjectionToken } from '@nestjs/common';
import { ApplicationConfig } from '../application-config';
import { ExternalContextCreator } from '../helpers/external-context-creator';
import { HttpAdapterHost } from '../helpers/http-adapter-host';
import { INQUIRER } from '../injector/inquirer/inquirer-constants';
import { LazyModuleLoader } from '../injector/lazy-module-loader/lazy-module-loader';
import { ModuleRef } from '../injector/module-ref';
import { ModulesContainer } from '../injector/modules-container';
import { REQUEST } from '../router/request/request-constants';
import { Reflector } from '../services/reflector.service';
import { DeterministicUuidRegistry } from './deterministic-uuid-registry';
import { Edge } from './interfaces/edge.interface';
import { Entrypoint } from './interfaces/entrypoint.interface';
import {
  Extras,
  OrphanedEnhancerDefinition,
} from './interfaces/extras.interface';
import { Node } from './interfaces/node.interface';
import { SerializedGraphJson } from './interfaces/serialized-graph-json.interface';
import { SerializedGraphMetadata } from './interfaces/serialized-graph-metadata.interface';

/**
 * 图的状态类型
 * - 'complete': 完整图，应用成功初始化
 * - 'partial': 部分图，应用初始化过程中发生错误
 */
export type SerializedGraphStatus = 'partial' | 'complete';

/**
 * 工具类型：将 id 字段变为可选
 * 用于边的插入，允许自动生成 ID
 */
type WithOptionalId<T extends Record<'id', string>> = Omit<T, 'id'> &
  Partial<Pick<T, 'id'>>;

export class SerializedGraph {
  /**
   * 节点存储映射表
   * key: 节点 ID
   * value: 节点对象
   */
  private readonly nodes = new Map<string, Node>();

  /**
   * 边存储映射表
   * key: 边 ID
   * value: 边对象
   */
  private readonly edges = new Map<string, Edge>();

  /**
   * 入口点存储映射表
   * key: 父节点 ID（通常是模块 ID）
   * value: 该模块下的入口点数组
   */
  private readonly entrypoints = new Map<string, Entrypoint<unknown>[]>();

  /**
   * 额外信息存储
   * 包含孤立增强器和已附加增强器
   */
  private readonly extras: Extras = {
    orphanedEnhancers: [],
    attachedEnhancers: [],
  };

  /**
   * 图的当前状态
   * 默认为 'complete'，发生错误时变为 'partial'
   */
  private _status: SerializedGraphStatus = 'complete';

  /**
   * 图的元数据
   * 通常包含错误信息（在 partial 状态下）
   */
  private _metadata?: SerializedGraphMetadata;

  /**
   * NestJS 内部提供者列表
   *
   * 这些是 NestJS 框架内部使用的提供者，在图中会被标记为 internal: true。
   * 标记内部提供者有助于：
   * - 在可视化工具中区分框架内部依赖和用户定义依赖
   * - 过滤掉不需要关注的内部实现细节
   * - 简化依赖关系图的展示
   *
   * @example
   * ```typescript
   * // 以下提供者会被自动标记为内部提供者：
   * // - ApplicationConfig: 应用配置
   * // - ModuleRef: 模块引用
   * // - HttpAdapterHost: HTTP 适配器宿主
   * // - LazyModuleLoader: 懒加载模块加载器
   * // - ExternalContextCreator: 外部上下文创建器
   * // - ModulesContainer: 模块容器
   * // - Reflector: 反射器
   * // - SerializedGraph: 序列化图本身
   * // - REQUEST: 请求作用域 token
   * // - INQUIRER: 查询者 token
   * ```
   */
  private static readonly INTERNAL_PROVIDERS: Array<InjectionToken> = [
    ApplicationConfig,
    ModuleRef,
    HttpAdapterHost,
    LazyModuleLoader,
    ExternalContextCreator,
    ModulesContainer,
    Reflector,
    SerializedGraph,
    HttpAdapterHost.name,
    Reflector.name,
    REQUEST,
    INQUIRER,
  ];

  /**
   * 设置图的状态
   *
   * @example
   * ```typescript
   * graph.status = 'partial';  // 标记为部分图
   * ```
   */
  set status(status: SerializedGraphStatus) {
    this._status = status;
  }

  /**
   * 设置图的元数据
   *
   * @example
   * ```typescript
   * graph.metadata = {
   *   cause: {
   *     type: 'unknown-dependencies',
   *     context: { ... },
   *     moduleId: 'module-1',
   *     nodeId: 'provider-1'
   *   }
   * };
   * ```
   */
  set metadata(metadata: SerializedGraphMetadata) {
    this._metadata = metadata;
  }

  /**
   * 插入节点
   *
   * 将节点添加到图中。如果是内部提供者，会自动标记 internal: true。
   * 如果节点已存在（ID 重复），返回已存在的节点。
   *
   * @param nodeDefinition - 要插入的节点定义
   * @returns 插入的节点或已存在的节点
   *
   * @example
   * ```typescript
   * // 插入普通提供者节点
   * const node = graph.insertNode({
   *   id: 'user-service-1',
   *   label: 'UserService',
   *   parent: 'app-module-1',
   *   metadata: {
   *     type: 'provider',
   *     scope: Scope.DEFAULT,
   *     durable: false,
   *     static: true,
   *     transient: false,
   *     exported: true,
   *     token: UserService,
   *     initTime: 15
   *   }
   * });
   *
   * // 内部提供者会被自动标记
   * graph.insertNode({
   *   id: 'reflector-1',
   *   label: 'Reflector',
   *   parent: 'internal-core-module',
   *   metadata: {
   *     type: 'provider',
   *     token: Reflector,  // 内部提供者 token
   *     // ... internal 会被自动设置为 true
   *   }
   * });
   * ```
   */
  public insertNode(nodeDefinition: Node) {
    if (
      nodeDefinition.metadata.type === 'provider' &&
      SerializedGraph.INTERNAL_PROVIDERS.includes(nodeDefinition.metadata.token)
    ) {
      nodeDefinition.metadata = {
        ...nodeDefinition.metadata,
        internal: true,
      };
    }
    if (this.nodes.has(nodeDefinition.id)) {
      return this.nodes.get(nodeDefinition.id);
    }
    this.nodes.set(nodeDefinition.id, nodeDefinition);
    return nodeDefinition;
  }

  /**
   * 插入边
   *
   * 将依赖关系边添加到图中。如果涉及内部提供者，会自动标记 internal: true。
   * 如果未提供 ID，会根据边定义自动生成确定性 ID。
   *
   * @param edgeDefinition - 要插入的边定义（ID 可选）
   * @returns 插入的边对象（包含 ID）
   *
   * @example
   * ```typescript
   * // 插入模块间的导入关系
   * graph.insertEdge({
   *   source: 'app-module',
   *   target: 'user-module',
   *   metadata: {
   *     type: 'module-to-module',
   *     sourceModuleName: 'AppModule',
   *     targetModuleName: 'UserModule'
   *   }
   * });
   *
   * // 插入类之间的依赖关系（构造函数注入）
   * graph.insertEdge({
   *   source: 'user-controller',
   *   target: 'user-service',
   *   metadata: {
   *     type: 'class-to-class',
   *     sourceModuleName: 'UserModule',
   *     targetModuleName: 'UserModule',
   *     sourceClassName: 'UserController',
   *     targetClassName: 'UserService',
   *     sourceClassToken: UserController,
   *     targetClassToken: UserService,
   *     injectionType: 'constructor',
   *     keyOrIndex: 0  // 构造函数第一个参数
   *   }
   * });
   * ```
   */
  public insertEdge(edgeDefinition: WithOptionalId<Edge>) {
    if (
      edgeDefinition.metadata.type === 'class-to-class' &&
      (SerializedGraph.INTERNAL_PROVIDERS.includes(
        edgeDefinition.metadata.sourceClassToken,
      ) ||
        SerializedGraph.INTERNAL_PROVIDERS.includes(
          edgeDefinition.metadata.targetClassToken,
        ))
    ) {
      edgeDefinition.metadata = {
        ...edgeDefinition.metadata,
        internal: true,
      };
    }
    const id =
      edgeDefinition.id ?? this.generateUuidByEdgeDefinition(edgeDefinition);
    const edge = {
      ...edgeDefinition,
      id,
    };
    this.edges.set(id, edge);
    return edge;
  }

  /**
   * 插入入口点
   *
   * 将入口点（如 HTTP 路由）添加到指定父节点下。
   *
   * @param definition - 入口点定义
   * @param parentId - 父节点 ID（通常是模块 ID）
   *
   * @example
   * ```typescript
   * // 添加 HTTP 入口点
   * graph.insertEntrypoint(
   *   {
   *     id: 'user-controller_findAll',
   *     type: 'http',
   *     methodName: 'findAll',
   *     className: 'UserController',
   *     classNodeId: 'user-controller-1',
   *     metadata: {
   *       key: 'GET /users',
   *       path: '/users',
   *       requestMethod: 'GET'
   *     }
   *   },
   *   'user-module-1'
   * );
   * ```
   */
  public insertEntrypoint<T>(definition: Entrypoint<T>, parentId: string) {
    if (this.entrypoints.has(parentId)) {
      const existingCollection = this.entrypoints.get(parentId)!;
      existingCollection.push(definition);
    } else {
      this.entrypoints.set(parentId, [definition]);
    }
  }

  /**
   * 插入孤立增强器
   *
   * 记录通过 app.useGlobalXxx() 方法注册的全局增强器。
   *
   * @param entry - 孤立增强器定义
   *
   * @example
   * ```typescript
   * graph.insertOrphanedEnhancer({
   *   subtype: EnhancerSubtype.GUARD,
   *   ref: 'AuthGuard'
   * });
   * ```
   */
  public insertOrphanedEnhancer(entry: OrphanedEnhancerDefinition) {
    this.extras.orphanedEnhancers.push(entry);
  }

  /**
   * 插入已附加的增强器
   *
   * 记录通过 APP_GUARD 等 token 注册的全局增强器节点 ID。
   *
   * @param nodeId - 增强器节点 ID
   *
   * @example
   * ```typescript
   * graph.insertAttachedEnhancer('auth-guard-1');
   * ```
   */
  public insertAttachedEnhancer(nodeId: string) {
    this.extras.attachedEnhancers.push({
      nodeId,
    });
  }

  /**
   * 根据 ID 获取节点
   *
   * @param id - 节点 ID
   * @returns 节点对象，如果不存在返回 undefined
   *
   * @example
   * ```typescript
   * const node = graph.getNodeById('user-service-1');
   * if (node) {
   *   console.log('节点名称:', node.label);
   *   console.log('节点类型:', node.metadata.type);
   * }
   * ```
   */
  public getNodeById(id: string) {
    return this.nodes.get(id);
  }

  /**
   * 转换为 JSON 对象
   *
   * 将整个图序列化为 JSON 对象格式，包含所有节点、边、入口点和额外信息。
   *
   * @returns 序列化后的 JSON 对象
   *
   * @example
   * ```typescript
   * const json = graph.toJSON();
   * // 返回结构：
   * // {
   * //   nodes: { 'node-1': {...}, 'node-2': {...} },
   * //   edges: { 'edge-1': {...} },
   * //   entrypoints: { 'module-1': [...] },
   * //   extras: { orphanedEnhancers: [], attachedEnhancers: [] },
   * //   status: 'complete',
   * //   metadata: undefined
   * // }
   *
   * // 发送到 DevTools
   * devToolsClient.send(json);
   * ```
   */
  public toJSON(): SerializedGraphJson {
    const json: SerializedGraphJson = {
      nodes: Object.fromEntries(this.nodes),
      edges: Object.fromEntries(this.edges),
      entrypoints: Object.fromEntries(this.entrypoints),
      extras: this.extras,
    };

    if (this._status) {
      json['status'] = this._status;
    }
    if (this._metadata) {
      json['metadata'] = this._metadata;
    }
    return json;
  }

  /**
   * 转换为格式化的 JSON 字符串
   *
   * 将图序列化为格式化的 JSON 字符串，便于日志输出和调试。
   * Symbol 类型会被转换为字符串表示，函数会显示函数名。
   *
   * @returns 格式化的 JSON 字符串（2 空格缩进）
   *
   * @example
   * ```typescript
   * const graphStr = graph.toString();
   * console.log(graphStr);
   * // 输出：
   * // {
   * //   "nodes": {
   * //     "node-1": {
   * //       "id": "node-1",
   * //       "label": "UserService",
   * //       ...
   * //     }
   * //   },
   * //   ...
   * // }
   *
   * // 写入文件
   * fs.writeFileSync('dependency-graph.json', graphStr);
   * ```
   */
  public toString() {
    const replacer = (key: string, value: unknown) => {
      if (typeof value === 'symbol') {
        return value.toString();
      }
      return typeof value === 'function' ? (value.name ?? 'Function') : value;
    };
    return JSON.stringify(this.toJSON(), replacer, 2);
  }

  /**
   * 根据边定义生成确定性 UUID
   *
   * 将边定义序列化为 JSON 字符串，然后计算哈希值作为 ID。
   * 这确保相同的边定义总是生成相同的 ID。
   *
   * @param edgeDefinition - 边定义（不含 ID）
   * @returns 生成的确定性 UUID 字符串
   */
  private generateUuidByEdgeDefinition(
    edgeDefinition: WithOptionalId<Edge>,
  ): string {
    return DeterministicUuidRegistry.get(JSON.stringify(edgeDefinition));
  }
}
