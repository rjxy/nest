/**
 * 节点接口定义
 *
 * 本文件定义了依赖关系图中"节点"的数据结构。节点表示应用程序中的各种实体，
 * 主要分为两大类：
 * - 模块节点（ModuleNode）：表示 NestJS 模块
 * - 类节点（ClassNode）：表示提供者、控制器、中间件、可注入项
 *
 * 节点类型层级：
 * ```
 * Node
 *  ├── ModuleNode
 *  │    └── AppModule, UserModule, ...
 *  │
 *  └── ClassNode
 *       ├── Provider: UserService, DatabaseService, ...
 *       ├── Controller: UserController, AuthController, ...
 *       ├── Middleware: LoggerMiddleware, CorsMiddleware, ...
 *       └── Injectable: AuthGuard, LoggingInterceptor, ...
 * ```
 *
 * @example
 * ```typescript
 * import { Node, ModuleNode, ClassNode } from './node.interface';
 *
 * // 模块节点示例
 * const moduleNode: Node = {
 *   id: 'app-module-1',
 *   label: 'AppModule',
 *   metadata: {
 *     type: 'module',
 *     global: false,
 *     dynamic: false,
 *     internal: false
 *   }
 * };
 *
 * // 提供者节点示例
 * const providerNode: Node = {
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
 *     initTime: 12,
 *     sourceModuleName: 'AppModule'
 *   }
 * };
 * ```
 */
import { InjectionToken, Scope } from '@nestjs/common';
import { EnhancerSubtype } from '@nestjs/common/constants';

/**
 * 模块节点类型
 *
 * 表示 NestJS 模块在依赖图中的节点。模块是 NestJS 应用的组织单元，
 * 包含提供者、控制器和其他模块的导入。
 *
 * @example
 * ```typescript
 * // 普通模块
 * @Module({
 *   imports: [UserModule],
 *   providers: [AppService],
 *   controllers: [AppController]
 * })
 * export class AppModule {}
 *
 * // 对应的模块节点
 * const node: ModuleNode = {
 *   metadata: {
 *     type: 'module',
 *     global: false,    // 非全局模块
 *     dynamic: false,   // 静态模块
 *     internal: false   // 非内部模块
 *   }
 * };
 *
 * // 全局动态模块
 * @Global()
 * @Module({})
 * export class ConfigModule {
 *   static forRoot(options: ConfigOptions): DynamicModule {
 *     return { module: ConfigModule, providers: [...] };
 *   }
 * }
 *
 * // 对应的模块节点
 * const dynamicNode: ModuleNode = {
 *   metadata: {
 *     type: 'module',
 *     global: true,    // @Global() 装饰
 *     dynamic: true,   // 动态模块
 *     internal: false
 *   }
 * };
 * ```
 */
export type ModuleNode = {
  metadata: {
    /** 节点类型标识 */
    type: 'module';
    /** 是否为全局模块（使用 @Global() 装饰） */
    global: boolean;
    /** 是否为动态模块（使用 forRoot/forFeature 等静态方法创建） */
    dynamic: boolean;
    /** 是否为 NestJS 内部模块（如 InternalCoreModule） */
    internal: boolean;
  };
};

/**
 * 类节点类型
 *
 * 表示提供者、控制器、中间件或可注入项在依赖图中的节点。
 * 包含丰富的元数据信息，用于分析依赖关系和性能。
 *
 * @example
 * ```typescript
 * // 单例提供者
 * @Injectable()
 * export class UserService {
 *   constructor(private db: DatabaseService) {}
 * }
 *
 * // 对应的类节点
 * const providerNode: ClassNode = {
 *   parent: 'user-module-id',
 *   metadata: {
 *     type: 'provider',
 *     scope: Scope.DEFAULT,      // 单例
 *     durable: false,
 *     static: true,
 *     transient: false,
 *     exported: true,
 *     token: UserService,
 *     initTime: 15,              // 初始化耗时 15ms
 *     sourceModuleName: 'UserModule'
 *   }
 * };
 *
 * // 请求作用域控制器
 * @Controller('users')
 * @Injectable({ scope: Scope.REQUEST })
 * export class UserController {}
 *
 * // 对应的类节点
 * const controllerNode: ClassNode = {
 *   parent: 'user-module-id',
 *   metadata: {
 *     type: 'controller',
 *     scope: Scope.REQUEST,      // 请求作用域
 *     durable: false,
 *     static: false,             // 非静态（每次请求创建）
 *     transient: false,
 *     exported: false,
 *     token: UserController,
 *     initTime: 0,
 *     sourceModuleName: 'UserModule'
 *   }
 * };
 * ```
 */
