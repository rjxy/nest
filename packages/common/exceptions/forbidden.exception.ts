import { HttpStatus } from '../enums/http-status.enum';
import { HttpException, HttpExceptionOptions } from './http.exception';

/**
 * ForbiddenException - 禁止访问异常 (HTTP 403)
 *
 * 表示服务器理解请求但拒绝授权执行。用户身份已验证，但没有足够的权限访问该资源。
 * 与 401 不同，重新进行身份验证不会改变结果。
 *
 * ## HTTP 状态码
 * **403 Forbidden** - 服务器拒绝执行请求
 *
 * ## 401 vs 403 的区别
 * - **401 Unauthorized**: 身份未验证，需要登录
 * - **403 Forbidden**: 身份已验证，但无权访问（权限不足）
 *
 * ## 常见使用场景
 * - 用户没有访问资源的权限
 * - 角色权限不足（如普通用户访问管理员功能）
 * - 账户被禁用或受限
 * - 访问被 IP 白名单限制
 * - 操作被业务规则禁止
 *
 * ## 代码示例
 *
 * ```typescript
 * import { ForbiddenException, Controller, Delete, UseGuards } from '@nestjs/common';
 * import { RolesGuard } from './roles.guard';
 * import { Roles } from './roles.decorator';
 *
 * @Controller('admin')
 * @UseGuards(RolesGuard)
 * export class AdminController {
 *   // 基本用法
 *   @Delete('users/:id')
 *   @Roles('admin')
 *   deleteUser(@Param('id') id: string) {
 *     if (!this.hasDeletePermission()) {
 *       throw new ForbiddenException('您没有删除用户的权限');
 *       // 响应: { "statusCode": 403, "message": "您没有删除用户的权限", "error": "Forbidden" }
 *     }
 *   }
 * }
 *
 * // 在权限守卫中使用
 * @Injectable()
 * export class RolesGuard implements CanActivate {
 *   canActivate(context: ExecutionContext): boolean {
 *     const requiredRoles = this.reflector.get<string[]>('roles', context.getHandler());
 *     const request = context.switchToHttp().getRequest();
 *     const user = request.user;
 *
 *     if (!requiredRoles.some(role => user.roles?.includes(role))) {
 *       throw new ForbiddenException({
 *         statusCode: 403,
 *         code: 'INSUFFICIENT_PERMISSIONS',
 *         message: '权限不足',
 *         requiredRoles,
 *         userRoles: user.roles
 *       });
 *     }
 *     return true;
 *   }
 * }
 *
 * // 业务规则限制
 * @Injectable()
 * export class OrderService {
 *   cancelOrder(orderId: string, userId: string) {
 *     const order = this.findOrder(orderId);
 *
 *     if (order.userId !== userId) {
 *       throw new ForbiddenException('您只能取消自己的订单');
 *     }
 *
 *     if (order.status === 'shipped') {
 *       throw new ForbiddenException('已发货的订单无法取消');
 *     }
 *   }
 * }
 * ```
 *
 * @publicApi
 */
export class ForbiddenException extends HttpException {
  /**
   * 创建一个 ForbiddenException 实例
   *
   * @param objectOrError - 错误消息字符串或自定义响应对象
   * @param descriptionOrOptions - 错误描述字符串或包含 cause 和 description 的选项对象
   *
   * @example
   * ```typescript
   * // 默认消息
   * throw new ForbiddenException();
   * // 响应: { "statusCode": 403, "message": "Forbidden" }
   *
   * // 自定义消息
   * throw new ForbiddenException('没有访问权限');
   * // 响应: { "statusCode": 403, "message": "没有访问权限", "error": "Forbidden" }
   *
   * // 自定义响应体
   * throw new ForbiddenException({
   *   code: 'ROLE_REQUIRED',
   *   message: '需要管理员角色'
   * });
   * ```
   */
  constructor(
    objectOrError?: any,
    descriptionOrOptions: string | HttpExceptionOptions = 'Forbidden',
  ) {
    const { description, httpExceptionOptions } =
      HttpException.extractDescriptionAndOptionsFrom(descriptionOrOptions);

    super(
      HttpException.createBody(
        objectOrError,
        description!,
        HttpStatus.FORBIDDEN,
      ),
      HttpStatus.FORBIDDEN,
      httpExceptionOptions,
    );
  }
}
