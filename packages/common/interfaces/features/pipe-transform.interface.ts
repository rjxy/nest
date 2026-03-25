import { Type } from '../type.interface';
import { Paramtype } from './paramtype.interface';

/**
 * 转换函数类型
 *
 * 定义用于转换参数值的函数签名。
 * 接收原始值和参数元数据，返回转换后的值。
 *
 * @typeParam T - 输入值类型
 *
 * @example
 * ```typescript
 * const transform: Transform<string> = (value, metadata) => {
 *   if (metadata.type === 'param') {
 *     return parseInt(value, 10);
 *   }
 *   return value;
 * };
 * ```
 */
export type Transform<T = any> = (value: T, metadata: ArgumentMetadata) => any;

/**
 * 参数元数据接口
 *
 * 描述管道 `transform()` 方法中参数的元数据信息。
 * 管道可以利用这些信息来决定如何处理传入的值。
 *
 * @remarks
 * 参数元数据提供了关于参数的上下文信息：
 * - 参数的来源（body/query/param/custom）
 * - 参数的基础类型（通过 TypeScript 装饰器元数据推断）
 * - 装饰器中传递的字符串参数（如属性名）
 *
 * @example
 * ```typescript
 * import {
 *   PipeTransform,
 *   Injectable,
 *   ArgumentMetadata,
 *   BadRequestException,
 * } from '@nestjs/common';
 *
 * @Injectable()
 * export class ParseIntPipe implements PipeTransform<string, number> {
 *   transform(value: string, metadata: ArgumentMetadata): number {
 *     console.log('参数类型:', metadata.type);      // 'body' | 'query' | 'param' | 'custom'
 *     console.log('参数元类型:', metadata.metatype); // Number, String, CreateUserDto 等
 *     console.log('参数名称:', metadata.data);       // 'id', 'userId' 等
 *
 *     const val = parseInt(value, 10);
 *     if (isNaN(val)) {
 *       throw new BadRequestException(`${metadata.data || '参数'} 必须是数字`);
 *     }
 *     return val;
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 对应的控制器方法
 * @Get(':id')
 * findOne(@Param('id', ParseIntPipe) id: number) {
 *   // metadata 将是:
 *   // {
 *   //   type: 'param',
 *   //   metatype: Number,
 *   //   data: 'id'
 *   // }
 * }
 * ```
 *
 * @see {@link https://docs.nestjs.com/pipes | 管道文档}
 * @publicApi
 */
export interface ArgumentMetadata {
  /**
   * 参数类型
   *
   * 指示参数是来自请求体（body）、查询参数（query）、路由参数（param）
   * 还是自定义参数（custom）。
   */
  readonly type: Paramtype;

  /**
   * 参数的基础类型（元类型）
   *
   * 基于路由处理程序中的类型定义获取的参数底层类型。
   * 例如：String、Number、Boolean 或自定义类（如 CreateUserDto）。
   *
   * @remarks
   * 此属性可能为 undefined，当：
   * - 使用纯 JavaScript（没有 TypeScript 类型）
   * - 跳过类型声明
   * - 使用接口类型（接口在运行时不存在）
   *
   * @example
   * ```typescript
   * // metatype 将是 CreateUserDto 类
   * @Post()
   * create(@Body() dto: CreateUserDto) {}
   *
   * // metatype 将是 String
   * @Get(':id')
   * findOne(@Param('id') id: string) {}
   *
   * // metatype 将是 undefined（接口在运行时不存在）
   * @Post()
   * create(@Body() dto: UserInterface) {}
   * ```
   */
  readonly metatype?: Type<any> | undefined;

  /**
   * 传递给装饰器的字符串参数
   *
   * 通常是要提取的属性名称。
   *
   * @example
   * ```typescript
   * // data 将是 'userId'
   * @Get()
   * findOne(@Query('userId') userId: string) {}
   *
   * // data 将是 'id'
   * @Get(':id')
   * findOne(@Param('id') id: string) {}
   *
   * // data 将是 undefined（没有传递字符串参数）
   * @Post()
   * create(@Body() dto: CreateUserDto) {}
   * ```
   */
  readonly data?: string | undefined;
}