export type ClassNode = {
  /** 父模块节点 ID */
  parent: string;
  metadata: {
    /**
     * 节点类型
     * - provider: 提供者（服务、仓库等）
     * - controller: 控制器
     * - middleware: 中间件
     * - injectable: 可注入项（守卫、拦截器、管道、过滤器）
     */
    type: 'provider' | 'controller' | 'middleware' | 'injectable';
    /**
     * 增强器子类型
     * 仅当 type 为 'injectable' 时有效
     */
    subtype?: EnhancerSubtype;
    /** 所属模块名称 */
    sourceModuleName: string;
    /**
     * 是否为持久实例
     * 对于 REQUEST 作用域，如果设置了 durable: true，
     * 实例会在 DI 子树中重用
     */
    durable: boolean;
    /**
     * 是否为静态实例
     * 静态实例在应用启动时创建一次，不受作用域影响
     * 单例模式（Scope.DEFAULT）的实例都是静态的
     */
    static: boolean;
    /**
     * 是否为瞬态实例
     * 瞬态实例（Scope.TRANSIENT）每次注入都创建新实例
     */
    transient: boolean;
    /** 是否被导出（可被其他模块使用） */
    exported: boolean;
    /**
     * 作用域
     * - DEFAULT: 单例（默认）
     * - REQUEST: 请求作用域
     * - TRANSIENT: 瞬态作用域
     */
    scope: Scope;
    /**
     * 注入令牌
     * 用于依赖注入的标识符，可以是类、字符串或 Symbol
     */
    token: InjectionToken;
    /** 实例初始化耗时（毫秒） */
    initTime: number;
    /**
     * 增强器元数据集合
     * 记录附加到此类的所有增强器信息
     */
    enhancers?: Array<
      | { id: string; subtype: EnhancerSubtype }
      | { name: string; methodKey?: string; subtype: EnhancerSubtype }
    >;
    /**
     * 是否为全局注册的增强器
     * 通过 APP_GUARD、APP_INTERCEPTOR 等令牌注册的增强器
     */
    global?: boolean;
    /**
     * 是否为内部提供者
     * NestJS 框架内部使用的提供者（如 ModuleRef、Reflector）
     */
    internal?: boolean;
  };
};

/**
 * 节点类型（联合类型）
 *
 * 依赖关系图中所有节点的统一类型，包含基础属性和特定类型的元数据。
 *
 * @example
 * ```typescript
 * // 遍历所有节点
 * function processNode(node: Node) {
 *   console.log(`节点: ${node.label} (${node.id})`);
 *
 *   if (node.metadata.type === 'module') {
 *     console.log(`  全局: ${node.metadata.global}`);
 *     console.log(`  动态: ${node.metadata.dynamic}`);
 *   } else {
 *     console.log(`  类型: ${node.metadata.type}`);
 *     console.log(`  作用域: ${node.metadata.scope}`);
 *     console.log(`  初始化时间: ${node.metadata.initTime}ms`);
 *   }
 * }
 *
 * // 类型守卫
 * function isModuleNode(node: Node): node is { id: string; label: string } & ModuleNode {
 *   return node.metadata.type === 'module';
 * }
 *
 * function isClassNode(node: Node): node is { id: string; label: string } & ClassNode {
 *   return node.metadata.type !== 'module';
 * }
 * ```
 */
export type Node = {
  /** 节点唯一标识符 */
  id: string;
  /** 节点显示名称（通常是类名或模块名） */
  label: string;
} & (ClassNode | ModuleNode);
