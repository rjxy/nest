import { HttpStatus } from '../enums/http-status.enum';
import { HttpException, HttpExceptionOptions } from './http.exception';

/**
 * MethodNotAllowedException - 方法不允许异常 (HTTP 405)
 *
 * 表示请求中的 HTTP 方法不被目标资源支持。例如，对只支持 GET 的端点发送 POST 请求。
 *
 * ## HTTP 状态码
 * **405 Method Not Allowed** - 请求方法不被允许
 *
 * ## 常见使用场景
 * - 对只读资源发送 POST/PUT/DELETE 请求
 * - 请求方法与路由定义不匹配
 * - API 端点明确禁止某些 HTTP 方法
 *
 * ## 代码示例
 *
 * ```typescript
 * import { MethodNotAllowedException, Controller, All, Req } from '@nestjs/common';
 *
 * @Controller('readonly-resource')
 * export class ReadonlyController {
 *   @All()
 *   handleAll(@Req() req: Request) {
 *     if (req.method !== 'GET') {
 *       throw new MethodNotAllowedException('此资源仅支持 GET 请求');
 *       // 响应: { "statusCode": 405, "message": "此资源仅支持 GET 请求", "error": "Method Not Allowed" }
 *     }
 *     return this.getData();
 *   }
 * }
 *
 * // 在中间件中使用
 * @Injectable()
 * export class MethodFilterMiddleware implements NestMiddleware {
 *   use(req: Request, res: Response, next: NextFunction) {
 *     const allowedMethods = ['GET', 'POST'];
 *     if (!allowedMethods.includes(req.method)) {
 *       throw new MethodNotAllowedException({
 *         message: `不支持 ${req.method} 方法`,
 *         allowedMethods
 *       });
 *     }
 *     next();
 *   }
 * }
 * ```
 *
 * @publicApi
 */
export class MethodNotAllowedException extends HttpException {
  /**
   * 创建一个 MethodNotAllowedException 实例
   *
   * @param objectOrError - 错误消息字符串或自定义响应对象
   * @param descriptionOrOptions - 错误描述字符串或包含 cause 和 description 的选项对象
   */
  constructor(
    objectOrError?: any,
    descriptionOrOptions: string | HttpExceptionOptions = 'Method Not Allowed',
  ) {
    const { description, httpExceptionOptions } =
      HttpException.extractDescriptionAndOptionsFrom(descriptionOrOptions);

    super(
      HttpException.createBody(
        objectOrError,
        description!,
        HttpStatus.METHOD_NOT_ALLOWED,
      ),
      HttpStatus.METHOD_NOT_ALLOWED,
      httpExceptionOptions,
    );
  }
}
