/**
 * 延迟模块加载器选项接口
 *
 * 定义 LazyModuleLoader.load() 方法的配置选项。
 *
 * @example
 * ```typescript
 * // 静默加载模块（不输出日志）
 * const moduleRef = await lazyModuleLoader.load(
 *   () => MyModule,
 *   { logger: false }
 * );
 *
 * // 正常加载（输出日志）
 * const moduleRef = await lazyModuleLoader.load(
 *   () => MyModule,
 *   { logger: true }
 * );
 * ```
 *
 * @module
 */

/**
 * 延迟模块加载选项接口
 *
 * 配置延迟加载模块时的行为。
 *
 * @example
 * ```typescript
 * const options: LazyModuleLoaderLoadOptions = {
 *   logger: false // 禁用加载日志
 * };
 *
 * await lazyModuleLoader.load(() => HeavyModule, options);
 * ```
 */
export interface LazyModuleLoaderLoadOptions {
  /**
   * 是否启用日志
   *
   * 如果设置为 false，延迟加载模块时不会生成任何日志。
   * 适用于需要静默加载模块的场景。
   *
   * @default true
   *
   * @example
   * ```typescript
   * // 禁用日志
   * await lazyModuleLoader.load(() => Module, { logger: false });
   *
   * // 启用日志（默认行为）
   * await lazyModuleLoader.load(() => Module, { logger: true });
   * await lazyModuleLoader.load(() => Module); // 等同于上面
   * ```
   */
  logger?: boolean;
}
