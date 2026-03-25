/**
 * @module module-utils/utils
 * @description 模块工具函数导出
 *
 * 本文件统一导出 module-utils/utils 目录下的所有工具函数。
 *
 * 包含的工具：
 * - generateOptionsInjectionToken: 生成唯一的模块选项注入令牌
 * - getInjectionProviders: 递归获取所需的注入提供者
 *
 * @example 导入使用
 * ```typescript
 * import {
 *   generateOptionsInjectionToken,
 *   getInjectionProviders
 * } from './utils';
 *
 * // 生成唯一令牌
 * const token = generateOptionsInjectionToken();
 * // 'CONFIGURABLE_MODULE_OPTIONS[uuid...]'
 *
 * // 获取依赖的提供者
 * const providers = getInjectionProviders(parentProviders, ['TOKEN']);
 * ```
 */

export * from './generate-options-injection-token.util';
export * from './get-injection-providers.util';
