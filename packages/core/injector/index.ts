/**
 * 注入器模块导出文件
 *
 * 该文件是 injector 子包的主入口，导出所有公共 API。
 *
 * 导出的主要组件：
 * - NestContainer: 依赖注入容器
 * - ModuleRef: 模块引用，用于运行时访问提供者
 * - ModulesContainer: 模块容器
 * - LazyModuleLoader: 延迟模块加载器
 * - INQUIRER: 请求者令牌
 * - ContextId/HostComponentInfo: 上下文相关类型
 *
 * @example
 * ```typescript
 * import {
 *   NestContainer,
 *   ModuleRef,
 *   ModulesContainer,
 *   ContextId
 * } from '@nestjs/core/injector';
 * ```
 *
 * @module
 */

export * from './container';
export * from './inquirer';
export { ContextId, HostComponentInfo } from './instance-wrapper';
export * from './lazy-module-loader/lazy-module-loader';
export * from './module-ref';
export * from './modules-container';
