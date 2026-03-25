/**
 * HTTP 异常响应体消息类型
 *
 * @description
 * 定义 HTTP 异常响应体中 message 字段的可接受类型。
 * 支持三种类型：
 * - `string`: 单条错误消息
 * - `string[]`: 多条错误消息数组（常用于验证错误）
 * - `number`: 数字类型的错误码
 *
 * @example
 * ```typescript
 * // 单条错误消息
 * const message1: HttpExceptionBodyMessage = '用户未找到';
 *
 * // 多条验证错误消息
 * const message2: HttpExceptionBodyMessage = [
 *   '邮箱格式不正确',
 *   '密码长度必须大于6位',
 *   '用户名不能为空'
 * ];
 *
 * // 数字错误码
 * const message3: HttpExceptionBodyMessage = 10001;
 * ```
 *
 * @see HttpExceptionBody
 * @publicApi
 */
export type HttpExceptionBodyMessage = string | string[] | number;

/**
 * HTTP 异常响应体接口
 *
 * @description
 * 定义 NestJS 中 HTTP 异常响应的标准结构。当抛出 HttpException 或其子类时，
 * 框架会自动将异常转换为符合此接口的 JSON 响应体。
 *
 * ## 使用场景
 *
 * 1. **自定义异常过滤器**: 在自定义异常过滤器中格式化错误响应
 * 2. **统一错误处理**: 确保 API 返回一致的错误响应格式
 * 3. **类型检查**: 在 TypeScript 中进行类型安全的错误响应处理
 *
 * @example
 * ```typescript
 * import { HttpException, HttpStatus } from '@nestjs/common';
 *
 * // 示例1: 基础使用 - 抛出带自定义响应体的异常
 * throw new HttpException(
 *   {
 *     message: '用户不存在',
 *     error: 'Not Found',
 *     statusCode: 404
 *   } as HttpExceptionBody,
 *   HttpStatus.NOT_FOUND
 * );
 *
 * // 示例2: 在异常过滤器中使用
 * @Catch(HttpException)
 * export class HttpExceptionFilter implements ExceptionFilter {
 *   catch(exception: HttpException, host: ArgumentsHost) {
 *     const ctx = host.switchToHttp();
 *     const response = ctx.getResponse<Response>();
 *     const status = exception.getStatus();
 *
 *     const body: HttpExceptionBody = {
 *       statusCode: status,
 *       message: exception.message,
 *       error: HttpStatus[status],
 *     };
 *
 *     response.status(status).json(body);
 *   }
 * }
 *
 * // 示例3: 验证错误响应（多条消息）
 * const validationErrorBody: HttpExceptionBody = {
 *   statusCode: 400,
 *   message: ['邮箱格式错误', '密码太短'],
 *   error: 'Bad Request'
 * };
 * ```
 *
 * @see HttpException
 * @see HttpExceptionBodyMessage
 * @publicApi
 */
export interface HttpExceptionBody {
  /**
   * 错误消息
   *
   * @description
   * 描述错误的详细信息，可以是：
   * - 单条字符串消息
   * - 多条消息的字符串数组（常见于验证错误）
   * - 数字错误码
   */
  message: HttpExceptionBodyMessage;

  /**
   * 错误类型
   *
   * @description
   * HTTP 错误的简短描述，通常对应 HTTP 状态码的标准名称。
   * 例如：'Not Found'、'Bad Request'、'Unauthorized' 等。
   * 此字段为可选项。
   */
  error?: string;

  /**
   * HTTP 状态码
   *
   * @description
   * HTTP 响应状态码，如 400、401、404、500 等。
   * 应与实际的 HTTP 响应状态码保持一致。
   */
  statusCode: number;
}
