/**
 * REPL 原生函数导出文件
 *
 * 本文件统一导出所有 REPL 内置函数，方便其他模块导入使用。
 *
 * 内置函数列表：
 * - HelpReplFn: help() - 显示所有可用的 REPL 函数
 * - GetReplFn: get() / $() - 获取 provider 或 controller 实例
 * - ResolveReplFn: resolve() - 解析瞬态或请求作用域的实例
 * - SelectReplFn: select() - 选择特定模块的上下文
 * - DebugReplFn: debug() - 打印所有已注册的模块和组件
 * - MethodsReplFn: methods() - 显示指定类的所有公共方法
 *
 * 使用示例：
 * ```typescript
 * import {
 *   HelpReplFn,
 *   GetReplFn,
 *   ResolveReplFn,
 *   SelectReplFn,
 *   DebugReplFn,
 *   MethodsReplFn,
 * } from './native-functions';
 *
 * // 注册所有内置函数
 * const builtInFunctions = [
 *   HelpReplFn,
 *   GetReplFn,
 *   ResolveReplFn,
 *   SelectReplFn,
 *   DebugReplFn,
 *   MethodsReplFn,
 * ];
 * ```
 */
export * from './help-repl-fn';
export * from './get-repl-fn';
export * from './resolve-repl-fn';
export * from './select-relp-fn';
export * from './debug-repl-fn';
export * from './methods-repl-fn';
