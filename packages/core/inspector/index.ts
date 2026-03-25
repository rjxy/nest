/**
 * Inspector 模块导出入口
 *
 * 本模块是 NestJS 依赖注入图检查器的核心模块，提供了对应用程序依赖关系图的
 * 序列化、检查和可视化能力。主要用于 NestJS DevTools 等开发工具。
 *
 * 主要功能：
 * - 依赖关系图的构建和序列化
 * - 模块、提供者、控制器之间关系的可视化
 * - 应用启动失败时的部分图保存
 * - 预览模式下的初始化白名单管理
 *
 * 导出内容：
 * - GraphInspector: 图检查器核心类
 * - InitializeOnPreviewAllowlist: 预览模式初始化白名单
 * - PartialGraphHost: 部分图宿主（用于错误场景）
 * - SerializedGraph: 序列化图数据结构
 *
 * @example
 * ```typescript
 * import { GraphInspector, SerializedGraph } from '@nestjs/core/inspector';
 *
 * // 创建图检查器实例
 * const inspector = new GraphInspector(container);
 *
 * // 检查所有模块
 * inspector.inspectModules();
 *
 * // 获取序列化后的图数据
 * const graphJson = container.serializedGraph.toJSON();
 * ```
 *
 * @module inspector
 */
export * from './graph-inspector';
export * from './initialize-on-preview.allowlist';
export * from './partial-graph.host';
export * from './serialized-graph';
