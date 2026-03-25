import { HttpStatus } from '../enums/http-status.enum';
import { HttpException, HttpExceptionOptions } from './http.exception';

/**
 * InternalServerErrorException - 内部服务器错误异常 (HTTP 500)
 *
 * 表示服务器遇到了意外情况，无法完成请求。这是一个通用的服务器端错误，
 * 当没有更具体的错误可用时使用此异常。
 *
 * ## HTTP 状态码
 * **500 Internal Server Error** - 服务器内部错误
 *
 * ## 使用建议
 * - 这通常表示代码中的 bug 或未处理的异常
 * - 在生产环境中，应避免向客户端暴露详细的错误信息
 * - 应该记录详细的错误日志以便调试
 *
 * ## 常见使用场景
 * - 未捕获的异常
 * - 数据库操作失败
 * - 外部服务调用失败
 * - 配置错误
 * - 代码逻辑错误
 *
 * ## 代码示例
 *
 * ```typescript
 * import { InternalServerErrorException, Controller, Get } from '@nestjs/common';
 *
 * @Controller('data')
 * export class DataController {
 *   @Get()
 *   async getData() {
 *     try {
 *       return await this.dataService.fetchData();
 *     } catch (error) {
 *       // 记录详细错误日志
 *       this.logger.error('获取数据失败', error.stack);
 *
 *       // 向客户端返回通用错误信息
 *       throw new InternalServerErrorException('服务器内部错误，请稍后重试');
 *       // 响应: { "statusCode": 500, "message": "服务器内部错误，请稍后重试", "error": "Internal Server Error" }
 *     }
 *   }
 * }
 *
 * // 数据库操作失败
 * @Injectable()
 * export class UserService {
 *   async createUser(dto: CreateUserDto) {
 *     try {
 *       return await this.userRepository.save(dto);
 *     } catch (error) {
 *       this.logger.error('创建用户失败', { dto, error });
 *       throw new InternalServerErrorException({
 *         message: '创建用户失败',
 *         code: 'DB_ERROR'
 *       }, {
 *         cause: error,
 *         description: '数据库写入失败'
 *       });
 *     }
 *   }
 * }
 *
 * // 全局异常过滤器中使用
 * @Catch()
 * export class AllExceptionsFilter implements ExceptionFilter {
 *   catch(exception: unknown, host: ArgumentsHost) {
 *     // 将未知异常转换为 500 错误
 *     if (!(exception instanceof HttpException)) {
 *       this.logger.error('未处理的异常', exception);
 *       throw new InternalServerErrorException('系统繁忙，请稍后重试');
 *     }
 *     // 处理 HttpException...
 *   }
 * }
 * ```
 *
 * @publicApi
 */
export class InternalServerErrorException extends HttpException {
  /**
   * 创建一个 InternalServerErrorException 实例
   *
   * @param objectOrError - 错误消息字符串或自定义响应对象
   * @param descriptionOrOptions - 错误描述字符串或包含 cause 和 description 的选项对象
   */
  constructor(
    objectOrError?: any,
    descriptionOrOptions:
      | string
      | HttpExceptionOptions = 'Internal Server Error',
  ) {
    const { description, httpExceptionOptions } =
      HttpException.extractDescriptionAndOptionsFrom(descriptionOrOptions);

    super(
      HttpException.createBody(
        objectOrError,
        description!,
        HttpStatus.INTERNAL_SERVER_ERROR,
      ),
      HttpStatus.INTERNAL_SERVER_ERROR,
      httpExceptionOptions,
    );
  }
}
