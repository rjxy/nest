import { HttpStatus } from '../enums/http-status.enum';
import { HttpException, HttpExceptionOptions } from './http.exception';

/**
 * UnauthorizedException - 未授权异常 (HTTP 401)
 *
 * 表示请求缺少有效的身份验证凭据。当用户未登录、Token 过期或无效时抛出此异常。
 * 注意：此异常表示"未认证"，而非"未授权"（后者应使用 ForbiddenException）。
 *
 * ## HTTP 状态码
 * **401 Unauthorized** - 请求需要用户身份验证
 *
 * ## 401 vs 403 的区别
 * - **401 Unauthorized**: 用户身份未验证（未登录、Token 无效）
 * - **403 Forbidden**: 用户身份已验证，但没有权限执行该操作
 *
 * ## 常见使用场景
 * - 用户未登录访问受保护资源
 * - JWT Token 过期或无效
 * - API Key 无效或缺失
 * - Session 会话过期
 * - 身份验证失败
 *
 * ## 代码示例
 *
 * ```typescript
 * import { UnauthorizedException, Controller, Get, UseGuards } from '@nestjs/common';
 * import { AuthGuard } from './auth.guard';
 *
 * @Controller('profile')
 * export class ProfileController {
 *   // 基本用法
 *   @Get()
 *   getProfile() {
 *     const user = this.getCurrentUser();
 *     if (!user) {
 *       throw new UnauthorizedException('请先登录');
 *       // 响应: { "statusCode": 401, "message": "请先登录", "error": "Unauthorized" }
 *     }
 *     return user;
 *   }
 * }
 *
 * // 在守卫中使用
 * @Injectable()
 * export class JwtAuthGuard implements CanActivate {
 *   canActivate(context: ExecutionContext): boolean {
 *     const request = context.switchToHttp().getRequest();
 *     const token = request.headers.authorization;
 *
 *     if (!token) {
 *       throw new UnauthorizedException('缺少认证令牌');
 *     }
 *
 *     try {
 *       const payload = this.jwtService.verify(token);
 *       request.user = payload;
 *       return true;
 *     } catch (error) {
 *       throw new UnauthorizedException('令牌无效或已过期', {
 *         cause: error,
 *         description: 'JWT验证失败'
 *       });
 *     }
 *   }
 * }
 *
 * // 自定义响应体
 * throw new UnauthorizedException({
 *   statusCode: 401,
 *   code: 'TOKEN_EXPIRED',
 *   message: '登录已过期，请重新登录',
 *   redirectTo: '/login'
 * });
 * ```
 *
 * @publicApi
 */
export class UnauthorizedException extends HttpException {
  /**
   * 创建一个 UnauthorizedException 实例
   *
   * @param objectOrError - 错误消息字符串或自定义响应对象
   * @param descriptionOrOptions - 错误描述字符串或包含 cause 和 description 的选项对象
   *
   * @example
   * ```typescript
   * // 默认消息
   * throw new UnauthorizedException();
   * // 响应: { "statusCode": 401, "message": "Unauthorized" }
   *
   * // 自定义消息
   * throw new UnauthorizedException('Token 已过期');
   * // 响应: { "statusCode": 401, "message": "Token 已过期", "error": "Unauthorized" }
   *
   * // 带错误原因追踪
   * throw new UnauthorizedException('身份验证失败', {
   *   cause: jwtError,
   *   description: '令牌解析出错'
   * });
   * ```
   */
  constructor(
    objectOrError?: any,
    descriptionOrOptions: string | HttpExceptionOptions = 'Unauthorized',
  ) {
    const { description, httpExceptionOptions } =
      HttpException.extractDescriptionAndOptionsFrom(descriptionOrOptions);

    super(
      HttpException.createBody(
        objectOrError,
        description!,
        HttpStatus.UNAUTHORIZED,
      ),
      HttpStatus.UNAUTHORIZED,
      httpExceptionOptions,
    );
  }
}
