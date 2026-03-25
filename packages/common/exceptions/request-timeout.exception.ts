import { HttpStatus } from '../enums/http-status.enum';
import { HttpException, HttpExceptionOptions } from './http.exception';

/**
 * RequestTimeoutException - 请求超时异常 (HTTP 408)
 *
 * 表示服务器在等待请求时超时。当客户端在服务器准备等待的时间内
 * 没有产生请求时使用。
 *
 * ## HTTP 状态码
 * **408 Request Timeout** - 服务器等待请求超时
 *
 * ## 常见使用场景
 * - 客户端请求处理时间过长
 * - 上传大文件超时
 * - 长连接保持超时
 * - 异步操作等待超时
 *
 * ## 代码示例
 *
 * ```typescript
 * import { RequestTimeoutException, Controller, Post, Body } from '@nestjs/common';
 *
 * @Controller('process')
 * export class ProcessController {
 *   @Post()
 *   async processData(@Body() data: any) {
 *     const timeout = 30000; // 30秒
 *     const startTime = Date.now();
 *
 *     try {
 *       const result = await Promise.race([
 *         this.longRunningTask(data),
 *         new Promise((_, reject) =>
 *           setTimeout(() => reject(new Error('Timeout')), timeout)
 *         )
 *       ]);
 *       return result;
 *     } catch (error) {
 *       if (error.message === 'Timeout') {
 *         throw new RequestTimeoutException('处理请求超时，请稍后重试');
 *         // 响应: { "statusCode": 408, "message": "处理请求超时，请稍后重试", "error": "Request Timeout" }
 *       }
 *       throw error;
 *     }
 *   }
 * }
 *
 * // 在拦截器中使用
 * @Injectable()
 * export class TimeoutInterceptor implements NestInterceptor {
 *   intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
 *     return next.handle().pipe(
 *       timeout(5000),
 *       catchError(err => {
 *         if (err instanceof TimeoutError) {
 *           throw new RequestTimeoutException('请求处理超时');
 *         }
 *         throw err;
 *       })
 *     );
 *   }
 * }
 * ```
 *
 * @publicApi
 */
export class RequestTimeoutException extends HttpException {
  /**
   * 创建一个 RequestTimeoutException 实例
   *
   * @param objectOrError - 错误消息字符串或自定义响应对象
   * @param descriptionOrOptions - 错误描述字符串或包含 cause 和 description 的选项对象
   */
  constructor(
    objectOrError?: any,
    descriptionOrOptions: string | HttpExceptionOptions = 'Request Timeout',
  ) {
    const { description, httpExceptionOptions } =
      HttpException.extractDescriptionAndOptionsFrom(descriptionOrOptions);

    super(
      HttpException.createBody(
        objectOrError,
        description!,
        HttpStatus.REQUEST_TIMEOUT,
      ),
      HttpStatus.REQUEST_TIMEOUT,
      httpExceptionOptions,
    );
  }
}
