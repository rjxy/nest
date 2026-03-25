/**
 * 边接口定义
 *
 * 本文件定义了依赖关系图中"边"的数据结构。边表示两个节点之间的关系，
 * 在 NestJS 中主要有两种类型：
 * - 模块到模块的边（Module-to-Module）：表示模块的导入关系
 * - 类到类的边（Class-to-Class）：表示依赖注入关系
 *
 * 图结构示意：
 * ```
 *   [AppModule] ----imports----> [UserModule]
 *        |                            |
 *        v                            v
 *   [AppService] <--injects-- [UserController]
 *        |
 *        v
 *   [UserService]
 * ```
 *
 * @example
 * ```typescript
 * import { Edge } from './edge.interface';
 *
 * // 模块导入边
 * const moduleEdge: Edge = {
 *   id: 'edge-1',
 *   source: 'app-module-id',
 *   target: 'user-module-id',
 *   metadata: {
 *     type: 'module-to-module',
 *     sourceModuleName: 'AppModule',
 *     targetModuleName: 'UserModule'
 *   }
 * };
 *
 * // 依赖注入边（构造函数注入）
 * const classEdge: Edge = {
 *   id: 'edge-2',
 *   source: 'user-controller-id',
 *   target: 'user-service-id',
 *   metadata: {
 *     type: 'class-to-class',
 *     sourceModuleName: 'UserModule',
 *     targetModuleName: 'UserModule',
 *     sourceClassName: 'UserController',
 *     targetClassName: 'UserService',
 *     sourceClassToken: UserController,
 *     targetClassToken: UserService,
 *     injectionType: 'constructor',
 *     keyOrIndex: 0
 *   }
 * };
 * ```
 */
import { InjectionToken } from '@nestjs/common';

/**
 * 边的通用元数据
 * 所有类型的边都包含源模块名和目标模块名
 */
type CommonEdgeMetadata = {
  /** 源模块名称 */
  sourceModuleName: string;
  /** 目标模块名称 */
  targetModuleName: string;
};

/**
 * 模块到模块边的元数据
 *
 * 表示模块之间的导入关系，例如：
 * ```typescript
 * @Module({
 *   imports: [UserModule]  // AppModule -> UserModule 的边
 * })
 * export class AppModule {}
 * ```
 */
type ModuleToModuleEdgeMetadata = {
  /** 边类型标识 */
  type: 'module-to-module';
} & CommonEdgeMetadata;

/**
 * 类到类边的元数据
 *
 * 表示类之间的依赖注入关系，包括：
 * - 构造函数注入
 * - 属性注入
 * - 装饰器关系（增强器）
 *
 * @example
 * ```typescript
 * // 构造函数注入示例
 * @Controller()
 * class UserController {
 *   constructor(
 *     private userService: UserService,  // keyOrIndex: 0
 *     private logger: LoggerService      // keyOrIndex: 1
 *   ) {}
 * }
 *
 * // 属性注入示例
 * @Controller()
 * class UserController {
 *   @Inject()
 *   private userService: UserService;  // keyOrIndex: 'userService'
 * }
 *
 * // 装饰器关系示例
 * @Controller()
 * @UseGuards(AuthGuard)  // injectionType: 'decorator'
 * class UserController {}
 * ```
 */
type ClassToClassEdgeMetadata = {
  /** 边类型标识 */
  type: 'class-to-class';
  /** 源类名称 */
  sourceClassName: string;
  /** 目标类名称 */
  targetClassName: string;
  /** 源类的注入令牌 */
  sourceClassToken: InjectionToken;
  /** 目标类的注入令牌 */
  targetClassToken: InjectionToken;
  /**
   * 注入类型
   * - constructor: 构造函数参数注入
   * - property: 属性注入（使用 @Inject() 装饰器）
   * - decorator: 装饰器关系（如 @UseGuards、@UseInterceptors）
   */
  injectionType: 'constructor' | 'property' | 'decorator';
  /**
   * 注入位置标识
   * - 对于构造函数注入：参数索引（number）
   * - 对于属性注入：属性名（string 或 symbol）
   * - 对于装饰器：undefined
   */
  keyOrIndex?: string | number | symbol;
  /**
   * 是否为内部提供者连接
   * 如果为 true，表示此边涉及 NestJS 框架内部的提供者
   */
  internal?: boolean;
} & CommonEdgeMetadata;

/**
 * 边接口
 *
 * 定义依赖关系图中边的完整结构，包括唯一标识、源节点、目标节点和元数据。
 *
 * @example
 * ```typescript
 * // 完整的边对象示例
 * const edge: Edge = {
 *   id: 'unique-edge-id',
 *   source: 'source-node-id',
 *   target: 'target-node-id',
 *   metadata: {
 *     type: 'class-to-class',
 *     sourceModuleName: 'AppModule',
 *     targetModuleName: 'AppModule',
 *     sourceClassName: 'AppController',
 *     targetClassName: 'AppService',
 *     sourceClassToken: AppController,
 *     targetClassToken: AppService,
 *     injectionType: 'constructor',
 *     keyOrIndex: 0,
 *     internal: false
 *   }
 * };
 * ```
 */
export interface Edge {
  /** 边的唯一标识符 */
  id: string;
  /** 源节点 ID（依赖方） */
  source: string;
  /** 目标节点 ID（被依赖方） */
  target: string;
  /** 边的元数据，根据边类型不同而不同 */
  metadata: ModuleToModuleEdgeMetadata | ClassToClassEdgeMetadata;
}
