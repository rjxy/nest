import { RequestMethod } from '@nestjs/common/enums/request-method.enum';
import {
  VersionValue,
  VERSION_NEUTRAL,
} from '@nestjs/common/interfaces/version-options.interface';

/**
 * 模块初始化完成消息
 *
 * 当模块的所有依赖都初始化完成时输出此消息。
 *
 * @param text - 模板字符串数组（用于标记模板字面量）
 * @param module - 模块名称
 * @returns 格式化的消息字符串
 *
 * @example
 * ```typescript
 * console.log(MODULE_INIT_MESSAGE`${'UserModule'}`);
 * // 输出: "UserModule dependencies initialized"
 * ```
 */
export const MODULE_INIT_MESSAGE = (
  text: TemplateStringsArray,
  module: string,
) => `${module} dependencies initialized`;

/**
 * 路由映射消息
 *
 * 当路由被成功映射到控制器方法时输出此消息。
 *
 * @param path - 路由路径
 * @param method - HTTP 请求方法（数字枚举值或字符串）
 * @returns 格式化的路由映射消息
 *
 * @example
 * ```typescript
 * console.log(ROUTE_MAPPED_MESSAGE('/users', RequestMethod.GET));
 * // 输出: "Mapped {/users, GET} route"
 *
 * console.log(ROUTE_MAPPED_MESSAGE('/users/:id', RequestMethod.DELETE));
 * // 输出: "Mapped {/users/:id, DELETE} route"
 * ```
 */
export const ROUTE_MAPPED_MESSAGE = (path: string, method: string | number) =>
  `Mapped {${path}, ${RequestMethod[method]}} route`;

/**
 * 版本化路由映射消息
 *
 * 当带有版本号的路由被成功映射时输出此消息。
 * 支持单个版本和多个版本。
 *
 * @param path - 路由路径
 * @param method - HTTP 请求方法
 * @param version - 版本值（可以是单个版本或版本数组）
 * @returns 格式化的版本化路由映射消息
 *
 * @example
 * ```typescript
 * // 单个版本
 * console.log(VERSIONED_ROUTE_MAPPED_MESSAGE('/users', RequestMethod.GET, '1'));
 * // 输出: "Mapped {/users, GET} (version: 1) route"
 *
 * // 多个版本
 * console.log(VERSIONED_ROUTE_MAPPED_MESSAGE('/users', RequestMethod.GET, ['1', '2']));
 * // 输出: "Mapped {/users, GET} (version: 1,2) route"
 *
 * // 版本中立
 * console.log(VERSIONED_ROUTE_MAPPED_MESSAGE('/users', RequestMethod.GET, VERSION_NEUTRAL));
 * // 输出: "Mapped {/users, GET} (version: Neutral) route"
 * ```
 */
export const VERSIONED_ROUTE_MAPPED_MESSAGE = (
  path: string,
  method: string | number,
  version: VersionValue,
) => {
  const controllerVersions = Array.isArray(version) ? version : [version];
  const versions = controllerVersions
    .map(version => (version === VERSION_NEUTRAL ? 'Neutral' : version))
    .join(',');

  return `Mapped {${path}, ${RequestMethod[method]}} (version: ${versions}) route`;
};

/**
 * 控制器映射消息
 *
 * 当控制器被成功注册时输出此消息。
 *
 * @param name - 控制器名称
 * @param path - 控制器基础路径
 * @returns 格式化的控制器映射消息
 *
 * @example
 * ```typescript
 * console.log(CONTROLLER_MAPPING_MESSAGE('UserController', '/users'));
 * // 输出: "UserController {/users}:"
 *
 * console.log(CONTROLLER_MAPPING_MESSAGE('AppController', '/'));
 * // 输出: "AppController {/}:"
 * ```
 */
export const CONTROLLER_MAPPING_MESSAGE = (name: string, path: string) =>
  `${name} {${path}}:`;

/**
 * 版本化控制器映射消息
 *
 * 当带有版本号的控制器被成功注册时输出此消息。
 *
 * @param name - 控制器名称
 * @param path - 控制器基础路径
 * @param version - 版本值
 * @returns 格式化的版本化控制器映射消息
 *
 * @example
 * ```typescript
 * // 单个版本
 * console.log(VERSIONED_CONTROLLER_MAPPING_MESSAGE('UserController', '/users', '1'));
 * // 输出: "UserController {/users} (version: 1):"
 *
 * // 多个版本
 * console.log(VERSIONED_CONTROLLER_MAPPING_MESSAGE('UserController', '/users', ['1', '2']));
 * // 输出: "UserController {/users} (version: 1,2):"
 * ```
 */
export const VERSIONED_CONTROLLER_MAPPING_MESSAGE = (
  name: string,
  path: string,
  version: VersionValue,
) => {
  const controllerVersions = Array.isArray(version) ? version : [version];
  const versions = controllerVersions
    .map(version => (version === VERSION_NEUTRAL ? 'Neutral' : version))
    .join(',');

  return `${name} {${path}} (version: ${versions}):`;
};

/**
 * 无效执行上下文错误消息
 *
 * 当在错误的执行上下文中调用某个方法时抛出此错误。
 * 例如，在 RPC 上下文中调用 HTTP 特定的方法。
 *
 * @param methodName - 被调用的方法名
 * @param currentContext - 当前执行上下文类型
 * @returns 格式化的错误消息
 *
 * @example
 * ```typescript
 * // 在 RPC 上下文中尝试获取 HTTP 请求
 * throw new Error(INVALID_EXECUTION_CONTEXT('getRequest', 'rpc'));
 * // 错误消息: "Calling getRequest is not allowed in this context.
 * //           Your current execution context is "rpc"."
 *
 * // 在 WebSocket 上下文中尝试获取 HTTP 响应
 * throw new Error(INVALID_EXECUTION_CONTEXT('getResponse', 'ws'));
 * // 错误消息: "Calling getResponse is not allowed in this context.
 * //           Your current execution context is "ws"."
 * ```
 */
export const INVALID_EXECUTION_CONTEXT = (
  methodName: string,
  currentContext: string,
) =>
  `Calling ${methodName} is not allowed in this context. Your current execution context is "${currentContext}".`;
