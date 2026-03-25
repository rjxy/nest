/**
 * @fileoverview 守卫模块导出入口
 * @module @nestjs/core/guards
 *
 * 本文件是守卫（Guards）模块的统一导出入口。
 * 守卫是 NestJS 中实现访问控制的核心机制，用于确定请求是否应该被处理。
 *
 * 模块结构：
 * - constants.ts: 守卫相关的常量定义
 * - guards-consumer.ts: 守卫执行器，负责运行守卫链
 * - guards-context-creator.ts: 守卫上下文创建器，负责收集和实例化守卫
 *
 * @example 守卫的基本使用
 * ```typescript
 * import { Injectable, CanActivate, ExecutionContext, UseGuards } from '@nestjs/common';
 *
 * // 1. 创建守卫
 * @Injectable()
 * export class AuthGuard implements CanActivate {
 *   canActivate(context: ExecutionContext): boolean {
 *     const request = context.switchToHttp().getRequest();
 *     return !!request.headers.authorization;
 *   }
 * }
 *
 * // 2. 应用守卫到控制器
 * @Controller('users')
 * @UseGuards(AuthGuard)
 * export class UsersController {
 *   @Get()
 *   findAll() {
 *     return [];
 *   }
 * }
 * ```
 *
 * @example 守卫的执行顺序
 * ```
 * 请求进入
 *     ↓
 * 全局守卫 → 控制器守卫 → 方法守卫
 *     ↓
 * 所有守卫通过？
 *     ├── 是 → 执行路由处理器
 *     └── 否 → 返回 403 Forbidden
 * ```
 */

export * from './constants';
export * from './guards-consumer';
export * from './guards-context-creator';
