/**
 * 请求相关常量定义
 *
 * 本文件定义了请求作用域依赖注入所需的令牌常量。
 * 这些常量用于在请求作用域的提供者中注入当前请求对象。
 *
 * @module router/request/request-constants
 */

/**
 * 请求对象注入令牌
 *
 * 用于在请求作用域的提供者中注入当前 HTTP 请求对象。
 * 这是一个字符串令牌，与 @Inject(REQUEST) 配合使用。
 *
 * @constant REQUEST
 *
 * @example
 * ```typescript
 * import { Injectable, Scope, Inject } from '@nestjs/common';
 * import { REQUEST } from '@nestjs/core';
 * import { Request } from 'express';
 *
 * // 请求作用域服务
 * @Injectable({ scope: Scope.REQUEST })
 * export class RequestScopedService {
 *   constructor(@Inject(REQUEST) private request: Request) {}
 *
 *   getUserId(): string {
 *     return this.request.user?.id;
 *   }
 *
 *   getRequestPath(): string {
 *     return this.request.path;
 *   }
 * }
 *
 * // 在控制器中使用
 * @Controller('users')
 * export class UsersController {
 *   constructor(private readonly requestService: RequestScopedService) {}
 *
 *   @Get('me')
 *   getCurrentUser() {
 *     const userId = this.requestService.getUserId();
 *     return { userId };
 *   }
 * }
 * ```
 */
export const REQUEST = 'REQUEST';

/**
 * 请求上下文 ID Symbol
 *
 * 内部使用的 Symbol，用于在请求对象上存储上下文 ID。
 * 上下文 ID 用于追踪请求作用域实例的生命周期。
 *
 * @constant REQUEST_CONTEXT_ID
 *
 * @example
 * ```typescript
 * // 内部使用示例（框架内部代码）
 * const contextId = ContextIdFactory.create();
 *
 * // 将上下文 ID 附加到请求对象
 * Object.defineProperty(request, REQUEST_CONTEXT_ID, {
 *   value: contextId,
 *   enumerable: false,
 *   writable: false,
 *   configurable: false,
 * });
 *
 * // 后续可以从请求对象获取上下文 ID
 * const id = request[REQUEST_CONTEXT_ID];
 * ```
 *
 * 注意：这是内部 API，不建议在应用代码中直接使用。
 */
export const REQUEST_CONTEXT_ID = Symbol('REQUEST_CONTEXT_ID');
