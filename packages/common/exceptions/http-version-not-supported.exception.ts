import { HttpStatus } from '../enums/http-status.enum';
import { HttpException, HttpExceptionOptions } from './http.exception';

/**
 * HttpVersionNotSupportedException - HTTP 版本不支持异常 (HTTP 505)
 *
 * 表示服务器不支持请求中使用的 HTTP 协议版本。
 * 这是一个相对罕见的异常，通常在客户端使用过旧或过新的 HTTP 版本时发生。
 *
 * ## HTTP 状态码
 * **505 HTTP Version Not Supported** - 不支持请求的 HTTP 版本
 *
 * ## 常见使用场景
 * - 服务器不支持请求的 HTTP 版本
 * - 客户端使用了服务器不支持的协议版本
 * - HTTP/2 或 HTTP/3 协议兼容性问题
 * - 旧版客户端使用 HTTP/0.9 或 HTTP/1.0
 *
 * ## 代码示例
 *
 * ```typescript
 * import { HttpVersionNotSupportedException, Controller, Get, Req } from '@nestjs/common';
 *
 * @Controller('api')
 * export class ApiController {
 *   @Get()
 *   handleRequest(@Req() req: Request) {
 *     const httpVersion = req.httpVersion;
 *     const supportedVersions = ['1.1', '2.0'];
 *
 *     if (!supportedVersions.includes(httpVersion)) {
 *       throw new HttpVersionNotSupportedException(`不支持 HTTP/${httpVersion}`);
 *       // 响应: { "statusCode": 505, "message": "不支持 HTTP/1.0", "error": "HTTP Version Not Supported" }
 *     }
 *     return { status: 'ok' };
 *   }
 * }
 *
 * // 版本检查中间件
 * @Injectable()
 * export class HttpVersionMiddleware implements NestMiddleware {
 *   private readonly minVersion = '1.1';
 *
 *   use(req: Request, res: Response, next: NextFunction) {
 *     const version = parseFloat(req.httpVersion);
 *     const minVersionNum = parseFloat(this.minVersion);
 *
 *     if (version < minVersionNum) {
 *       throw new HttpVersionNotSupportedException({
 *         message: 'HTTP 版本过低',
 *         currentVersion: req.httpVersion,
 *         minimumRequired: this.minVersion,
 *         suggestion: '请升级您的客户端或浏览器'
 *       });
 *     }
 *     next();
 *   }
 * }
 *
 * // HTTP/2 要求
 * @Injectable()
 * export class Http2RequiredGuard implements CanActivate {
 *   canActivate(context: ExecutionContext): boolean {
 *     const request = context.switchToHttp().getRequest();
 *
 *     if (request.httpVersion !== '2.0') {
 *       throw new HttpVersionNotSupportedException({
 *         message: '此 API 需要 HTTP/2',
 *         currentVersion: `HTTP/${request.httpVersion}`,
 *         requiredVersion: 'HTTP/2.0'
 *       });
 *     }
 *     return true;
 *   }
 * }
 * ```
 *
 * @publicApi
 */
export class HttpVersionNotSupportedException extends HttpException {
  /**
   * 创建一个 HttpVersionNotSupportedException 实例
   *
   * @param objectOrError - 错误消息字符串或自定义响应对象
   * @param descriptionOrOptions - 错误描述字符串或包含 cause 和 description 的选项对象
   */
  constructor(
    objectOrError?: any,
    descriptionOrOptions:
      | string
      | HttpExceptionOptions = 'HTTP Version Not Supported',
  ) {
    const { description, httpExceptionOptions } =
      HttpException.extractDescriptionAndOptionsFrom(descriptionOrOptions);

    super(
      HttpException.createBody(
        objectOrError,
        description!,
        HttpStatus.HTTP_VERSION_NOT_SUPPORTED,
      ),
      HttpStatus.HTTP_VERSION_NOT_SUPPORTED,
      httpExceptionOptions,
    );
  }
}
