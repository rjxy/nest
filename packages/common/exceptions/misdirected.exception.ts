import { HttpStatus } from '../enums/http-status.enum';
import { HttpException, HttpExceptionOptions } from './http.exception';

/**
 * MisdirectedException - 请求定向错误异常 (HTTP 421)
 *
 * 表示请求被定向到了无法产生响应的服务器。当服务器不能为请求 URI 中的
 * scheme 和 authority 组合生成响应时返回此状态码。
 *
 * ## HTTP 状态码
 * **421 Misdirected Request** - 请求被定向到了错误的服务器
 *
 * ## 常见使用场景
 * - HTTP/2 连接复用时的路由错误
 * - 负载均衡配置错误
 * - 多租户系统中的域名路由问题
 * - CDN 或代理服务器配置问题
 *
 * ## 代码示例
 *
 * ```typescript
 * import { MisdirectedException, Controller, Get, Req } from '@nestjs/common';
 *
 * @Controller()
 * export class TenantController {
 *   @Get()
 *   handleRequest(@Req() req: Request) {
 *     const host = req.headers.host;
 *     const expectedDomain = 'api.example.com';
 *
 *     if (!host.includes(expectedDomain)) {
 *       throw new MisdirectedException('请求被定向到了错误的服务器');
 *       // 响应: { "statusCode": 421, "message": "请求被定向到了错误的服务器", "error": "Misdirected" }
 *     }
 *     return this.handleValidRequest(req);
 *   }
 * }
 *
 * // 多租户路由检查
 * @Injectable()
 * export class TenantMiddleware implements NestMiddleware {
 *   use(req: Request, res: Response, next: NextFunction) {
 *     const tenant = this.getTenantFromHost(req.headers.host);
 *     const server = this.getCurrentServer();
 *
 *     if (!server.canServeTenant(tenant)) {
 *       throw new MisdirectedException({
 *         message: '该请求应由其他服务器处理',
 *         tenant,
 *         correctServer: this.getCorrectServerForTenant(tenant)
 *       });
 *     }
 *     next();
 *   }
 * }
 *
 * // HTTP/2 连接验证
 * @Injectable()
 * export class ConnectionGuard implements CanActivate {
 *   canActivate(context: ExecutionContext): boolean {
 *     const request = context.switchToHttp().getRequest();
 *
 *     if (this.isConnectionMisdirected(request)) {
 *       throw new MisdirectedException('HTTP/2 连接被错误复用');
 *     }
 *     return true;
 *   }
 * }
 * ```
 *
 * @publicApi
 */
export class MisdirectedException extends HttpException {
  /**
   * 创建一个 MisdirectedException 实例
   *
   * @param objectOrError - 错误消息字符串或自定义响应对象
   * @param descriptionOrOptions - 错误描述字符串或包含 cause 和 description 的选项对象
   */
  constructor(
    objectOrError?: any,
    descriptionOrOptions: string | HttpExceptionOptions = 'Misdirected',
  ) {
    const { description, httpExceptionOptions } =
      HttpException.extractDescriptionAndOptionsFrom(descriptionOrOptions);

    super(
      HttpException.createBody(
        objectOrError,
        description!,
        HttpStatus.MISDIRECTED,
      ),
      HttpStatus.MISDIRECTED,
      httpExceptionOptions,
    );
  }
}
