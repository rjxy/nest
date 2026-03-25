/**
 * 类转换选项接口
 *
 * 定义使用 class-transformer 库进行对象转换时的配置选项。
 * class-transformer 用于将普通 JavaScript 对象转换为类实例，或将类实例转换为普通对象。
 *
 * @remarks
 * class-transformer 是 NestJS 生态中常用的数据转换工具，通常与 class-validator 配合使用。
 * 在 NestJS 的 ValidationPipe 中，这些选项可以通过 `transformOptions` 属性传递。
 *
 * @example
 * ```typescript
 * import { ValidationPipe } from '@nestjs/common';
 *
 * // 在 main.ts 中配置全局转换选项
 * app.useGlobalPipes(
 *   new ValidationPipe({
 *     transform: true,
 *     transformOptions: {
 *       enableImplicitConversion: true,  // 启用隐式类型转换
 *       excludeExtraneousValues: true,   // 排除未定义的属性
 *     },
 *   }),
 * );
 * ```
 *
 * @example
 * ```typescript
 * import { plainToInstance } from 'class-transformer';
 *
 * class UserDto {
 *   @Expose()
 *   name: string;
 *
 *   @Expose({ groups: ['admin'] })
 *   email: string;
 *
 *   @Exclude()
 *   password: string;
 * }
 *
 * const plainObject = { name: 'John', email: 'john@example.com', password: '123' };
 *
 * // 基本转换
 * const user = plainToInstance(UserDto, plainObject);
 *
 * // 使用分组
 * const adminUser = plainToInstance(UserDto, plainObject, {
 *   groups: ['admin'],
 * });
 *
 * // 排除所有属性，只暴露带有 @Expose() 的
 * const safeUser = plainToInstance(UserDto, plainObject, {
 *   strategy: 'excludeAll',
 * });
 * ```
 *
 * @see {@link https://github.com/typestack/class-transformer | class-transformer 官方文档}
 * @publicApi
 */
export interface ClassTransformOptions {
  /**
   * 属性暴露/排除策略
   *
   * - `exposeAll`（默认）: 暴露所有属性，除非明确使用 @Exclude() 排除
   * - `excludeAll`: 排除所有属性，除非明确使用 @Expose() 暴露
   *
   * @default 'exposeAll'
   *
   * @example
   * ```typescript
   * // 使用 excludeAll 策略，只暴露明确标记的属性
   * const result = plainToInstance(UserDto, data, {
   *   strategy: 'excludeAll',
   * });
   * ```
   */
  strategy?: 'excludeAll' | 'exposeAll';

  /**
   * 转换分组
   *
   * 只有属于指定分组的属性才会被转换。
   * 与 @Expose({ groups: ['admin'] }) 配合使用。
   *
   * @example
   * ```typescript
   * class UserDto {
   *   @Expose()
   *   name: string;
   *
   *   @Expose({ groups: ['admin'] })
   *   secretKey: string;
   * }
   *
   * // 只转换 'admin' 分组的属性
   * const adminData = plainToInstance(UserDto, data, {
   *   groups: ['admin'],
   * });
   * ```
   */
  groups?: string[];

  /**
   * 版本号
   *
   * 只有 "since" > version < "until" 范围内的属性才会被转换。
   * 与 @Expose({ since: 1, until: 3 }) 配合使用。
   *
   * @example
   * ```typescript
   * class ApiResponse {
   *   @Expose({ since: 1 })
   *   data: any;
   *
   *   @Expose({ since: 2 })
   *   meta: any;
   *
   *   @Expose({ until: 2 })
   *   legacyField: any;  // 只在 version < 2 时暴露
   * }
   * ```
   */
  version?: number;

  /**
   * 排除属性前缀列表
   *
   * 以这些前缀开头的属性将被跳过。
   * 常用于排除私有属性（如以 "_" 或 "__" 开头的属性）。
   * 仅在 "exposeAll" 策略下有效。
   *
   * @example
   * ```typescript
   * class User {
   *   name: string;
   *   _privateField: string;
   *   __internalField: string;
   * }
   *
   * const result = plainToInstance(User, data, {
   *   excludePrefixes: ['_', '__'],
   * });
   * // result 将不包含 _privateField 和 __internalField
   * ```
   */
  excludePrefixes?: string[];

  /**
   * 是否忽略装饰器
   *
   * 如果设置为 true，class-transformer 将忽略所有 @Expose 和 @Exclude 装饰器。
   * 适用于只想"克隆"对象而不应用装饰器效果的场景。
   *
   * @default false
   */
  ignoreDecorators?: boolean;

  /**
   * 目标类型映射
   *
   * 允许在不使用 @Type 装饰器的情况下设置转换对象的类型。
   * 适用于转换外部类或已有类型元数据的场景。
   */
  targetMaps?: any[];

  /**
   * 是否启用循环引用检查
   *
   * 如果设置为 true，class-transformer 将执行循环引用检查。
   * 当你确定类型可能存在循环依赖时，应启用此选项。
   *
   * @default false
   */
  enableCircularCheck?: boolean;

  /**
   * 是否启用隐式类型转换
   *
   * 如果设置为 true，class-transformer 将根据 TypeScript 反射的类型信息自动进行类型转换。
   * 例如，将字符串 "123" 自动转换为数字 123。
   *
   * @default false
   *
   * @example
   * ```typescript
   * class CreateUserDto {
   *   age: number;  // 如果启用，字符串 "25" 会自动转换为数字 25
   * }
   *
   * app.useGlobalPipes(
   *   new ValidationPipe({
   *     transform: true,
   *     transformOptions: {
   *       enableImplicitConversion: true,
   *     },
   *   }),
   * );
   * ```
   */
  enableImplicitConversion?: boolean;

  /**
   * 是否排除多余的值
   *
   * 如果设置为 true，class-transformer 将排除不属于原始类定义的属性。
   * 所有类属性都会被暴露（即使值为 undefined）。
   *
   * @default false
   *
   * @example
   * ```typescript
   * class UserDto {
   *   @Expose()
   *   name: string;
   * }
   *
   * const data = { name: 'John', unknownField: 'value' };
   * const result = plainToInstance(UserDto, data, {
   *   excludeExtraneousValues: true,
   * });
   * // result = { name: 'John' }，unknownField 被排除
   * ```
   */
  excludeExtraneousValues?: boolean;

  /**
   * 是否暴露默认值
   *
   * 如果设置为 true，class-transformer 将为未提供的字段使用类中定义的默认值。
   * 适用于将普通对象转换为类且类有可选字段带默认值的场景。
   *
   * @default false
   *
   * @example
   * ```typescript
   * class Config {
   *   host: string;
   *   port: number = 3000;  // 默认值
   * }
   *
   * const result = plainToInstance(Config, { host: 'localhost' }, {
   *   exposeDefaultValues: true,
   * });
   * // result = { host: 'localhost', port: 3000 }
   * ```
   */
  exposeDefaultValues?: boolean;

  /**
   * 是否暴露未设置的字段
   *
   * 当设置为 true 时，值为 `undefined` 的字段将包含在类到普通对象的转换结果中。
   * 否则这些字段将从结果中省略。
   *
   * @default true
   */
  exposeUnsetFields?: boolean;
}
