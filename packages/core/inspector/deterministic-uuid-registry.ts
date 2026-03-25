/**
 * 确定性 UUID 注册表
 *
 * 该类用于生成和管理确定性的唯一标识符（UUID）。与随机 UUID 不同，
 * 确定性 UUID 基于输入字符串计算哈希值，相同的输入总是产生相同的输出。
 * 这在需要跨进程或跨运行保持一致 ID 的场景中非常有用。
 *
 * 核心特点：
 * - 基于字符串哈希的确定性 ID 生成
 * - 自动处理哈希冲突（通过递增后缀重试）
 * - 使用静态注册表确保全局唯一性
 *
 * 使用场景：
 * - NestJS DevTools 中需要稳定的节点标识
 * - 依赖关系图序列化时保持 ID 一致性
 * - 调试和测试时需要可预测的 ID
 *
 * @example
 * ```typescript
 * import { DeterministicUuidRegistry } from './deterministic-uuid-registry';
 *
 * // 获取基于字符串的确定性 ID
 * const id1 = DeterministicUuidRegistry.get('UserService');
 * // 例如返回: '123456789'
 *
 * // 相同输入会尝试生成新ID（因为已注册）
 * const id2 = DeterministicUuidRegistry.get('UserService');
 * // 返回: '123456790'（带递增后缀的哈希）
 *
 * // 清除注册表（通常在检查完成后调用）
 * DeterministicUuidRegistry.clear();
 * ```
 */
export class DeterministicUuidRegistry {
  /**
   * 静态注册表，用于存储已生成的 ID
   * 使用 Map<string, boolean> 结构存储，key 为生成的 ID，value 始终为 true
   */
  private static readonly registry = new Map<string, boolean>();

  /**
   * 获取确定性 UUID
   *
   * 根据输入字符串生成哈希 ID，如果该 ID 已存在于注册表中，
   * 则递归调用自身并增加递增计数器，直到找到未使用的 ID。
   *
   * @param str - 用于生成 ID 的基础字符串
   * @param inc - 递增计数器，用于处理哈希冲突（默认为 0）
   * @returns 生成的唯一哈希 ID 字符串
   *
   * @example
   * ```typescript
   * // 首次调用
   * const id = DeterministicUuidRegistry.get('MyService');
   *
   * // 内部流程：
   * // 1. 计算 hashCode('MyService') = '12345'
   * // 2. 检查 '12345' 是否在注册表中
   * // 3. 如果不存在，注册并返回 '12345'
   * // 4. 如果存在，递归调用 get('MyService', 1)
   * //    计算 hashCode('MyService_1') = '12346'
   * //    以此类推...
   * ```
   */
  static get(str: string, inc = 0) {
    const id = inc ? this.hashCode(`${str}_${inc}`) : this.hashCode(str);
    if (this.registry.has(id)) {
      return this.get(str, inc + 1);
    }
    this.registry.set(id, true);
    return id;
  }

  /**
   * 清除注册表
   *
   * 清空所有已注册的 ID，通常在模块检查完成后调用，
   * 以释放内存并允许后续检查重新开始。
   *
   * @example
   * ```typescript
   * // 完成图检查后清理
   * inspector.inspectModules();
   * DeterministicUuidRegistry.clear();
   * ```
   */
  static clear() {
    this.registry.clear();
  }

  /**
   * 计算字符串的哈希值
   *
   * 使用经典的 djb2 哈希变体算法（乘数为 31）计算字符串哈希值。
   * 该算法简单高效，广泛用于 Java 的 String.hashCode() 实现。
   *
   * 算法说明：
   * - 初始哈希值为 0
   * - 遍历字符串的每个字符
   * - h = h * 31 + charCode（使用 Math.imul 进行 32 位乘法）
   * - 使用 | 0 确保结果为 32 位有符号整数
   *
   * @param s - 要计算哈希的字符串
   * @returns 哈希值的字符串表示
   *
   * @example
   * ```typescript
   * // 内部方法示例
   * // hashCode('hello') 计算过程：
   * // h = 0
   * // h = 31 * 0 + 104('h') = 104
   * // h = 31 * 104 + 101('e') = 3325
   * // h = 31 * 3325 + 108('l') = 103183
   * // ... 以此类推
   * ```
   */
  private static hashCode(s: string) {
    let h = 0;
    for (let i = 0; i < s.length; i++)
      h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
    return h.toString();
  }
}
