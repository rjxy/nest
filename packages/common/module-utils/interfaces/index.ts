/**
 * @module module-utils/interfaces
 * @description 可配置模块接口导出
 *
 * 本文件统一导出 module-utils/interfaces 目录下的所有接口定义。
 *
 * 包含的接口：
 * - ConfigurableModuleAsyncOptions: 异步模块配置选项接口
 * - ConfigurableModuleOptionsFactory: 模块选项工厂类型
 * - ConfigurableModuleCls: 可配置模块类类型
 * - ConfigurableModuleHost: 可配置模块宿主接口（build() 返回类型）
 *
 * @example 导入使用
 * ```typescript
 * import {
 *   ConfigurableModuleAsyncOptions,
 *   ConfigurableModuleCls,
 *   ConfigurableModuleHost,
 * } from './interfaces';
 *
 * // 定义自定义的异步选项类型
 * type MyAsyncOptions = ConfigurableModuleAsyncOptions<MyOptions, 'create'>;
 * ```
 */

export * from './configurable-module-async-options.interface';
export * from './configurable-module-cls.interface';
export * from './configurable-module-host.interface';
