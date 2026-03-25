/**
 * 控制器元数据接口
 *
 * 定义控制器的配置元数据，用于描述控制器的路由前缀和其他配置选项。
 * 这些元数据通过 `@Controller()` 装饰器设置，并在运行时被 NestJS 框架读取。
 *
 * @remarks
 * 控制器元数据主要用于：
 * - 定义路由前缀，用于组织和分组相关的路由
 * - 与 HTTP 方法装饰器组合形成完整的路由路径
 *
 * @example
 * ```typescript
 * import { Controller, Get } from '@nestjs/common';
 *
 * // 设置路由前缀为 'users'
 * // 所有方法的路由都会以 /users 开头
 * @Controller('users')
 * export class UsersController {
 *   // 完整路由: GET /users
 *   @Get()
 *   findAll() {
 *     return [];
 *   }
 *
 *   // 完整路由: GET /users/profile
 *   @Get('profile')
 *   getProfile() {
 *     return { name: 'John' };
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 嵌套路由前缀
 * @Controller('admin/users')
 * export class AdminUsersController {
 *   // 完整路由: GET /admin/users
 *   @Get()
 *   findAll() {
 *     return [];
 *   }
 *
 *   // 完整路由: DELETE /admin/users/:id
 *   @Delete(':id')
 *   remove(@Param('id') id: string) {
 *     return { deleted: id };
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 空路由前缀（根路由）
 * @Controller()
 * export class AppController {
 *   // 完整路由: GET /
 *   @Get()
 *   getHello() {
 *     return 'Hello World!';
 *   }
 * }
 * ```
 *
 * @see Controller - 控制器类型定义
 * @publicApi
 */
export interface ControllerMetadata {
  /**
   * 控制器的路由前缀路径
   *
   * 定义该控制器下所有路由的公共前缀。
   * 如果未指定，则使用空字符串作为前缀。
   *
   * @example
   * ```typescript
   * // path: 'users' -> 所有路由以 /users 开头
   * // path: 'api/v1/users' -> 所有路由以 /api/v1/users 开头
   * // path: undefined -> 路由直接从根路径开始
   * ```
   */
  path?: string;
}
