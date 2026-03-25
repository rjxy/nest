import { Type } from '../index';
import { ArgumentsHost } from './arguments-host.interface';

/**
 * 执行上下文接口
 *
 * 描述当前请求管道的详细信息。ExecutionContext 继承自 ArgumentsHost，
 * 并添加了获取当前控制器类和处理方法的能力。
 *
 * 这个接口主要在守卫（Guards）和拦截器（Interceptors）中使用，
 * 允许你访问当前正在执行的控制器和方法的元数据。
 *
 * @remarks
 * ExecutionContext 是 NestJS 请求生命周期中的重要概念：
 * - 它扩展了 ArgumentsHost，继承了所有上下文切换能力
 * - 提供了反射元数据访问的入口点
 * - 常与 Reflector 配合使用，读取装饰器设置的元数据
 *
 * @example
 * ```typescript
 * import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
 * import { Reflector } from '@nestjs/core';
 *
 * @Injectable()
 * export class RolesGuard implements CanActivate {
 *   constructor(private reflector: Reflector) {}
 *
 *   canActivate(context: ExecutionContext): boolean {
 *     // 获取方法上设置的角色元数据
 *     const roles = this.reflector.get<string[]>('roles', context.getHandler());
 *
 *     // 如果没有设置角色限制，允许访问
 *     if (!roles) {
 *       return true;
 *     }
 *
 *     // 获取请求对象和用户信息
 *     const request = context.switchToHttp().getRequest();
 *     const user = request.user;
 *
 *     // 检查用户是否拥有所需角色
 *     return roles.some(role => user.roles?.includes(role));
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 获取控制器类的元数据
 * @Injectable()
 * export class LoggingInterceptor implements NestInterceptor {
 *   intercept(context: ExecutionContext, next: CallHandler) {
 *     const controllerClass = context.getClass();
 *     const handler = context.getHandler();
 *
 *     console.log(`控制器: ${controllerClass.name}`);
 *     console.log(`方法: ${handler.name}`);
 *
 *     return next.handle();
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 结合多个元数据源
 * @Injectable()
 * export class PermissionsGuard implements CanActivate {
 *   constructor(private reflector: Reflector) {}
 *
 *   canActivate(context: ExecutionContext): boolean {
 *     // 合并方法和类级别的权限要求
 *     const permissions = this.reflector.getAllAndMerge<string[]>(
 *       'permissions',
 *       [context.getHandler(), context.getClass()],
 *     );
 *
 *     if (!permissions.length) {
 *       return true;
 *     }
 *
 *     const request = context.switchToHttp().getRequest();
 *     const user = request.user;
 *
 *     return permissions.every(permission =>
 *       user.permissions?.includes(permission)
 *     );
 *   }
 * }
 * ```
 *
 * @see {@link https://docs.nestjs.com/guards#execution-context | 执行上下文文档}
 * @see ArgumentsHost - 参数宿主接口
 * @publicApi
 */
export interface ExecutionContext extends ArgumentsHost {
  /**
   * 获取当前处理程序所属的控制器类
   *
   * 返回控制器类的类型（构造函数），可以用于：
   * - 读取类级别的装饰器元数据
   * - 获取类名用于日志记录
   * - 动态检查控制器的特性
   *
   * @typeParam T - 控制器类类型
   * @returns 控制器类的类型
   *
   * @example
   * ```typescript
   * const controllerClass = context.getClass();
   * console.log(controllerClass.name);  // 例如: 'UsersController'
   *
   * // 读取类级别的元数据
   * const controllerRoles = this.reflector.get('roles', controllerClass);
   * ```
   */
  getClass<T = any>(): Type<T>;

  /**
   * 获取将在请求管道中被调用的处理方法
   *
   * 返回路由处理方法的引用，可以用于：
   * - 读取方法级别的装饰器元数据
   * - 获取方法名用于日志记录
   * - 动态检查方法的特性
   *
   * @returns 处理方法的引用
   *
   * @example
   * ```typescript
   * const handler = context.getHandler();
   * console.log(handler.name);  // 例如: 'findAll', 'create'
   *
   * // 读取方法级别的元数据
   * const methodRoles = this.reflector.get('roles', handler);
   *
   * // 检查是否是公开路由
   * const isPublic = this.reflector.get('isPublic', handler);
   * ```
   *
   * @example
   * ```typescript
   * // 结合类和方法的元数据
   * const classRoles = this.reflector.get('roles', context.getClass()) || [];
   * const methodRoles = this.reflector.get('roles', context.getHandler()) || [];
   * const allRoles = [...new Set([...classRoles, ...methodRoles])];
   * ```
   */
  getHandler(): Function;
}
