import { HttpStatus } from '../enums/http-status.enum';
import { HttpException, HttpExceptionOptions } from './http.exception';

/**
 * UnprocessableEntityException - 无法处理的实体异常 (HTTP 422)
 *
 * 表示服务器理解请求实体的内容类型，也能解析请求体语法，但无法处理其中包含的指令。
 * 这通常发生在请求格式正确但语义有错误的情况下。
 *
 * ## HTTP 状态码
 * **422 Unprocessable Entity** - 请求格式正确但语义有错误
 *
 * ## 400 vs 422 的区别
 * - **400 Bad Request**: 请求语法错误，服务器无法理解（如 JSON 格式错误）
 * - **422 Unprocessable Entity**: 请求语法正确，但内容存在语义错误（如字段验证失败）
 *
 * ## 常见使用场景
 * - 表单验证失败
 * - 业务逻辑验证不通过
 * - 数据关联性验证失败
 * - 类型转换后的验证错误
 *
 * ## 代码示例
 *
 * ```typescript
 * import { UnprocessableEntityException, Controller, Post, Body, UsePipes, ValidationPipe } from '@nestjs/common';
 *
 * @Controller('users')
 * export class UsersController {
 *   // 配合 class-validator 使用
 *   @Post()
 *   @UsePipes(new ValidationPipe({
 *     exceptionFactory: (errors) => {
 *       const messages = errors.map(err => ({
 *         field: err.property,
 *         errors: Object.values(err.constraints || {})
 *       }));
 *       return new UnprocessableEntityException({
 *         message: '数据验证失败',
 *         errors: messages
 *       });
 *     }
 *   }))
 *   create(@Body() createUserDto: CreateUserDto) {
 *     return this.usersService.create(createUserDto);
 *   }
 * }
 *
 * // 业务逻辑验证
 * @Injectable()
 * export class OrderService {
 *   async createOrder(dto: CreateOrderDto) {
 *     const errors = [];
 *
 *     // 验证用户
 *     const user = await this.userService.findById(dto.userId);
 *     if (!user) {
 *       errors.push({ field: 'userId', message: '用户不存在' });
 *     }
 *
 *     // 验证商品
 *     for (const item of dto.items) {
 *       const product = await this.productService.findById(item.productId);
 *       if (!product) {
 *         errors.push({ field: 'items', message: `商品 ${item.productId} 不存在` });
 *       } else if (product.stock < item.quantity) {
 *         errors.push({ field: 'items', message: `${product.name} 库存不足` });
 *       }
 *     }
 *
 *     if (errors.length > 0) {
 *       throw new UnprocessableEntityException({
 *         statusCode: 422,
 *         message: '订单数据验证失败',
 *         errors
 *       });
 *       // 响应: { "statusCode": 422, "message": "订单数据验证失败", "errors": [...] }
 *     }
 *
 *     return this.orderRepository.create(dto);
 *   }
 * }
 *
 * // 自定义验证管道
 * @Injectable()
 * export class CustomValidationPipe implements PipeTransform {
 *   transform(value: any) {
 *     const errors = this.validate(value);
 *     if (errors.length > 0) {
 *       throw new UnprocessableEntityException(errors);
 *     }
 *     return value;
 *   }
 * }
 * ```
 *
 * @publicApi
 */
export class UnprocessableEntityException extends HttpException {
  /**
   * 创建一个 UnprocessableEntityException 实例
   *
   * @param objectOrError - 错误消息字符串或自定义响应对象
   * @param descriptionOrOptions - 错误描述字符串或包含 cause 和 description 的选项对象
   */
  constructor(
    objectOrError?: any,
    descriptionOrOptions:
      | string
      | HttpExceptionOptions = 'Unprocessable Entity',
  ) {
    const { description, httpExceptionOptions } =
      HttpException.extractDescriptionAndOptionsFrom(descriptionOrOptions);

    super(
      HttpException.createBody(
        objectOrError,
        description!,
        HttpStatus.UNPROCESSABLE_ENTITY,
      ),
      HttpStatus.UNPROCESSABLE_ENTITY,
      httpExceptionOptions,
    );
  }
}
