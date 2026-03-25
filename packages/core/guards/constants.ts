/**
 * @fileoverview 守卫模块常量定义
 * @module @nestjs/core/guards/constants
 *
 * 本文件定义了守卫系统中使用的常量。
 *
 * 守卫（Guard）是 NestJS 中用于实现访问控制的核心机制。
 * 当守卫返回 false 或抛出异常时，框架会使用这里定义的默认错误消息。
 *
 * @example 守卫拒绝访问时的默认响应
 * ```typescript
 * // 当守卫的 canActivate 返回 false 时
 * // 框架会抛出 ForbiddenException，错误信息为 FORBIDDEN_MESSAGE
 *
 * import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
 *
 * @Injectable()
 * export class AuthGuard implements CanActivate {
 *   canActivate(context: ExecutionContext): boolean {
 *     const request = context.switchToHttp().getRequest();
 *     // 如果没有认证信息，返回 false
 *     // 客户端将收到 403 Forbidden 响应，消息为 "Forbidden resource"
 *     return !!request.headers.authorization;
 *   }
 * }
 * ```
 */

/**
 * 禁止访问资源的默认错误消息
 *
 * 当守卫（Guard）拒绝请求访问时，框架会使用此消息作为 HTTP 403 响应的默认内容。
 *
 * @constant
 * @type {string}
 * @default 'Forbidden resource'
 *
 * @example 自定义错误消息
 * ```typescript
 * import { ForbiddenException } from '@nestjs/common';
 *
 * // 如果需要自定义错误消息，可以在守卫中抛出自定义异常
 * @Injectable()
 * export class RoleGuard implements CanActivate {
 *   canActivate(context: ExecutionContext): boolean {
 *     const hasRole = this.checkUserRole(context);
 *     if (!hasRole) {
 *       // 抛出自定义消息，覆盖默认的 FORBIDDEN_MESSAGE
 *       throw new ForbiddenException('您没有权限访问此资源');
 *     }
 *     return true;
 *   }
 * }
 * ```
 */
export const FORBIDDEN_MESSAGE = 'Forbidden resource';
