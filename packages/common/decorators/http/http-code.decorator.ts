/**
 * @fileoverview HttpCode HTTP 状态码装饰器
 *
 * @HttpCode() 装饰器用于自定义路由处理器返回的 HTTP 状态码。
 * 默认情况下，POST 返回 201，其他方法返回 200。
 *
 * HTTP 状态码分类:
 * - 1xx: 信息性响应
 * - 2xx: 成功响应（200 OK, 201 Created, 204 No Content）
 * - 3xx: 重定向（301 永久重定向, 302 临时重定向）
 * - 4xx: 客户端错误（400 Bad Request, 401 Unauthorized, 404 Not Found）
 * - 5xx: 服务器错误（500 Internal Server Error）
 *
 * 元数据存储:
 * - HTTP_CODE_METADATA: 存储自定义的 HTTP 状态码
 */

import { HTTP_CODE_METADATA } from '../../constants';

/**
 * @HttpCode() 装饰器
 *
 * 定义路由处理器的 HTTP 响应状态码。
 * 覆盖默认的状态码设置。
 *
 * 默认状态码:
 * - GET: 200
 * - POST: 201
 * - PUT/PATCH/DELETE: 200
 *
 * @param statusCode HTTP 响应状态码
 * @returns MethodDecorator 方法装饰器
 *
 * @example
 * ```typescript
 * @Controller('users')
 * export class UsersController {
 *   // 创建用户，返回 201 Created（这是 POST 的默认行为）
 *   @Post()
 *   @HttpCode(201)
 *   create(@Body() createUserDto: CreateUserDto) {
 *     return this.usersService.create(createUserDto);
 *   }
 *
 *   // 删除用户，返回 204 No Content
 *   @Delete(':id')
 *   @HttpCode(204)
 *   remove(@Param('id') id: string) {
 *     return this.usersService.remove(id);
 *     // 返回值会被忽略，因为 204 不应有响应体
 *   }
 *
 *   // 接受请求但不立即处理，返回 202 Accepted
 *   @Post('process')
 *   @HttpCode(202)
 *   processAsync(@Body() data: ProcessDto) {
 *     this.queue.add(data);  // 添加到队列异步处理
 *     return { message: '请求已接受，正在处理中' };
 *   }
 *
 *   // 登录接口，成功返回 200 而不是 201
 *   @Post('login')
 *   @HttpCode(200)
 *   login(@Body() loginDto: LoginDto) {
 *     return this.authService.login(loginDto);
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 常用 HTTP 状态码参考
 *
 * // 200 OK - 请求成功
 * @HttpCode(200)
 *
 * // 201 Created - 资源创建成功
 * @HttpCode(201)
 *
 * // 202 Accepted - 请求已接受，等待处理
 * @HttpCode(202)
 *
 * // 204 No Content - 成功但无响应体（常用于 DELETE）
 * @HttpCode(204)
 *
 * // 使用 HttpStatus 枚举（更语义化）
 * import { HttpStatus } from '@nestjs/common';
 *
 * @HttpCode(HttpStatus.NO_CONTENT)  // 204
 * @HttpCode(HttpStatus.ACCEPTED)    // 202
 * @HttpCode(HttpStatus.CREATED)     // 201
 * ```
 */
export function HttpCode(statusCode: number): MethodDecorator {
  return (
    target: object,
    key: string | symbol,
    descriptor: TypedPropertyDescriptor<any>,
  ) => {
    // 将状态码存储到方法的元数据
    Reflect.defineMetadata(HTTP_CODE_METADATA, statusCode, descriptor.value);
    return descriptor;
  };
}
