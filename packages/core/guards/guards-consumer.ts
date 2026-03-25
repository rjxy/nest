/**
 * @fileoverview 守卫消费者 - 负责执行守卫链并确定请求是否被允许
 * @module @nestjs/core/guards/guards-consumer
 *
 * 本文件实现了 NestJS 守卫系统的核心执行逻辑。
 * GuardsConsumer 类负责按顺序执行所有守卫，并汇总它们的执行结果。
 *
 * 守卫执行流程：
 * 1. 接收守卫数组
 * 2. 创建执行上下文
 * 3. 按顺序调用每个守卫的 canActivate 方法
 * 4. 如果任一守卫返回 false，立即终止并拒绝请求
 * 5. 所有守卫都通过时，允许请求继续
 *
 * @example 守卫执行流程示意
 * ```typescript
 * // 请求 → Guard1 → Guard2 → Guard3 → 控制器方法
 * //              ↓
 * //         任一返回 false
 * //              ↓
 * //         403 Forbidden
 * ```
 */

import { CanActivate } from '@nestjs/common';
import { ContextType, Controller } from '@nestjs/common/interfaces';
import { isEmpty } from '@nestjs/common/utils/shared.utils';
import { lastValueFrom, Observable } from 'rxjs';
import { ExecutionContextHost } from '../helpers/execution-context-host';

/**
 * 守卫消费者类
 *
 * 负责执行守卫链，是 NestJS 守卫系统的核心执行器。
 * 该类在请求处理管道中被调用，用于判断请求是否应该被允许访问目标资源。
 *
 * @example 基本守卫定义
 * ```typescript
 * import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
 *
 * @Injectable()
 * export class AuthGuard implements CanActivate {
 *   canActivate(context: ExecutionContext): boolean {
 *     const request = context.switchToHttp().getRequest();
 *     return this.validateRequest(request);
 *   }
 *
 *   private validateRequest(request: any): boolean {
 *     // 验证逻辑
 *     return !!request.headers.authorization;
 *   }
 * }
 * ```
 *
 * @example 异步守卫
 * ```typescript
 * @Injectable()
 * export class JwtAuthGuard implements CanActivate {
 *   constructor(private jwtService: JwtService) {}
 *
 *   async canActivate(context: ExecutionContext): Promise<boolean> {
 *     const request = context.switchToHttp().getRequest();
 *     const token = this.extractToken(request);
 *     try {
 *       const payload = await this.jwtService.verifyAsync(token);
 *       request.user = payload;
 *       return true;
 *     } catch {
 *       return false;
 *     }
 *   }
 * }
 * ```
 *
 * @example 使用 Observable 的守卫
 * ```typescript
 * @Injectable()
 * export class RxjsGuard implements CanActivate {
 *   canActivate(context: ExecutionContext): Observable<boolean> {
 *     return of(true).pipe(
 *       delay(100),
 *       map(() => true)
 *     );
 *   }
 * }
 * ```
 */
