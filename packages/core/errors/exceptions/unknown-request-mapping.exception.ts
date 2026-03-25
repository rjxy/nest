/**
 * @module @nestjs/core/errors/exceptions/unknown-request-mapping.exception
 * @description 未知请求映射异常 - 当控制器缺少 @Controller 装饰器时抛出
 *
 * UnknownRequestMappingException 在模块的 controllers 数组中发现
 * 一个没有 @Controller() 装饰器的类时被抛出。
 *
 * @remarks
 * 控制器要求：
 * - 必须使用 @Controller() 装饰器标记
 * - 装饰器可以指定路由前缀
 * - 装饰器可以指定版本号
 *
 * @example 错误用法
 * ```typescript
 * // ❌ 错误: 类缺少 @Controller() 装饰器
 * class UserController {
 *   @Get()
 *   findAll() {
 *     return [];
 *   }
 * }
 *
 * @Module({
 *   controllers: [UserController],
 * })
 * class UserModule {}
 * // 抛出: UnknownRequestMappingException
 * // "An invalid controller has been detected. "UserController" does not
 * //  have the @Controller() decorator but it is being listed in the
 * //  "controllers" array of some module."
 * ```
 *
 * @example 正确用法
 * ```typescript
 * import { Controller, Get } from '@nestjs/common';
 *
 * // ✅ 正确: 使用 @Controller() 装饰器
 * @Controller('users')
 * class UserController {
 *   @Get()
 *   findAll() {
 *     return [];
 *   }
 * }
 *
 * @Module({
 *   controllers: [UserController],
 * })
 * class UserModule {}
 * ```
 */
import type { Type } from '@nestjs/common';
import { RuntimeException } from './runtime.exception';
import { UNKNOWN_REQUEST_MAPPING } from '../messages';

/**
 * 未知请求映射异常类
 *
 * 当控制器类没有 @Controller() 装饰器时抛出。
 *
 * @extends RuntimeException
 *
 * @remarks
 * @Controller() 装饰器的作用：
 * - 标记类为控制器
 * - 定义路由前缀
 * - 启用路由元数据收集
 *
 * @example 基本控制器
 * ```typescript
 * @Controller('users')
 * export class UserController {
 *   @Get()
 *   findAll(): User[] {
 *     return this.userService.findAll();
 *   }
 *
 *   @Get(':id')
 *   findOne(@Param('id') id: string): User {
 *     return this.userService.findOne(id);
 *   }
 *
 *   @Post()
 *   create(@Body() createUserDto: CreateUserDto): User {
 *     return this.userService.create(createUserDto);
 *   }
 * }
 * ```
 *
 * @example 带版本的控制器
 * ```typescript
 * import { Controller, Version } from '@nestjs/common';
 *
 * @Controller({
 *   path: 'users',
 *   version: '1',
 * })
 * export class UserControllerV1 {
 *   // GET /v1/users
 *   @Get()
 *   findAll() {}
 * }
 *
 * @Controller({
 *   path: 'users',
 *   version: '2',
 * })
 * export class UserControllerV2 {
 *   // GET /v2/users
 *   @Get()
 *   findAll() {}
 * }
 * ```
 *
 * @example 作用域控制器
 * ```typescript
 * import { Controller, Scope } from '@nestjs/common';
 *
 * @Controller({
 *   path: 'reports',
 *   scope: Scope.REQUEST, // 每个请求创建新实例
 * })
 * export class ReportsController {
 *   private readonly requestId = Math.random().toString(36).substr(2);
 *
 *   @Get()
 *   getReport() {
 *     return { requestId: this.requestId };
 *   }
 * }
 * ```
 *
 * @example 带主机名的控制器
 * ```typescript
 * @Controller({
 *   path: 'admin',
 *   host: 'admin.example.com', // 只响应特定主机名
 * })
 * export class AdminController {
 *   @Get()
 *   dashboard() {
 *     return { message: 'Admin Dashboard' };
 *   }
 * }
 * ```
 *
 * @example 多个路由前缀
 * ```typescript
 * // 单个前缀
 * @Controller('users')
 * export class UserController {}
 * // 匹配: /users
 *
 * // 多个前缀
 * @Controller(['users', 'members'])
 * export class UserController {}
 * // 匹配: /users, /members
 *
 * // 无前缀（根路径）
 * @Controller()
 * export class RootController {}
 * // 匹配: /
 * ```
 */
export class UnknownRequestMappingException extends RuntimeException {
  /**
   * 创建未知请求映射异常实例
   *
   * @param metatype - 缺少 @Controller 装饰器的类
   *
   * @example
   * ```typescript
   * throw new UnknownRequestMappingException(UserController);
   * ```
   */
  constructor(metatype: Type) {
    super(UNKNOWN_REQUEST_MAPPING(metatype));
  }
}
