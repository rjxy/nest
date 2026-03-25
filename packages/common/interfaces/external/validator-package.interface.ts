import { ValidationError } from './validation-error.interface';
import { ValidatorOptions } from './validator-options.interface';

/**
 * 验证器包接口
 *
 * 定义 class-validator 库需要实现的核心验证方法。
 * NestJS 内部使用此接口来与 class-validator 库进行交互。
 *
 * @remarks
 * 此接口允许 NestJS 在运行时动态加载和使用 class-validator 库，
 * 而不需要将其作为硬依赖。这使得 class-validator 成为可选依赖。
 *
 * @example
 * ```typescript
 * import { validate } from 'class-validator';
 *
 * // ValidatorPackage 接口的实际实现
 * const validator: ValidatorPackage = {
 *   validate,  // 直接使用 class-validator 的 validate 函数
 * };
 * ```
 *
 * @example
 * ```typescript
 * // 在自定义验证服务中使用
 * @Injectable()
 * export class CustomValidationService {
 *   constructor(private validator: ValidatorPackage) {}
 *
 *   async validateDto<T extends object>(dto: T): Promise<ValidationResult<T>> {
 *     const errors = await this.validator.validate(dto, {
 *       whitelist: true,
 *       forbidNonWhitelisted: true,
 *     });
 *
 *     if (errors.length > 0) {
 *       return {
 *         isValid: false,
 *         errors: this.formatErrors(errors),
 *       };
 *     }
 *
 *     return { isValid: true, data: dto };
 *   }
 *
 *   private formatErrors(errors: ValidationError[]): string[] {
 *     return errors.flatMap(error =>
 *       Object.values(error.constraints || {})
 *     );
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 同步验证（当所有验证器都是同步的时候）
 * import { validateSync } from 'class-validator';
 *
 * class UserDto {
 *   @IsString()
 *   @MinLength(2)
 *   name: string;
 * }
 *
 * const dto = new UserDto();
 * dto.name = 'J';
 *
 * // 同步验证
 * const errors: ValidationError[] = validateSync(dto);
 * // errors[0].constraints = { minLength: 'name 长度必须大于等于 2' }
 * ```
 *
 * @see ValidationError - 验证错误接口
 * @see ValidatorOptions - 验证器选项接口
 * @see {@link https://github.com/typestack/class-validator | class-validator 官方文档}
 */
export interface ValidatorPackage {
  /**
   * 验证对象
   *
   * 根据对象类定义的验证装饰器验证给定对象。
   * 可以同步或异步返回验证错误数组。
   *
   * @param object - 要验证的对象实例
   * @param validatorOptions - 可选的验证选项
   * @returns 验证错误数组，如果验证通过则为空数组。可以是同步返回或 Promise。
   *
   * @example
   * ```typescript
   * import { IsEmail, IsNotEmpty, MinLength } from 'class-validator';
   *
   * class CreateUserDto {
   *   @IsNotEmpty({ message: '名字不能为空' })
   *   @MinLength(2, { message: '名字长度至少为 2 个字符' })
   *   name: string;
   *
   *   @IsEmail({}, { message: '请输入有效的邮箱地址' })
   *   email: string;
   * }
   *
   * // 异步验证
   * const dto = new CreateUserDto();
   * dto.name = '';
   * dto.email = 'invalid-email';
   *
   * const errors = await validator.validate(dto);
   * // errors = [
   * //   { property: 'name', constraints: { isNotEmpty: '名字不能为空', minLength: '...' } },
   * //   { property: 'email', constraints: { isEmail: '请输入有效的邮箱地址' } }
   * // ]
   * ```
   *
   * @example
   * ```typescript
   * // 带选项的验证
   * const errors = await validator.validate(dto, {
   *   skipMissingProperties: false,  // 不跳过缺失的属性
   *   whitelist: true,  // 剥离未定义的属性
   *   forbidNonWhitelisted: true,  // 存在未定义属性时报错
   *   groups: ['create'],  // 只验证 'create' 分组的规则
   * });
   * ```
   */
  validate(
    object: unknown,
    validatorOptions?: ValidatorOptions,
  ): ValidationError[] | Promise<ValidationError[]>;
}
