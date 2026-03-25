import { HttpStatus } from '../enums/http-status.enum';
import { HttpException, HttpExceptionOptions } from './http.exception';

/**
 * BadRequestException - 错误请求异常 (HTTP 400)
 *
 * 表示客户端发送了服务器无法处理的请求。通常用于请求参数验证失败、
 * 数据格式错误或请求语法不正确的情况。
 *
 * ## HTTP 状态码
 * **400 Bad Request** - 服务器无法理解请求的语法或请求参数无效
 *
 * ## 常见使用场景
 * - 表单验证失败
 * - 请求参数类型不正确
 * - 缺少必需的请求参数
 * - JSON 格式解析错误
 * - 数据格式不符合预期
 *
 * ## 代码示例
 *
 * ```typescript
 * import { BadRequestException, Controller, Post, Body } from '@nestjs/common';
 *
 * @Controller('users')
 * export class UsersController {
 *   // 基本用法
 *   @Post()
 *   create(@Body() createUserDto: CreateUserDto) {
 *     if (!createUserDto.email) {
 *       throw new BadRequestException('邮箱地址不能为空');
 *     }
 *     // 响应: { "statusCode": 400, "message": "邮箱地址不能为空", "error": "Bad Request" }
 *   }
 *
 *   // 带多个验证错误
 *   @Post('register')
 *   register(@Body() dto: RegisterDto) {
 *     const errors = [];
 *     if (!dto.username) errors.push('用户名不能为空');
 *     if (!dto.password) errors.push('密码不能为空');
 *
 *     if (errors.length > 0) {
 *       throw new BadRequestException(errors);
 *       // 响应: { "statusCode": 400, "message": ["用户名不能为空", "密码不能为空"], "error": "Bad Request" }
 *     }
 *   }
 *
 *   // 自定义响应体
 *   @Post('validate')
 *   validate(@Body() dto: any) {
 *     throw new BadRequestException({
 *       statusCode: 400,
 *       code: 'VALIDATION_ERROR',
 *       message: '数据验证失败',
 *       fields: {
 *         email: '邮箱格式不正确',
 *         age: '年龄必须是正整数'
 *       }
 *     });
 *   }
 *
 *   // 带错误原因追踪
 *   @Post('parse')
 *   parseData(@Body() data: string) {
 *     try {
 *       JSON.parse(data);
 *     } catch (error) {
 *       throw new BadRequestException('JSON 格式解析失败', {
 *         cause: error,
 *         description: '请检查数据格式是否正确'
 *       });
 *     }
 *   }
 * }
 * ```
 *
 * @publicApi
 */
export class BadRequestException extends HttpException {
  /**
   * 创建一个 BadRequestException 实例
   *
   * @param objectOrError - 错误消息字符串、错误消息数组或自定义响应对象
   * @param descriptionOrOptions - 错误描述字符串或包含 cause 和 description 的选项对象
   *
   * @example
   * ```typescript
   * // 默认消息
   * throw new BadRequestException();
   * // 响应: { "statusCode": 400, "message": "Bad Request" }
   *
   * // 自定义消息
   * throw new BadRequestException('参数无效');
   * // 响应: { "statusCode": 400, "message": "参数无效", "error": "Bad Request" }
   *
   * // 数组消息（用于多个验证错误）
   * throw new BadRequestException(['字段1无效', '字段2缺失']);
   *
   * // 带错误原因
   * throw new BadRequestException('解析失败', { cause: originalError });
   * ```
   */
  constructor(
    objectOrError?: any,
    descriptionOrOptions: string | HttpExceptionOptions = 'Bad Request',
  ) {
    const { description, httpExceptionOptions } =
      HttpException.extractDescriptionAndOptionsFrom(descriptionOrOptions);

    super(
      HttpException.createBody(
        objectOrError,
        description!,
        HttpStatus.BAD_REQUEST,
      ),
      HttpStatus.BAD_REQUEST,
      httpExceptionOptions,
    );
  }
}
