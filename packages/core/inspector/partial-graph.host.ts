/**
 * 部分图宿主
 *
 * PartialGraphHost 是一个静态类，用于存储和访问"部分完成"的依赖关系图。
 * 当应用程序启动过程中发生错误（如依赖解析失败）时，已构建的部分图会被保存在这里，
 * 便于开发者调试和分析问题。
 *
 * 核心概念：
 * - "部分图"指的是在错误发生前已成功构建的依赖关系图
 * - 即使应用无法完全启动，部分图仍然包含有价值的调试信息
 * - 通过 NestJS DevTools 可以可视化查看部分图
 *
 * 使用场景：
 * - 依赖注入失败时的错误诊断
 * - 循环依赖问题的分析
 * - 模块配置错误的排查
 *
 * @example
 * ```typescript
 * import { PartialGraphHost } from './partial-graph.host';
 * import { SerializedGraph } from './serialized-graph';
 *
 * // 在错误处理中注册部分图
 * try {
 *   await app.init();
 * } catch (error) {
 *   // GraphInspector 内部会调用此方法
 *   // PartialGraphHost.register(serializedGraph);
 *
 *   // 获取部分图的 JSON 表示
 *   const partialGraphJson = PartialGraphHost.toJSON();
 *   console.log('部分依赖图:', partialGraphJson);
 *
 *   // 获取格式化的字符串表示
 *   const partialGraphStr = PartialGraphHost.toString();
 *   console.log(partialGraphStr);
 * }
 *
 * // 在自定义错误处理器中使用
 * class CustomErrorHandler {
 *   handleBootstrapError(error: Error) {
 *     const graph = PartialGraphHost.toJSON();
 *     if (graph) {
 *       // 发送到监控系统或写入日志文件
 *       this.logService.error('启动失败', {
 *         error: error.message,
 *         partialGraph: graph
 *       });
 *     }
 *   }
 * }
 * ```
 */
import { SerializedGraph } from './serialized-graph';

export class PartialGraphHost {
  /**
   * 存储部分完成的序列化图
   * 仅在发生启动错误时被赋值
   */
  private static partialGraph: SerializedGraph;

  /**
   * 获取部分图的 JSON 对象表示
   *
   * 将存储的部分图转换为 JSON 对象格式，便于序列化传输或分析。
   *
   * @returns 部分图的 JSON 对象，如果没有注册部分图则返回 undefined
   *
   * @example
   * ```typescript
   * const graphData = PartialGraphHost.toJSON();
   * if (graphData) {
   *   console.log('节点数量:', Object.keys(graphData.nodes).length);
   *   console.log('边数量:', Object.keys(graphData.edges).length);
   *   console.log('图状态:', graphData.status);  // 'partial'
   *   console.log('错误信息:', graphData.metadata?.cause);
   * }
   * ```
   */
  static toJSON() {
    return this.partialGraph?.toJSON();
  }

  /**
   * 获取部分图的格式化字符串表示
   *
   * 将存储的部分图转换为格式化的 JSON 字符串，便于日志输出或调试。
   *
   * @returns 格式化的 JSON 字符串，如果没有注册部分图则返回 undefined
   *
   * @example
   * ```typescript
   * const graphString = PartialGraphHost.toString();
   * if (graphString) {
   *   // 输出到控制台
   *   console.log('部分依赖图:');
   *   console.log(graphString);
   *
   *   // 或写入文件
   *   fs.writeFileSync('partial-graph.json', graphString);
   * }
   * ```
   */
  static toString() {
    return this.partialGraph?.toString();
  }

  /**
   * 注册部分图
   *
   * 将序列化图实例保存为部分图。通常由 GraphInspector.registerPartial() 内部调用。
   *
   * @param partialGraph - 要注册的序列化图实例
   *
   * @example
   * ```typescript
   * // GraphInspector 内部实现
   * class GraphInspector {
   *   registerPartial(error: unknown) {
   *     this.graph.status = 'partial';
   *     this.graph.metadata = { cause: { ... } };
   *     PartialGraphHost.register(this.graph);
   *   }
   * }
   * ```
   */
  static register(partialGraph: SerializedGraph) {
    this.partialGraph = partialGraph;
  }
}
