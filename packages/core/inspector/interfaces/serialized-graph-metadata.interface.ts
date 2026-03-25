/**
 * 序列化图元数据接口
 *
 * 本文件定义了序列化图的元数据结构，主要用于记录图构建过程中的错误信息。
 * 当应用程序启动失败时，元数据会包含导致失败的原因和上下文信息，
 * 帮助开发者快速定位和解决问题。
 *
 * 错误类型：
 * - unknown-dependencies: 依赖解析失败（最常见）
 * - unknown: 其他未知错误
 *
 * @example
 * ```typescript
 * import { SerializedGraphMetadata } from './serialized-graph-metadata.interface';
 *
 * // 依赖解析失败的元数据示例
 * const dependencyError: SerializedGraphMetadata = {
 *   cause: {
 *     type: 'unknown-dependencies',
 *     context: {
 *       name: 'UserService',
 *       dependencies: [
 *         { name: 'DatabaseService', index: 0 }
 *       ],
 *       type: UserService
 *     },
 *     moduleId: 'user-module-1',
 *     nodeId: 'user-service-1'
 *   }
 * };
 *
 * // 未知错误的元数据示例
 * const unknownError: SerializedGraphMetadata = {
 *   cause: {
 *     type: 'unknown',
 *     error: new Error('初始化失败')
 *   }
 * };
 *
 * // 在调试中使用
 * if (graphJson.metadata) {
 *   const { cause } = graphJson.metadata;
 *   if (cause.type === 'unknown-dependencies') {
 *     console.error(`依赖解析失败于模块: ${cause.moduleId}`);
 *     console.error(`问题节点: ${cause.nodeId}`);
 *     console.error(`上下文:`, cause.context);
 *   } else {
 *     console.error(`未知错误:`, cause.error);
 *   }
 * }
 * ```
 */
import { InjectorDependencyContext } from '../../injector/injector';

/**
 * 序列化图元数据接口
 *
 * 包含导致图构建失败的错误信息和上下文。
 */
export interface SerializedGraphMetadata {
  /**
   * 错误原因
   * 描述导致图构建失败的具体信息
   */
  cause: {
    /**
     * 错误类型
     * - 'unknown-dependencies': 依赖解析失败
     *   通常是因为某个依赖无法被解析（未注册、循环依赖等）
     * - 'unknown': 其他类型的错误
     *   包括初始化错误、配置错误等
     */
    type: 'unknown-dependencies' | 'unknown';

    /**
     * 注入器依赖上下文
     * 仅在 type 为 'unknown-dependencies' 时存在
     *
     * 包含以下信息：
     * - name: 尝试注入的类名
     * - dependencies: 类的所有依赖项列表
     * - type: 类的构造函数引用
     *
     * @example
     * ```typescript
     * // 上下文示例
     * const context: InjectorDependencyContext = {
     *   name: 'UserController',
     *   dependencies: [
     *     { name: 'UserService', index: 0 },
     *     { name: 'LoggerService', index: 1 }
     *   ],
     *   type: UserController
     * };
     * ```
     */
    context?: InjectorDependencyContext;

    /**
     * 问题模块 ID
     * 仅在 type 为 'unknown-dependencies' 时存在
     * 指向发生依赖解析错误的模块
     */
    moduleId?: string;

    /**
     * 问题节点 ID
     * 仅在 type 为 'unknown-dependencies' 时存在
     * 指向无法解析依赖的节点（通常是服务或控制器）
     */
    nodeId?: string;

    /**
     * 原始错误对象
     * 仅在 type 为 'unknown' 时存在
     * 包含完整的错误堆栈和消息
     */
    error?: any;
  };
}