/**
 * 管道转换接口
 *
 * 定义管道的实现规范。管道是 NestJS 中用于数据转换和验证的组件。
 * 管道在路由处理程序接收参数之前执行，可以对参数进行转换或验证。
 *
 * @typeParam T - 输入值类型
 * @typeParam R - 输出值类型
 *
 * @remarks
 * 管道的典型用途：
 * - **转换**：将输入数据转换为所需的格式（如将字符串转换为整数）
 * - **验证**：评估输入数据，如果有效则原样传递，否则抛出异常
 *
 * 管道执行时机：
 * - 在守卫之后
 * - 在拦截器之前（在调用处理程序之前）
 *
 * NestJS 内置管道：
 * - `ValidationPipe`: 使用 class-validator 验证数据
 * - `ParseIntPipe`: 将字符串转换为整数
 * - `ParseFloatPipe`: 将字符串转换为浮点数
 * - `ParseBoolPipe`: 将字符串转换为布尔值
 * - `ParseArrayPipe`: 将字符串转换为数组
 * - `ParseUUIDPipe`: 验证并解析 UUID 字符串
 * - `ParseEnumPipe`: 验证枚举值
 * - `DefaultValuePipe`: 为 null/undefined 设置默认值
 *
 * @example
 * ```typescript
 * import {
 *   PipeTransform,
 *   Injectable,
 *   BadRequestException,
 * } from '@nestjs/common';
 *
 * // 自定义验证管道
 * @Injectable()
 * export class ParseIntPipe implements PipeTransform<string, number> {
 *   transform(value: string, metadata: ArgumentMetadata): number {
 *     const val = parseInt(value, 10);
 *     if (isNaN(val)) {
 *       throw new BadRequestException('验证失败：期望数字');
 *     }
 *     return val;
 *   }
 * }
 *
 * // 使用管道
 * @Get(':id')
 * findOne(@Param('id', ParseIntPipe) id: number) {
 *   return this.usersService.findOne(id);
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 带选项的管道
 * @Injectable()
 * export class ValidationPipe implements PipeTransform {
 *   constructor(private options: ValidationPipeOptions = {}) {}
 *
 *   async transform(value: any, metadata: ArgumentMetadata) {
 *     // 如果没有元类型或是基本类型，跳过验证
 *     const { metatype } = metadata;
 *     if (!metatype || this.toSkip(metatype)) {
 *       return value;
 *     }
 *
 *     // 转换为类实例并验证
 *     const object = plainToClass(metatype, value);
 *     const errors = await validate(object, this.options);
 *
 *     if (errors.length > 0) {
 *       throw new BadRequestException('验证失败');
 *     }
 *
 *     return this.options.transform ? object : value;
 *   }
 *
 *   private toSkip(metatype: Function): boolean {
 *     const types: Function[] = [String, Boolean, Number, Array, Object];
 *     return types.includes(metatype);
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 管道的多种使用方式
 *
 * // 1. 参数级别
 * @Get(':id')
 * findOne(@Param('id', ParseIntPipe) id: number) {}
 *
 * // 2. 带参数的管道实例
 * @Get(':id')
 * findOne(
 *   @Param('id', new ParseIntPipe({ errorHttpStatusCode: 400 })) id: number
 * ) {}
 *
 * // 3. 方法级别
 * @UsePipes(ValidationPipe)
 * @Post()
 * create(@Body() dto: CreateUserDto) {}
 *
 * // 4. 控制器级别
 * @UsePipes(ValidationPipe)
 * @Controller('users')
 * export class UsersController {}
 *
 * // 5. 全局级别
 * app.useGlobalPipes(new ValidationPipe());
 * ```
 *
 * @see {@link https://docs.nestjs.com/pipes | 管道文档}
 * @see ArgumentMetadata - 参数元数据接口
 * @publicApi
 */
export interface PipeTransform<T = any, R = any> {
  /**
   * 实现自定义管道的方法
   *
   * 此方法在参数传递给路由处理程序之前被调用。
   * 可以对值进行转换或验证，如果验证失败应抛出异常。
   *
   * @param value - 路由处理程序方法接收之前的参数值
   * @param metadata - 包含参数元数据的对象
   * @returns 转换后的值，将被传递给路由处理程序。
   *          可以返回同步值或 Promise。
   *
   * @example
   * ```typescript
   * transform(value: string, metadata: ArgumentMetadata): number {
   *   const val = parseInt(value, 10);
   *   if (isNaN(val)) {
   *     throw new BadRequestException(`${metadata.data} 必须是有效的数字`);
   *   }
   *   return val;
   * }
   * ```
   *
   * @example
   * ```typescript
   * // 异步验证
   * async transform(value: any, metadata: ArgumentMetadata): Promise<any> {
   *   const object = plainToClass(metadata.metatype, value);
   *   const errors = await validate(object);
   *
   *   if (errors.length > 0) {
   *     throw new BadRequestException(this.formatErrors(errors));
   *   }
   *
   *   return object;
   * }
   * ```
   */
  transform(value: T, metadata: ArgumentMetadata): R;
}
