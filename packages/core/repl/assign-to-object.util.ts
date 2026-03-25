/**
 * 对象属性赋值工具函数
 *
 * 本文件提供了一个增强版的对象属性复制函数，与 Object.assign() 不同的是，
 * 它会保留源对象的属性描述符（property descriptors），包括 getter/setter、
 * enumerable、configurable、writable 等特性。
 */

/**
 * 将源对象的属性复制到目标对象，同时保留属性描述符
 *
 * 与 Object.assign() 的区别：
 * - Object.assign() 只复制属性值，不保留 getter/setter
 * - assignToObject() 复制完整的属性描述符，保留所有特性
 *
 * 属性描述符包含以下特性：
 * - value: 属性值
 * - writable: 是否可写
 * - enumerable: 是否可枚举
 * - configurable: 是否可配置
 * - get: getter 函数
 * - set: setter 函数
 *
 * @template T - 目标对象类型
 * @template U - 源对象类型（必须是对象）
 * @param target - 目标对象，属性将被复制到此对象
 * @param source - 源对象，属性将从此对象复制
 * @returns 合并后的对象，类型为 T & U
 *
 * 使用示例：
 * ```typescript
 * const target = { a: 1 };
 *
 * const source = {
 *   get computed() {
 *     return this.value * 2;
 *   },
 *   value: 10
 * };
 *
 * // 使用 Object.assign - getter 会丢失，变成普通值
 * const result1 = Object.assign({}, source);
 * console.log(result1.computed); // 20 (固定值，getter 丢失)
 *
 * // 使用 assignToObject - getter 被保留
 * const result2 = assignToObject({}, source);
 * result2.value = 20;
 * console.log(result2.computed); // 40 (动态计算，getter 保留)
 * ```
 *
 * 在 REPL 中的应用场景：
 * ```typescript
 * // 将 REPL 上下文的函数和变量复制到 REPL 服务器的 context 中
 * // 保留 help getter 等特殊属性
 * assignToObject(replServer.context, replContext.globalScope);
 * ```
 */
export function assignToObject<T, U extends object>(
  target: T,
  source: U,
): T & U {
  // 使用 Object.defineProperties 批量定义属性
  Object.defineProperties(
    target,
    // 遍历源对象的所有键，构建属性描述符对象
    Object.keys(source).reduce((descriptors, key) => {
      // 获取源对象中该属性的完整描述符
      descriptors[key] = Object.getOwnPropertyDescriptor(source, key);
      return descriptors;
    }, Object.create(null)), // 使用 null 原型对象避免原型链污染
  );
  return target as T & U;
}
