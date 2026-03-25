import { HttpStatus } from '../enums/http-status.enum';
import { HttpException, HttpExceptionOptions } from './http.exception';

/**
 * NotAcceptableException - 不可接受异常 (HTTP 406)
 *
 * 表示服务器无法生成客户端可接受的响应。通常发生在内容协商失败时，
 * 即服务器无法根据请求的 Accept 头部提供合适的响应格式。
 *
 * ## HTTP 状态码
 * **406 Not Acceptable** - 服务器无法生成符合请求 Accept 头部的响应
 *
 * ## 常见使用场景
 * - 客户端请求的内容类型服务器不支持
 * - Accept-Language 请求的语言服务器不支持
 * - Accept-Encoding 请求的编码服务器不支持
 * - API 版本协商失败
 *
 * ## 代码示例
 *
 * ```typescript
 * import { NotAcceptableException, Controller, Get, Headers } from '@nestjs/common';
 *
 * @Controller('data')
 * export class DataController {
 *   @Get()
 *   getData(@Headers('accept') accept: string) {
 *     const supportedTypes = ['application/json', 'application/xml'];
 *
 *     if (!supportedTypes.some(type => accept.includes(type))) {
 *       throw new NotAcceptableException('不支持请求的内容类型');
 *       // 响应: { "statusCode": 406, "message": "不支持请求的内容类型", "error": "Not Acceptable" }
 *     }
 *     return { data: 'content' };
 *   }
 * }
 *
 * // 语言协商
 * @Get('localized')
 * getLocalizedContent(@Headers('accept-language') lang: string) {
 *   const supportedLangs = ['zh-CN', 'en-US'];
 *   if (!supportedLangs.includes(lang)) {
 *     throw new NotAcceptableException({
 *       message: '不支持请求的语言',
 *       supportedLanguages: supportedLangs
 *     });
 *   }
 * }
 * ```
 *
 * @publicApi
 */
export class NotAcceptableException extends HttpException {
  /**
   * 创建一个 NotAcceptableException 实例
   *
   * @param objectOrError - 错误消息字符串或自定义响应对象
   * @param descriptionOrOptions - 错误描述字符串或包含 cause 和 description 的选项对象
   */
  constructor(
    objectOrError?: any,
    descriptionOrOptions: string | HttpExceptionOptions = 'Not Acceptable',
  ) {
    const { description, httpExceptionOptions } =
      HttpException.extractDescriptionAndOptionsFrom(descriptionOrOptions);

    super(
      HttpException.createBody(
        objectOrError,
        description!,
        HttpStatus.NOT_ACCEPTABLE,
      ),
      HttpStatus.NOT_ACCEPTABLE,
      httpExceptionOptions,
    );
  }
}
