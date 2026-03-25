/**
 * 预览模式初始化白名单
 *
 * InitializeOnPreviewAllowlist 用于管理在预览模式下需要初始化的类型白名单。
 * 在 NestJS DevTools 的预览模式中，并非所有类都需要完全初始化，
 * 但某些关键类型必须初始化才能正确构建依赖关系图。
 *
 * 核心特点：
 * - 使用 WeakMap 存储，避免内存泄漏
 * - 静态类设计，全局单例
 * - 简单的 add/has 接口
 *
 * 使用场景：
 * - DevTools 预览模式下的选择性初始化
 * - 避免不必要的副作用（如数据库连接、外部 API 调用）
 * - 保持预览模式的轻量级和快速响应
 *
 * @example
 * ```typescript
 * import { InitializeOnPreviewAllowlist } from './initialize-on-preview.allowlist';
 *
 * // 将类型添加到白名单
 * InitializeOnPreviewAllowlist.add(DatabaseService);
 * InitializeOnPreviewAllowlist.add(CacheService);
 *
 * // 检查类型是否在白名单中
 * if (InitializeOnPreviewAllowlist.has(SomeService)) {
 *   // 执行初始化逻辑
 *   await someService.onModuleInit();
 * }
 *
 * // 在预览模式下的应用
 * class InstanceLoader {
 *   async createInstancesOfDependencies() {
 *     if (this.isPreviewMode) {
 *       // 仅初始化白名单中的类
 *       if (InitializeOnPreviewAllowlist.has(wrapper.metatype)) {
 *         await this.initializeInstance(wrapper);
 *       }
 *     } else {
 *       // 正常模式：初始化所有类
 *       await this.initializeInstance(wrapper);
 *     }
 *   }
 * }
 * ```
 */
import { Type } from '@nestjs/common';

export class InitializeOnPreviewAllowlist {
  /**
   * 白名单存储
   *
   * 使用 WeakMap 存储类型引用，具有以下优势：
   * - 键必须是对象（这里是类/构造函数）
   * - 当类型不再被引用时，会自动被垃圾回收
   * - 避免内存泄漏
   */
  private static readonly allowlist = new WeakMap<Type, boolean>();

  /**
   * 添加类型到白名单
   *
   * 将指定的类型添加到预览模式初始化白名单中。
   * 被添加的类型在预览模式下会被完全初始化。
   *
   * @param type - 要添加到白名单的类型（类/构造函数）
   *
   * @example
   * ```typescript
   * // 添加需要在预览模式下初始化的服务
   * InitializeOnPreviewAllowlist.add(ConfigService);
   * InitializeOnPreviewAllowlist.add(LoggerService);
   * ```
   */
  public static add(type: Type) {
    this.allowlist.set(type, true);
  }

  /**
   * 检查类型是否在白名单中
   *
   * 判断指定类型是否已被添加到预览模式初始化白名单。
   *
   * @param type - 要检查的类型（类/构造函数）
   * @returns 如果类型在白名单中返回 true，否则返回 false
   *
   * @example
   * ```typescript
   * // 根据白名单决定是否初始化
   * if (InitializeOnPreviewAllowlist.has(serviceType)) {
   *   console.log('此服务将在预览模式下初始化');
   * }
   * ```
   */
  public static has(type: Type) {
    return this.allowlist.has(type);
  }
}
