/**
 * @module @nestjs/core/errors/exceptions/invalid-class-scope.exception
 * @description 无效类作用域异常 - 当错误使用作用域提供者的获取方法时抛出
 *
 * InvalidClassScopeException 在尝试使用 get() 方法获取一个
 * 具有 REQUEST 或 TRANSIENT 作用域的提供者时被抛出。
 * 这些作用域的提供者必须使用 resolve() 方法异步获取。
 *
 * @remarks
 * NestJS 提供者作用域说明：
 * - DEFAULT（单例）: 在整个应用中只有一个实例，可以使用 get()
 * - REQUEST（请求作用域）: 每个请求创建一个新实例，必须使用 resolve()
 * - TRANSIENT（瞬态）: 每次注入都创建新实例，必须使用 resolve()
 *
 * @example 错误用法
 * ```typescript
 * import { Injectable, Scope } from '@nestjs/common';
 *
 * @Injectable({ scope: Scope.REQUEST })
 * class RequestScopedService {
 *   private timestamp = Date.now();
 * }
 *
 * // ❌ 错误: 使用 get() 获取请求作用域的服务
 * const service = moduleRef.get(RequestScopedService);
 * // 抛出: InvalidClassScopeException
 * // "RequestScopedService is marked as a scoped provider. Request and
 * //  transient-scoped providers can't be used in combination with "get()"
 * //  method. Please, use "resolve()" instead."
 * ```
 *
 * @example 正确用法
 * ```typescript
 * // ✅ 正确: 使用 resolve() 获取请求作用域的服务
 * const service = await moduleRef.resolve(RequestScopedService);
 * ```
 */
import { Abstract, Type } from '@nestjs/common/interfaces';
import { isFunction } from '@nestjs/common/utils/shared.utils';
import { INVALID_CLASS_SCOPE_MESSAGE } from '../messages';
import { RuntimeException } from './runtime.exception';

/**
 * 无效类作用域异常类
 *
 * 当使用 get() 方法获取非单例作用域的提供者时抛出此异常。
 *
 * @extends RuntimeException
 *
 * @remarks
 * 为什么需要这个限制？
 * - get() 是同步方法，无法处理依赖于请求上下文的提供者
 * - REQUEST 作用域的提供者需要当前请求的上下文信息
 * - TRANSIENT 作用域的提供者每次调用都应该创建新实例
 *
 * @example 作用域提供者的正确使用
 * ```typescript
 * import { Injectable, Scope, Inject, REQUEST } from '@nestjs/common';
 * import { Request } from 'express';
 *
 * // 请求作用域服务 - 可以访问请求对象
 * @Injectable({ scope: Scope.REQUEST })
 * class RequestContextService {
 *   constructor(@Inject(REQUEST) private request: Request) {}
 *
 *   getUserId(): string {
 *     return this.request.headers['x-user-id'] as string;
 *   }
 * }
 *
 * // 在控制器中使用
 * @Controller('users')
 * class UserController {
 *   constructor(private contextService: RequestContextService) {}
 *
 *   @Get('me')
 *   getCurrentUser() {
 *     const userId = this.contextService.getUserId();
 *     return { userId };
 *   }
 * }
 * ```
 *
 * @example 瞬态作用域服务
 * ```typescript
 * @Injectable({ scope: Scope.TRANSIENT })
 * class TransientLogger {
 *   private id = Math.random().toString(36).substr(2, 9);
 *
 *   log(message: string) {
 *     console.log(`[${this.id}] ${message}`);
 *   }
 * }
 *
 * // 每次 resolve() 都会得到新实例
 * const logger1 = await moduleRef.resolve(TransientLogger);
 * const logger2 = await moduleRef.resolve(TransientLogger);
 * console.log(logger1 === logger2); // false
 * ```
 *
 * @example 使用 contextId 获取同一请求的实例
 * ```typescript
 * import { ContextIdFactory, ModuleRef } from '@nestjs/core';
 *
 * @Injectable()
 * class ServiceA {
 *   constructor(private moduleRef: ModuleRef) {}
 *
 *   async getRequestScopedService(request: Request) {
 *     // 创建或获取请求的上下文 ID
 *     const contextId = ContextIdFactory.getByRequest(request);
 *
 *     // 使用相同的 contextId 获取同一请求的实例
 *     return this.moduleRef.resolve(RequestScopedService, contextId);
 *   }
 * }
 * ```
 */
export class InvalidClassScopeException extends RuntimeException {
  /**
   * 创建无效类作用域异常实例
   *
   * @param metatypeOrToken - 触发异常的提供者类型或注入令牌
   *
   * @example
   * ```typescript
   * // 类类型
   * throw new InvalidClassScopeException(RequestScopedService);
   *
   * // 字符串令牌
   * throw new InvalidClassScopeException('REQUEST_SERVICE');
   *
   * // Symbol 令牌
   * throw new InvalidClassScopeException(Symbol('SCOPED_PROVIDER'));
   * ```
   */
  constructor(metatypeOrToken: Type<any> | Abstract<any> | string | symbol) {
    let name = isFunction(metatypeOrToken)
      ? (metatypeOrToken as Function).name
      : metatypeOrToken;
    name = name && name.toString();

    super(INVALID_CLASS_SCOPE_MESSAGE`${name}`);
  }
}
