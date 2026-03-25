import { HttpStatus } from '../enums/http-status.enum';
import { HttpException, HttpExceptionOptions } from './http.exception';

/**
 * ConflictException - 冲突异常 (HTTP 409)
 *
 * 表示请求与服务器当前状态存在冲突。通常在尝试创建已存在的资源、
 * 并发更新冲突或违反业务规则时抛出。
 *
 * ## HTTP 状态码
 * **409 Conflict** - 请求与当前资源状态冲突
 *
 * ## 常见使用场景
 * - 创建用户时用户名/邮箱已存在
 * - 并发编辑导致的版本冲突
 * - 乐观锁更新失败
 * - 违反唯一性约束
 * - 资源状态不允许的操作
 *
 * ## 代码示例
 *
 * ```typescript
 * import { ConflictException, Controller, Post, Body } from '@nestjs/common';
 *
 * @Controller('users')
 * export class UsersController {
 *   // 注册时检查用户名
 *   @Post('register')
 *   async register(@Body() dto: CreateUserDto) {
 *     const existingUser = await this.usersService.findByEmail(dto.email);
 *     if (existingUser) {
 *       throw new ConflictException('该邮箱已被注册');
 *       // 响应: { "statusCode": 409, "message": "该邮箱已被注册", "error": "Conflict" }
 *     }
 *     return this.usersService.create(dto);
 *   }
 * }
 *
 * // 乐观锁并发控制
 * @Injectable()
 * export class ArticleService {
 *   async update(id: string, dto: UpdateArticleDto, version: number) {
 *     const article = await this.findById(id);
 *
 *     if (article.version !== version) {
 *       throw new ConflictException({
 *         statusCode: 409,
 *         code: 'VERSION_CONFLICT',
 *         message: '文章已被其他人修改，请刷新后重试',
 *         currentVersion: article.version,
 *         yourVersion: version
 *       });
 *     }
 *
 *     return this.articleRepository.update(id, { ...dto, version: version + 1 });
 *   }
 * }
 *
 * // 业务状态冲突
 * @Injectable()
 * export class OrderService {
 *   async cancelOrder(orderId: string) {
 *     const order = await this.findById(orderId);
 *
 *     if (order.status === 'cancelled') {
 *       throw new ConflictException('订单已经被取消');
 *     }
 *
 *     if (order.status === 'completed') {
 *       throw new ConflictException('已完成的订单无法取消');
 *     }
 *   }
 * }
 * ```
 *
 * @publicApi
 */
export class ConflictException extends HttpException {
  /**
   * 创建一个 ConflictException 实例
   *
   * @param objectOrError - 错误消息字符串或自定义响应对象
   * @param descriptionOrOptions - 错误描述字符串或包含 cause 和 description 的选项对象
   */
  constructor(
    objectOrError?: any,
    descriptionOrOptions: string | HttpExceptionOptions = 'Conflict',
  ) {
    const { description, httpExceptionOptions } =
      HttpException.extractDescriptionAndOptionsFrom(descriptionOrOptions);

    super(
      HttpException.createBody(
        objectOrError,
        description!,
        HttpStatus.CONFLICT,
      ),
      HttpStatus.CONFLICT,
      httpExceptionOptions,
    );
  }
}
