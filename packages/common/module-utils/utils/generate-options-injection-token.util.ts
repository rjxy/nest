/**
 * @module module-utils/utils/generate-options-injection-token
 * @description 生成模块选项注入令牌的工具函数
 *
 * 本文件提供了生成唯一注入令牌的工具函数。
 * 当 ConfigurableModuleBuilder 未指定 moduleName 或 optionsInjectionToken 时，
 * 会使用此函数生成一个基于 UUID 的唯一令牌。
 *
 * @example 令牌生成机制
 * ```typescript
 * // 情况1: 指定了 moduleName
 * new ConfigurableModuleBuilder<Options>({
 *   moduleName: 'Cache'
 * }).build();
 * // 生成令牌: 'CACHE_MODULE_OPTIONS'
 *
 * // 情况2: 指定了 optionsInjectionToken
 * new ConfigurableModuleBuilder<Options>({
 *   optionsInjectionToken: 'MY_TOKEN'
 * }).build();
 * // 使用指定令牌: 'MY_TOKEN'
 *
 * // 情况3: 都未指定（使用本函数）
 * new ConfigurableModuleBuilder<Options>().build();
 * // 生成类似: 'CONFIGURABLE_MODULE_OPTIONS[a1b2c3d4e5f6...]'
 * ```
 */

import { randomStringGenerator } from '../../utils/random-string-generator.util';

/**
 * 生成模块选项的唯一注入令牌
 *
 * 使用随机字符串生成器创建一个唯一的令牌，格式为：
 * `CONFIGURABLE_MODULE_OPTIONS[{hash}]`
 *
 * 其中 {hash} 是由 randomStringGenerator 生成的随机字符串（通常是 UUID）。
 *
 * @returns 格式为 'CONFIGURABLE_MODULE_OPTIONS[{hash}]' 的唯一令牌字符串
 *
 * @example 基本用法
 * ```typescript
 * import { generateOptionsInjectionToken } from './generate-options-injection-token.util';
 *
 * const token = generateOptionsInjectionToken();
 * console.log(token);
 * // 输出类似: 'CONFIGURABLE_MODULE_OPTIONS[550e8400-e29b-41d4-a716-446655440000]'
 * ```
 *
 * @example 在 ConfigurableModuleBuilder 中的内部使用
 * ```typescript
 * // ConfigurableModuleBuilder.build() 方法内部
 * build() {
 *   // 如果没有指定令牌，则自动生成
 *   this.options.optionsInjectionToken ??= this.options.moduleName
 *     ? this.constructInjectionTokenString()  // 如果有模块名，基于模块名生成
 *     : generateOptionsInjectionToken();       // 否则生成随机令牌
 *
 *   return {
 *     MODULE_OPTIONS_TOKEN: this.options.optionsInjectionToken,
 *     // ...
 *   };
 * }
 * ```
 *
 * @example 为什么需要唯一令牌
 * ```typescript
 * // 场景：同一模块被多次注册（alwaysTransient: true）
 * @Module({
 *   imports: [
 *     // 每次注册都需要独立的配置
 *     CacheModule.register({ name: 'primary', ttl: 300 }),
 *     CacheModule.register({ name: 'secondary', ttl: 600 }),
 *   ],
 * })
 * export class AppModule {}
 *
 * // 如果两次注册使用相同的令牌，配置会被覆盖
 * // 唯一令牌确保每个实例有独立的配置提供者
 * ```
 *
 * @internal 此函数主要供 ConfigurableModuleBuilder 内部使用
 */
export function generateOptionsInjectionToken(): string {
  const hash = randomStringGenerator();
  return `CONFIGURABLE_MODULE_OPTIONS[${hash}]`;
}
