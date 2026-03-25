/**
 * REPL 接口定义文件
 *
 * 定义 REPL 模块中使用的核心类型和接口，包括：
 * - ReplFnDefinition: REPL 函数的元数据定义
 * - ReplFunctionClass: REPL 函数类的类型
 */

import type { ReplContext } from './repl-context';
import type { ReplFunction } from './repl-function';

/**
 * REPL 函数定义接口
 *
 * 描述一个 REPL 函数的元数据，包括名称、描述、签名和别名。
 * 每个 REPL 函数都必须提供此元数据。
 *
 * 使用示例：
 * ```typescript
 * const fnDefinition: ReplFnDefinition = {
 *   name: 'get',
 *   description: '获取 provider 或 controller 的实例',
 *   signature: '(token: InjectionToken) => any',
 *   aliases: ['$'],
 * };
 * ```
 */
export type ReplFnDefinition = {
  /**
   * 函数名称
   *
   * 必须是有效的 JavaScript 标识符，因为它将被注册为全局函数。
   * 示例：'get'、'resolve'、'debug'、'methods'
   */
  name: string;

  /**
   * 函数别名（可选）
   *
   * 为函数提供额外的调用名称。例如，get() 的别名是 $()，
   * 用户可以使用 $(UserService) 替代 get(UserService)。
   *
   * 示例：
   * ```typescript
   * aliases: ['$', 'fetch']
   * // 允许使用 $() 或 fetch() 调用
   * ```
   */
  aliases?: ReplFnDefinition['name'][];

  /**
   * 函数描述
   *
   * 在用户调用 `<function>.help` 或 help() 时显示。
   * 应该简洁明了地说明函数的用途。
   *
   * 示例：'Retrieves an instance of either injectable or controller'
   */
  description: string;

  /**
   * 函数签名
   *
   * 使用 TypeScript 函数类型表达式语法描述函数的参数和返回类型。
   * 在帮助信息中与函数名组合显示。
   *
   * 语法格式：(参数列表) => 返回类型
   *
   * 示例：
   * - '(token: InjectionToken) => any'
   * - '(token: InjectionToken, contextId: any) => Promise<any>'
   * - '() => void'
   * - '(moduleCls?: ClassRef | string) => void'
   *
   * 完整显示效果：
   * ```
   * Interface: get(token: InjectionToken) => any
   * ```
   */
  signature: string;
};

/**
 * REPL 函数类类型
 *
 * 定义一个 REPL 函数类的构造签名。所有 REPL 函数类都必须：
 * 1. 接受 ReplContext 作为构造函数参数
 * 2. 继承 ReplFunction 抽象类
 *
 * 用于在运行时实例化 REPL 函数。
 *
 * 使用示例：
 * ```typescript
 * // 定义函数类
 * class MyReplFn extends ReplFunction {
 *   // ...
 * }
 *
 * // 将类作为 ReplFunctionClass 类型使用
 * const fnClasses: ReplFunctionClass[] = [GetReplFn, MyReplFn];
 *
 * // 实例化
 * fnClasses.forEach(FnClass => {
 *   const instance = new FnClass(replContext);
 *   // instance 是 ReplFunction 的实例
 * });
 * ```
 */
export type ReplFunctionClass = new (replContext: ReplContext) => ReplFunction;
