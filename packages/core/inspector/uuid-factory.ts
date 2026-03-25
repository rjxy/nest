/**
 * UUID 工厂
 *
 * UuidFactory 是一个用于生成唯一标识符的工厂类，支持两种生成模式：
 * - 随机模式（Random）：生成完全随机的 UUID，适用于生产环境
 * - 确定性模式（Deterministic）：基于输入生成可预测的 UUID，适用于测试和调试
 *
 * 设计目的：
 * - 在正常运行时使用随机 UUID 确保唯一性
 * - 在 DevTools 预览模式或测试中使用确定性 UUID 确保可重复性
 * - 统一的 UUID 生成接口，便于切换模式
 *
 * 使用场景：
 * - InstanceWrapper 的 ID 生成
 * - Module 的 ID 生成
 * - 序列化图中节点和边的 ID 生成
 *
 * @example
 * ```typescript
 * import { UuidFactory, UuidFactoryMode } from './uuid-factory';
 *
 * // 默认使用随机模式
 * const id1 = UuidFactory.get();
 * // 返回类似: 'a1b2c3d4e5f6'
 *
 * const id2 = UuidFactory.get();
 * // 返回类似: 'f6e5d4c3b2a1'（每次不同）
 *
 * // 切换到确定性模式
 * UuidFactory.mode = UuidFactoryMode.Deterministic;
 *
 * const id3 = UuidFactory.get('UserService');
 * // 返回基于 'UserService' 计算的哈希值
 *
 * const id4 = UuidFactory.get('UserService');
 * // 返回不同的值（因为同一 key 不能重复）
 *
 * // 切回随机模式
 * UuidFactory.mode = UuidFactoryMode.Random;
 * ```
 */
import { randomStringGenerator } from '@nestjs/common/utils/random-string-generator.util';
import { DeterministicUuidRegistry } from './deterministic-uuid-registry';

/**
 * UUID 生成模式枚举
 *
 * @example
 * ```typescript
 * // 设置为随机模式
 * UuidFactory.mode = UuidFactoryMode.Random;
 *
 * // 设置为确定性模式（用于测试或 DevTools）
 * UuidFactory.mode = UuidFactoryMode.Deterministic;
 * ```
 */
export enum UuidFactoryMode {
  /**
   * 随机模式
   * 每次调用 get() 都生成完全随机的 UUID
   * 适用于生产环境，确保全局唯一性
   */
  Random = 'random',

  /**
   * 确定性模式
   * 基于输入 key 生成可预测的 UUID
   * 适用于测试和 DevTools，确保可重复性
   */
  Deterministic = 'deterministic',
}

export class UuidFactory {
  /**
   * 当前生成模式
   * 默认为随机模式
   */
  private static _mode = UuidFactoryMode.Random;

  /**
   * 设置 UUID 生成模式
   *
   * @example
   * ```typescript
   * // 在 DevTools 预览模式下启用确定性 ID
   * if (options.preview) {
   *   UuidFactory.mode = UuidFactoryMode.Deterministic;
   * }
   *
   * // 在测试中确保 ID 可预测
   * beforeEach(() => {
   *   UuidFactory.mode = UuidFactoryMode.Deterministic;
   * });
   *
   * afterEach(() => {
   *   UuidFactory.mode = UuidFactoryMode.Random;
   * });
   * ```
   */
  static set mode(value: UuidFactoryMode) {
    this._mode = value;
  }

  /**
   * 获取 UUID
   *
   * 根据当前模式生成 UUID：
   * - 随机模式：忽略 key 参数，生成随机字符串
   * - 确定性模式：基于 key 参数生成确定性哈希 ID
   *
   * @param key - 用于确定性模式的输入字符串（可选，默认为空字符串）
   * @returns 生成的 UUID 字符串
   *
   * @example
   * ```typescript
   * // 随机模式下的使用
   * UuidFactory.mode = UuidFactoryMode.Random;
   * const randomId = UuidFactory.get();  // 'x7y8z9...'
   * const anotherId = UuidFactory.get(); // 'a1b2c3...'（不同）
   *
   * // 确定性模式下的使用
   * UuidFactory.mode = UuidFactoryMode.Deterministic;
   * const detId1 = UuidFactory.get('MyService');  // '123456'
   * const detId2 = UuidFactory.get('MyService');  // '123457'（递增以避免冲突）
   * const detId3 = UuidFactory.get('OtherService'); // '654321'
   *
   * // 在 InstanceWrapper 中的典型用法
   * class InstanceWrapper {
   *   public readonly id = UuidFactory.get(this.name);
   * }
   * ```
   */
  static get(key = '') {
    return this._mode === UuidFactoryMode.Deterministic
      ? DeterministicUuidRegistry.get(key)
      : randomStringGenerator();
  }
}
