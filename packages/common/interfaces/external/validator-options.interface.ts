/**
 * 验证器选项接口
 *
 * 定义 class-validator 库进行验证时的配置选项。
 * 这些选项可以传递给 ValidationPipe 或直接使用 validate() 函数时使用。
 *
 * class-validator@0.13.0 版本
 *
 * @remarks
 * NestJS 的 ValidationPipe 内部使用 class-validator 进行数据验证。
 * 通过配置这些选项，你可以精细控制验证行为。
 *
 * @example
 * ```typescript
 * import { ValidationPipe } from '@nestjs/common';
 *
 * // 在 main.ts 中配置全局验证管道
 * app.useGlobalPipes(
 *   new ValidationPipe({
 *     whitelist: true,  // 剥离未定义的属性
 *     forbidNonWhitelisted: true,  // 存在未定义属性时抛出错误
 *     transform: true,  // 自动转换类型
 *     stopAtFirstError: true,  // 遇到第一个错误就停止
 *   }),
 * );
 * ```
 *
 * @example
 * ```typescript
 * // 使用分组验证
 * class CreateUserDto {
 *   @IsNotEmpty({ groups: ['create'] })
 *   @IsOptional({ groups: ['update'] })
 *   name: string;
 *
 *   @IsEmail({}, { groups: ['create', 'update'] })
 *   email: string;
 * }
 *
 * // 创建用户时
 * @Post()
 * @UsePipes(new ValidationPipe({ groups: ['create'] }))
 * create(@Body() dto: CreateUserDto) {}
 *
 * // 更新用户时
 * @Patch(':id')
 * @UsePipes(new ValidationPipe({ groups: ['update'] }))
 * update(@Param('id') id: string, @Body() dto: CreateUserDto) {}
 * ```
 *
 * @see {@link https://github.com/typestack/class-validator | class-validator 官方文档}
 * @publicApi
 */
export interface ValidatorOptions {
  /**
   * 是否启用调试消息
   *
   * 如果设置为 true，class-validator 将在控制台打印额外的警告消息。
   * 适用于开发环境调试。
   *
   * @default false
   */
  enableDebugMessages?: boolean;

  /**
   * 是否跳过 undefined 属性的验证
   *
   * 如果设置为 true，验证器将跳过对象中所有值为 undefined 的属性。
   *
   * @default false
   */
  skipUndefinedProperties?: boolean;

  /**
   * 是否跳过 null 属性的验证
   *
   * 如果设置为 true，验证器将跳过对象中所有值为 null 的属性。
   *
   * @default false
   */
  skipNullProperties?: boolean;

  /**
   * 是否跳过缺失属性的验证
   *
   * 如果设置为 true，验证器将跳过对象中所有值为 null 或 undefined 的属性。
   *
   * @default false
   */
  skipMissingProperties?: boolean;

  /**
   * 是否启用白名单模式
   *
   * 如果设置为 true，验证器将剥离验证对象中没有任何装饰器的属性。
   * 这可以防止客户端发送未预期的属性。
   *
   * @remarks
   * 如果某个属性不需要验证但需要保留，请使用 @Allow() 装饰器。
   *
   * @default false
   *
   * @example
   * ```typescript
   * class CreateUserDto {
   *   @IsString()
   *   name: string;
   *
   *   @IsEmail()
   *   email: string;
   *
   *   // 如果 whitelist: true，客户端发送的 age 字段会被删除
   *   // 除非添加 @Allow() 装饰器
   * }
   * ```
   */
  whitelist?: boolean;

  /**
   * 是否禁止非白名单属性
   *
   * 如果设置为 true，当存在非白名单属性时会抛出错误，而不是静默剥离。
   * 必须与 whitelist: true 配合使用。
   *
   * @default false
   */
  forbidNonWhitelisted?: boolean;

  /**
   * 验证分组
   *
   * 在验证对象时使用的分组。只有属于这些分组的验证规则才会被应用。
   *
   * @example
   * ```typescript
   * class UserDto {
   *   @IsNotEmpty({ groups: ['create'] })
   *   @IsOptional({ groups: ['update'] })
   *   password: string;
   * }
   *
   * // 验证时指定分组
   * validate(dto, { groups: ['create'] });
   * ```
   */
  groups?: string[];

  /**
   * 装饰器的 always 选项的默认值
   *
   * 设置装饰器 always 选项的默认值。可以在装饰器选项中覆盖。
   *
   * @default false
   */
  always?: boolean;

  /**
   * 是否严格使用分组
   *
   * 如果设置为 true，当 groups 未指定或为空时，
   * 将忽略至少有一个分组的装饰器。
   *
   * @default false
   */
  strictGroups?: boolean;

  /**
   * 是否禁用默认错误消息
   *
   * 如果设置为 true，验证将不使用默认消息。
   * 如果没有显式设置，错误消息将始终为 undefined。
   *
   * @default false
   */
  dismissDefaultMessages?: boolean;

  /**
   * 验证错误的特殊选项
   *
   * 控制验证错误中包含哪些信息。
   */
  validationError?: {
    /**
     * 是否在 ValidationError 中暴露目标对象
     *
     * 出于安全考虑，生产环境建议设置为 false。
     *
     * @default true
     */
    target?: boolean;

    /**
     * 是否在 ValidationError 中暴露验证的值
     *
     * 出于安全考虑，生产环境建议设置为 false。
     *
     * @default true
     */
    value?: boolean;
  };

  /**
   * 是否禁止未知值
   *
   * 如果设置为 true，验证未知对象将失败。
   *
   * @default false
   */
  forbidUnknownValues?: boolean;

  /**
   * 是否在第一个错误处停止
   *
   * 当设置为 true 时，给定属性的验证将在遇到第一个错误后停止。
   * 这可以提高验证性能。
   *
   * @default true
   *
   * @example
   * ```typescript
   * class UserDto {
   *   @IsEmail()
   *   @MaxLength(100)
   *   @IsNotEmpty()
   *   email: string;
   * }
   *
   * // stopAtFirstError: true 时，如果 @IsNotEmpty 失败，
   * // @IsEmail 和 @MaxLength 将不会被检查
   * ```
   */
  stopAtFirstError?: boolean;
}
