/**
 * 序列化图 JSON 接口
 *
 * 本文件定义了序列化图的 JSON 输出格式。这是 SerializedGraph.toJSON() 方法
 * 返回的数据结构，用于与 NestJS DevTools 等外部工具进行数据交换。
 *
 * JSON 结构概览：
 * ```json
 * {
 *   "nodes": {
 *     "module-1": { "id": "module-1", "label": "AppModule", ... },
 *     "provider-1": { "id": "provider-1", "label": "UserService", ... }
 *   },
 *   "edges": {
 *     "edge-1": { "id": "edge-1", "source": "...", "target": "...", ... }
 *   },
 *   "entrypoints": {
 *     "module-1": [
 *       { "type": "http", "methodName": "findAll", ... }
 *     ]
 *   },
 *   "extras": {
 *     "orphanedEnhancers": [...],
 *     "attachedEnhancers": [...]
 *   },
 *   "status": "complete",
 *   "metadata": null
 * }
 * ```
 *
 * @example
 * ```typescript
 * import { SerializedGraphJson } from './serialized-graph-json.interface';
 *
 * // 获取序列化图 JSON
 * const graphJson: SerializedGraphJson = graph.toJSON();
 *
 * // 访问节点
 * Object.entries(graphJson.nodes).forEach(([id, node]) => {
 *   console.log(`节点 ${id}: ${node.label}`);
 * });
 *
 * // 访问边
 * Object.entries(graphJson.edges).forEach(([id, edge]) => {
 *   console.log(`${edge.source} -> ${edge.target}`);
 * });
 *
 * // 检查图状态
 * if (graphJson.status === 'partial') {
 *   console.log('警告: 图构建未完成');
 *   console.log('错误类型:', graphJson.metadata?.cause.type);
 * }
 *
 * // 发送到 DevTools
 * devToolsClient.send(JSON.stringify(graphJson));
 * ```
 */
import { SerializedGraphStatus } from '../serialized-graph';
import { Edge } from './edge.interface';
import { Entrypoint } from './entrypoint.interface';
import { Extras } from './extras.interface';
import { Node } from './node.interface';
import { SerializedGraphMetadata } from './serialized-graph-metadata.interface';

/**
 * 序列化图 JSON 接口
 *
 * 定义了完整的序列化图数据结构，包括所有节点、边、入口点和附加信息。
 */
export interface SerializedGraphJson {
  /**
   * 节点集合
   * 键为节点 ID，值为节点对象
   *
   * @example
   * ```typescript
   * // 访问特定节点
   * const userModule = graphJson.nodes['user-module-1'];
   *
   * // 获取所有模块节点
   * const modules = Object.values(graphJson.nodes)
   *   .filter(node => node.metadata.type === 'module');
   *
   * // 获取所有提供者节点
   * const providers = Object.values(graphJson.nodes)
   *   .filter(node => node.metadata.type === 'provider');
   * ```
   */
  nodes: Record<string, Node>;

  /**
   * 边集合
   * 键为边 ID，值为边对象
   *
   * @example
   * ```typescript
   * // 查找特定节点的所有依赖
   * const nodeId = 'user-controller-1';
   * const dependencies = Object.values(graphJson.edges)
   *   .filter(edge => edge.source === nodeId);
   *
   * // 查找依赖于特定节点的所有节点
   * const dependents = Object.values(graphJson.edges)
   *   .filter(edge => edge.target === nodeId);
   * ```
   */
  edges: Record<string, Edge>;

  /**
   * 入口点集合
   * 键为父节点（通常是模块）ID，值为该模块下的入口点数组
   *
   * @example
   * ```typescript
   * // 获取所有 HTTP 入口点
   * const allEntrypoints = Object.values(graphJson.entrypoints)
   *   .flat()
   *   .filter(entry => entry.type === 'http');
   *
   * // 统计各模块的路由数量
   * Object.entries(graphJson.entrypoints).forEach(([moduleId, entries]) => {
   *   console.log(`模块 ${moduleId}: ${entries.length} 个入口点`);
   * });
   * ```
   */
  entrypoints: Record<string, Entrypoint<unknown>[]>;

  /**
   * 额外信息
   * 包含全局增强器的记录
   *
   * @example
   * ```typescript
   * // 列出所有全局守卫
   * const globalGuards = graphJson.extras.orphanedEnhancers
   *   .filter(e => e.subtype === EnhancerSubtype.GUARD);
   *
   * // 查找已附加增强器的详细信息
   * graphJson.extras.attachedEnhancers.forEach(({ nodeId }) => {
   *   const enhancerNode = graphJson.nodes[nodeId];
   *   console.log(`全局增强器: ${enhancerNode.label}`);
   * });
   * ```
   */
  extras: Extras;

  /**
   * 图的状态
   * - 'complete': 图构建完成，应用成功初始化
   * - 'partial': 图构建未完成，应用初始化过程中发生错误
   *
   * @example
   * ```typescript
   * if (graphJson.status === 'partial') {
   *   console.error('应用启动失败，仅生成部分依赖图');
   * }
   * ```
   */
  status?: SerializedGraphStatus;

  /**
   * 图的元数据
   * 通常在 status 为 'partial' 时包含错误信息
   *
   * @example
   * ```typescript
   * if (graphJson.metadata?.cause.type === 'unknown-dependencies') {
   *   console.error('依赖解析失败');
   *   console.error('问题模块:', graphJson.metadata.cause.moduleId);
   *   console.error('问题节点:', graphJson.metadata.cause.nodeId);
   * }
   * ```
   */
  metadata?: SerializedGraphMetadata;
}
