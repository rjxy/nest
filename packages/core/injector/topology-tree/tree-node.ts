/**
 * 树节点模块
 *
 * 提供通用的树节点数据结构实现。
 * 用于构建模块依赖的拓扑树结构。
 *
 * @example
 * ```typescript
 * // 创建根节点
 * const root = new TreeNode<string>({
 *   value: 'root',
 *   parent: null
 * });
 *
 * // 创建子节点
 * const child1 = new TreeNode<string>({
 *   value: 'child1',
 *   parent: root
 * });
 * root.addChild(child1);
 *
 * // 创建孙节点
 * const grandchild = new TreeNode<string>({
 *   value: 'grandchild',
 *   parent: child1
 * });
 * child1.addChild(grandchild);
 *
 * // 查询深度
 * console.log(grandchild.getDepth()); // 3
 * ```
 *
 * @module
 */

/**
 * 通用树节点类
 *
 * 表示树结构中的一个节点，支持父子关系管理、
 * 深度计算和循环依赖检测。
 *
 * @typeParam T - 节点存储的值类型
 *
 * @example
 * ```typescript
 * // 基本用法：构建简单的树结构
 * const root = new TreeNode<number>({
 *   value: 1,
 *   parent: null
 * });
 *
 * const child = new TreeNode<number>({
 *   value: 2,
 *   parent: root
 * });
 * root.addChild(child);
 *
 * // 重新链接节点（移动子树）
 * const newParent = new TreeNode<number>({
 *   value: 3,
 *   parent: root
 * });
 * child.relink(newParent);
 * // 现在 child 的父节点是 newParent 而不是 root
 *
 * // 检测循环依赖
 * const hasLoop = child.hasCycleWith(root.value);
 * console.log(hasLoop); // true（root 在 child 的祖先链中）
 * ```
 */
export class TreeNode<T> {
  /** 节点存储的值 */
  public readonly value: T;

  /** 子节点集合 */
  public readonly children = new Set<TreeNode<T>>();

  /** 父节点引用 */
  private parent: TreeNode<T> | null;

  /**
   * 构造函数
   *
   * @param options - 节点配置
   * @param options.value - 节点存储的值
   * @param options.parent - 父节点引用，根节点为 null
   *
   * @example
   * ```typescript
   * // 创建根节点
   * const root = new TreeNode<string>({
   *   value: 'AppModule',
   *   parent: null
   * });
   *
   * // 创建子节点
   * const child = new TreeNode<string>({
   *   value: 'UserModule',
   *   parent: root
   * });
   * ```
   */
  constructor({ value, parent }: { value: T; parent: TreeNode<T> | null }) {
    this.value = value;
    this.parent = parent;
  }

  /**
   * 添加子节点
   *
   * @param child - 要添加的子节点
   *
   * @example
   * ```typescript
   * const parent = new TreeNode({ value: 'parent', parent: null });
   * const child = new TreeNode({ value: 'child', parent: parent });
   *
   * parent.addChild(child);
   * console.log(parent.children.size); // 1
   * ```
   */
  addChild(child: TreeNode<T>) {
    this.children.add(child);
  }

  /**
   * 移除子节点
   *
   * @param child - 要移除的子节点
   *
   * @example
   * ```typescript
   * const parent = new TreeNode({ value: 'parent', parent: null });
   * const child = new TreeNode({ value: 'child', parent: parent });
   *
   * parent.addChild(child);
   * parent.removeChild(child);
   * console.log(parent.children.size); // 0
   * ```
   */
  removeChild(child: TreeNode<T>) {
    this.children.delete(child);
  }

  /**
   * 重新链接节点到新的父节点
   *
   * 将当前节点从原父节点移除，并链接到新的父节点。
   * 这个操作用于在拓扑树构建过程中调整节点位置。
   *
   * @param parent - 新的父节点
   *
   * @example
   * ```typescript
   * const root = new TreeNode({ value: 'root', parent: null });
   * const parent1 = new TreeNode({ value: 'parent1', parent: root });
   * const parent2 = new TreeNode({ value: 'parent2', parent: root });
   * const child = new TreeNode({ value: 'child', parent: parent1 });
   *
   * root.addChild(parent1);
   * root.addChild(parent2);
   * parent1.addChild(child);
   *
   * // 将 child 从 parent1 移动到 parent2
   * child.relink(parent2);
   *
   * console.log(parent1.children.size); // 0
   * console.log(parent2.children.size); // 1
   * ```
   */
  relink(parent: TreeNode<T>) {
    // 从原父节点移除
    this.parent?.removeChild(this);

    // 链接到新父节点
    this.parent = parent;
    this.parent.addChild(this);
  }

  /**
   * 获取节点深度
   *
   * 计算从当前节点到根节点的路径长度。
   * 如果检测到循环引用，返回 -1。
   *
   * @returns 节点深度，根节点深度为 1。循环引用时返回 -1
   *
   * @example
   * ```typescript
   * const root = new TreeNode({ value: 'root', parent: null });
   * const child = new TreeNode({ value: 'child', parent: root });
   * const grandchild = new TreeNode({ value: 'grandchild', parent: child });
   *
   * root.addChild(child);
   * child.addChild(grandchild);
   *
   * console.log(root.getDepth());       // 1
   * console.log(child.getDepth());      // 2
   * console.log(grandchild.getDepth()); // 3
   * ```
   */
  getDepth() {
    const visited = new Set<TreeNode<T>>();

    let depth = 0;
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    let current: TreeNode<T> | null = this;

    while (current) {
      depth++;
      current = current.parent;

      // 检测循环引用
      if (visited.has(current!)) {
        return -1;
      }
      visited.add(current!);
    }
    return depth;
  }

  /**
   * 检查是否与目标值存在循环依赖
   *
   * 沿父链向上遍历，检查是否存在包含目标值的节点。
   * 如果存在，说明添加当前节点会形成循环依赖。
   *
   * @param target - 要检查的目标值
   * @returns 如果存在循环依赖返回 true，否则返回 false
   *
   * @example
   * ```typescript
   * // 模拟模块依赖场景
   * // AppModule -> UserModule -> AuthModule
   *
   * const appModule = { name: 'AppModule' };
   * const userModule = { name: 'UserModule' };
   * const authModule = { name: 'AuthModule' };
   *
   * const appNode = new TreeNode({ value: appModule, parent: null });
   * const userNode = new TreeNode({ value: userModule, parent: appNode });
   * const authNode = new TreeNode({ value: authModule, parent: userNode });
   *
   * // 检查 authNode 是否与 appModule 形成循环
   * console.log(authNode.hasCycleWith(appModule)); // true
   *
   * // 检查 authNode 是否与新模块形成循环
   * const newModule = { name: 'NewModule' };
   * console.log(authNode.hasCycleWith(newModule)); // false
   * ```
   */
  hasCycleWith(target: T) {
    const visited = new Set<TreeNode<T>>();

    // eslint-disable-next-line @typescript-eslint/no-this-alias
    let current: TreeNode<T> | null = this;

    while (current) {
      if (current.value === target) {
        return true;
      }
      current = current.parent;

      // 防止在父链中出现循环时无限遍历
      if (visited.has(current!)) {
        return false;
      }
      visited.add(current!);
    }
    return false;
  }
}