export class GuardsConsumer {
  /**
   * 尝试激活（执行）所有守卫
   *
   * 这是守卫系统的核心方法，按顺序执行所有守卫并返回最终结果。
   * 采用短路求值策略：一旦某个守卫返回 false，立即停止执行并返回 false。
   *
   * @template TContext 上下文类型，默认为 ContextType（'http' | 'ws' | 'rpc'）
   * @param guards 要执行的守卫数组
   * @param args 请求参数数组（如 [request, response] 或 [data, ack]）
   * @param instance 控制器实例
   * @param callback 目标处理方法（控制器中的方法）
   * @param type 上下文类型（'http'、'ws' 或 'rpc'）
   * @returns Promise<boolean> 如果所有守卫都通过返回 true，否则返回 false
   *
   * @example 守卫执行顺序
   * ```typescript
   * // 守卫按数组顺序执行
   * // [GlobalGuard, ControllerGuard, MethodGuard]
   * //
   * // 执行流程：
   * // 1. GlobalGuard.canActivate() → true → 继续
   * // 2. ControllerGuard.canActivate() → true → 继续
   * // 3. MethodGuard.canActivate() → true → 允许访问
   * //
   * // 如果第2步返回 false：
   * // 1. GlobalGuard.canActivate() → true → 继续
   * // 2. ControllerGuard.canActivate() → false → 停止，返回 false
   * // 3. MethodGuard 不会被执行
   * ```
   */
  public async tryActivate<TContext extends string = ContextType>(
    guards: CanActivate[],
    args: unknown[],
    instance: Controller,
    callback: (...args: unknown[]) => unknown,
    type?: TContext,
  ): Promise<boolean> {
    // 如果没有守卫，直接允许访问
    if (!guards || isEmpty(guards)) {
      return true;
    }

    // 创建执行上下文，供守卫使用
    const context = this.createContext(args, instance, callback);
    // 设置上下文类型（http/ws/rpc）
    context.setType<TContext>(type!);

    // 按顺序执行每个守卫
    for (const guard of guards) {
      // 调用守卫的 canActivate 方法
      const result = guard.canActivate(context);

      // 处理同步返回的布尔值
      if (typeof result === 'boolean') {
        if (!result) {
          // 守卫拒绝访问，立即返回 false
          return false;
        }
        // 守卫通过，继续下一个
        continue;
      }

      // 处理异步结果（Promise 或 Observable）
      if (await this.pickResult(result)) {
        continue;
      }
      return false;
    }

    // 所有守卫都通过
    return true;
  }

  /**
   * 创建执行上下文
   *
   * 为守卫创建一个包含请求信息的执行上下文对象。
   * 守卫可以通过这个上下文访问请求、响应、控制器类和处理方法等信息。
   *
   * @param args 请求参数数组
   * @param instance 控制器实例
   * @param callback 目标处理方法
   * @returns ExecutionContextHost 执行上下文对象
   *
   * @example 在守卫中使用上下文
   * ```typescript
   * @Injectable()
   * export class RoleGuard implements CanActivate {
   *   canActivate(context: ExecutionContext): boolean {
   *     // 获取 HTTP 请求对象
   *     const request = context.switchToHttp().getRequest();
   *
   *     // 获取控制器类
   *     const controllerClass = context.getClass();
   *     console.log(controllerClass.name); // 'UsersController'
   *
   *     // 获取处理方法
   *     const handler = context.getHandler();
   *     console.log(handler.name); // 'findAll'
   *
   *     // 获取上下文类型
   *     const type = context.getType(); // 'http'
   *
   *     return true;
   *   }
   * }
   * ```
   */
  public createContext(
    args: unknown[],
    instance: Controller,
    callback: (...args: unknown[]) => unknown,
  ): ExecutionContextHost {
    return new ExecutionContextHost(
      args,
      instance.constructor as any,
      callback,
    );
  }

  /**
   * 提取异步结果
   *
   * 处理守卫返回的异步结果，支持 Promise 和 Observable 两种异步模式。
   * 这使得守卫可以灵活地使用不同的异步编程范式。
   *
   * @param result 守卫返回的结果，可以是布尔值、Promise<boolean> 或 Observable<boolean>
   * @returns Promise<boolean> 解析后的布尔结果
   *
   * @example 守卫返回不同类型的结果
   * ```typescript
   * // 1. 同步返回
   * canActivate(): boolean {
   *   return true;
   * }
   *
   * // 2. Promise 返回
   * async canActivate(): Promise<boolean> {
   *   const isValid = await this.authService.validate();
   *   return isValid;
   * }
   *
   * // 3. Observable 返回（适用于响应式编程）
   * canActivate(): Observable<boolean> {
   *   return this.authService.validate$.pipe(
   *     map(user => !!user),
   *     catchError(() => of(false))
   *   );
   * }
   * ```
   */
  public async pickResult(
    result: boolean | Promise<boolean> | Observable<boolean>,
  ): Promise<boolean> {
    // 如果是 Observable，使用 lastValueFrom 转换为 Promise
    if (result instanceof Observable) {
      return lastValueFrom(result);
    }
    // 如果是 Promise 或布尔值，直接 await（布尔值会立即返回）
    return result;
  }
}
