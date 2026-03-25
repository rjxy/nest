/**
 * 验证错误接口
 *
 * 定义 class-validator 库返回的验证错误格式。
 * 当数据验证失败时，会返回包含此结构的错误信息。
 *
 * @remarks
 * 验证错误通常在使用 NestJS 的 ValidationPipe 时产生。
 * 了解此结构有助于自定义错误响应格式或实现自定义的验证异常过滤器。
 *
 * class-validator@0.13.0 版本
 *
 * @example
 * ```typescript
 * // 验证错误的典型结构
 * const validationError: ValidationError = {
 *   target: { name: '', age: 'invalid' },  // 被验证的对象
 *   property: 'age',  // 验证失败的属性
 *   value: 'invalid',  // 实际的值
 *   constraints: {
 *     isNumber: 'age 必须是数字',
 *     min: 'age 必须大于 0',
 *   },
 *   children: [],  // 嵌套验证错误
 * };
 * ```
 *
 * @example
 * ```typescript
 * // 在自定义异常过滤器中处理验证错误
 * import { ValidationError } from '@nestjs/common';
 *
 * @Catch(BadRequestException)
 * export class ValidationExceptionFilter implements ExceptionFilter {
 *   catch(exception: BadRequestException, host: ArgumentsHost) {
 *     const response = host.switchToHttp().getResponse();
 *     const exceptionResponse = exception.getResponse() as any;
 *
 *     // 提取验证错误信息
 *     const errors = this.flattenErrors(exceptionResponse.message);
 *
 *     response.status(400).json({
 *       statusCode: 400,
 *       errors,
 *       timestamp: new Date().toISOString(),
 *     });
 *   }
 *
 *   private flattenErrors(errors: ValidationError[]): Record<string, string[]> {
 *     const result: Record<string, string[]> = {};
 *
 *     for (const error of errors) {
 *       if (error.constraints) {
 *         result[error.property] = Object.values(error.constraints);
 *       }
 *       // 处理嵌套错误
 *       if (error.children?.length) {
 *         const nested = this.flattenErrors(error.children);
 *         for (const [key, value] of Object.entries(nested)) {
 *           result[`${error.property}.${key}`] = value;
 *         }
 *       }
 *     }
 *
 *     return result;
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 嵌套对象验证示例
 * class AddressDto {
 *   @IsString()
 *   city: string;
 *
 *   @IsPostalCode()
 *   zipCode: string;
 * }
 *
 * class UserDto {
 *   @IsString()
 *   name: string;
 *
 *   @ValidateNested()
 *   @Type(() => AddressDto)
 *   address: AddressDto;
 * }
 *
 * // 如果 address.zipCode 验证失败，错误结构为：
 * {
 *   property: 'address',
 *   children: [
 *     {
 *       property: 'zipCode',
 *       constraints: { isPostalCode: '无效的邮政编码' },
 *     }
 *   ]
 * }
 * ```
 *
 * @see {@link https://github.com/typestack/class-validator | class-validator 官方文档}
 * @publicApi
 */
export interface ValidationError {
  /**
   * 被验证的目标对象
   *
   * 包含被验证的完整对象。
   * 此属性是可选的，可通过 ValidatorOptions.validationError.target 配置。
   *
   * @remarks
   * 出于安全考虑，生产环境中通常建议禁用此属性，
   * 避免在错误响应中暴露敏感数据。
   */
  target?: Record<string, any>;

  /**
   * 验证失败的属性名
   *
   * 表示对象中哪个属性未通过验证。
   */
  property: string;

  /**
   * 验证失败的实际值
   *
   * 包含未通过验证的属性的实际值。
   * 此属性是可选的，可通过 ValidatorOptions.validationError.value 配置。
   */
  value?: any;

  /**
   * 验证约束及其错误消息
   *
   * 包含所有失败的验证约束及其对应的错误消息。
   * 键是验证装饰器名称（如 'isEmail', 'minLength'），值是错误消息。
   *
   * @example
   * ```typescript
   * constraints: {
   *   isEmail: 'email 必须是有效的邮箱地址',
   *   isNotEmpty: 'email 不能为空',
   * }
   * ```
   */
  constraints?: {
    [type: string]: string;
  };

  /**
   * 嵌套属性的验证错误
   *
   * 当验证嵌套对象时，子属性的验证错误会存储在这里。
   * 这形成了一个递归的错误树结构。
   *
   * @example
   * ```typescript
   * // 对于嵌套的 address 对象
   * children: [
   *   {
   *     property: 'city',
   *     constraints: { isNotEmpty: '城市不能为空' },
   *   },
   * ]
   * ```
   */
  children?: ValidationError[];

  /**
   * 上下文数据
   *
   * 传递给验证结果的临时数据集，用于响应映射。
   * 可以在自定义验证装饰器中设置上下文数据。
   *
   * @example
   * ```typescript
   * // 在自定义装饰器中设置上下文
   * @ValidateIf((o) => o.type === 'premium', {
   *   context: { errorCode: 'PREMIUM_REQUIRED' }
   * })
   * premiumFeature: string;
   *
   * // 错误中的上下文
   * contexts: {
   *   isNotEmpty: { errorCode: 'PREMIUM_REQUIRED' }
   * }
   * ```
   */
  contexts?: {
    [type: string]: any;
  };
}
