/**
 * 拓扑树模块
 *
 * 构建模块导入关系的拓扑树结构。
 * 用于确定模块的初始化顺序，确保依赖模块先于被依赖模块初始化。
 *
 * 拓扑树的特点：
 * - 根节点是应用的根模块（通常是 AppModule）
 * - 子节点是被父节点导入的模块
 * - 深度越大的模块优先初始化
 * - 自动处理循环依赖，避免无限递归
 *
 * @example
 * ```typescript
 * // 模块依赖关系：
 * // AppModule -> UserModule -> DatabaseModule
 * //           -> AuthModule -> UserModule（共享）
 *
 * // 构建拓扑树
 * const tree = new TopologyTree(appModuleRef);
 *
 * // 遍历树，按深度优先顺序初始化
 * tree.walk((module, depth) => {
 *   console.log(`${'  '.repeat(depth)}${module.metatype.name}`);
 *   // 输出：
 *   //   AppModule (depth: 1)
 *   //     UserModule (depth: 2)
 *   //       DatabaseModule (depth: 3)
 *   //     AuthModule (depth: 2)
 * });
 * ```
 *
 * @module
 */

import { Module } from '../module';
import { TreeNode } from './tree-node';

/**
 * 拓扑树类
 *
 * 构建并管理模块依赖关系的树形结构。
 * 提供遍历功能用于按正确顺序初始化模块。
 *
 * @example
 * ```typescript
 * // 创建拓扑树
 * const topologyTree = new TopologyTree(rootModule);
 *
 * // 遍历所有模块
 * topologyTree.walk((module, depth) => {
 *   console.log(`初始化模块: ${module.metatype.name}, 深度: ${depth}`);
 * });
 *
 * // 典型使用场景：按深度倒序初始化
 * const modulesWithDepth: Array<{ module: Module; depth: number }> = [];
 * topologyTree.walk((module, depth) => {
 *   modulesWithDepth.push({ module, depth });
 * });
 *
 * // 按深度降序排序（深度大的先初始化）
 * modulesWithDepth.sort((a, b) => b.depth - a.depth);
 *
 * for (const { module } of modulesWithDepth) {
 *   await initializeModule(module);
 * }
 * ```
 */
export class TopologyTree {
  /** 树的根节点 */
  private root: TreeNode<Module>;

  /**
   * 模块到节点的映射表
   * 用于快速查找模块对应的节点，避免重复创建
   */
  private links: Map<Module, TreeNode<Module>> = new Map();

  /**
   * 构造函数
   *
   * 基于根模块构建整个拓扑树。
   * 递归遍历所有导入的模块，构建完整的依赖关系树。
   *
   * @param moduleRef - 根模块引用
   *
   * @example
   * ```typescript
   * // 假设有以下模块结构：
   * // AppModule imports [UserModule, AuthModule]
   * // UserModule imports [DatabaseModule]
   * // AuthModule imports [UserModule]  // 共享模块
   *
   * const tree = new TopologyTree(appModule);
   *
   * // 树结构：
   * // AppModule (根)
   * // ├── UserModule
   * // │   └── DatabaseModule
   * // └── AuthModule
   * //     └── (UserModule 已存在，不重复创建)
   * ```
   */
  constructor(moduleRef: Module) {
    // 创建根节点
    this.root = new TreeNode<Module>({
      value: moduleRef,
      parent: null,
    });

    // 注册根模块到映射表
    this.links.set(moduleRef, this.root);

    // 递归构建子树
    this.traverseAndMapToTree(this.root);
  }

  /**
   * 遍历拓扑树
   *
   * 深度优先遍历整个树，对每个节点执行回调函数。
   *
   * @param callback - 遍历回调函数
   * @param callback.value - 当前模块
   * @param callback.depth - 当前深度（根节点深度为 1）
   *
   * @example
   * ```typescript
   * const tree = new TopologyTree(rootModule);
   *
   * // 打印树结构
   * tree.walk((module, depth) => {
   *   const indent = '  '.repeat(depth - 1);
   *   console.log(`${indent}├── ${module.metatype.name}`);
   * });
   *
   * // 收集所有模块及其深度
   * const allModules: Array<{ module: Module; depth: number }> = [];
   * tree.walk((module, depth) => {
   *   allModules.push({ module, depth });
   * });
   *
   * // 按深度分组
   * const modulesByDepth = new Map<number, Module[]>();
   * tree.walk((module, depth) => {
   *   if (!modulesByDepth.has(depth)) {
   *     modulesByDepth.set(depth, []);
   *   }
   *   modulesByDepth.get(depth)!.push(module);
   * });
   * ```
   */
  public walk(callback: (value: Module, depth: number) => void) {
    /**
     * 递归遍历节点
     * @param node - 当前节点
     * @param depth - 当前深度
     */
    function walkNode(node: TreeNode<Module>, depth = 1) {
      callback(node.value, depth);
      node.children.forEach(child => walkNode(child, depth + 1));
    }
    walkNode(this.root);
  }

  /**
   * 递归遍历模块并构建树结构
   *
   * 处理模块的导入关系，将每个导入的模块添加为子节点。
   * 如果模块已存在于树中，会根据深度决定是否重新链接。
   *
   * 重新链接规则：
   * - 如果已存在的节点深度小于当前深度，将其重新链接到当前节点
   * - 这确保共享模块被放置在最深的位置，以便最先初始化
   *
   * @param node - 当前节点
   * @param depth - 当前深度
   * @private
   *
   * @example
   * ```typescript
   * // 内部逻辑示意
   * // 假设 ModuleA（深度2）和 ModuleB（深度3）都导入 SharedModule
   *
   * // 第一次遇到 SharedModule（从 ModuleA）：
   * // - 创建 SharedModule 节点，深度为 3
   *
   * // 第二次遇到 SharedModule（从 ModuleB）：
   * // - 已存在节点深度(3) < 当前深度(4)
   * // - 重新链接到 ModuleB，新深度为 4
   *
   * // 结果：SharedModule 在深度 4，确保最先初始化
   * ```
   */
  private traverseAndMapToTree(node: TreeNode<Module>, depth = 1) {
    // 如果模块没有导入，直接返回
    if (!node.value.imports) {
      return;
    }

    node.value.imports.forEach(child => {
      // 跳过空值
      if (!child) {
        return;
      }

      // 检查模块是否已在树中
      if (this.links.has(child)) {
        const existingSubtree = this.links.get(child)!;

        // 检测循环依赖，避免无限递归
        if (node.hasCycleWith(child)) {
          return;
        }

        // 如果已存在节点的深度小于当前深度，重新链接
        // 这确保共享模块被放在最深的位置
        const existingDepth = existingSubtree.getDepth();
        if (existingDepth < depth) {
          existingSubtree.relink(node);
        }
        return;
      }

      // 创建新的子节点
      const childNode = new TreeNode<Module>({
        value: child,
        parent: node,
      });
      node.addChild(childNode);

      // 注册到映射表
      this.links.set(child, childNode);

      // 递归处理子模块的导入
      this.traverseAndMapToTree(childNode, depth + 1);
    });
  }
}
