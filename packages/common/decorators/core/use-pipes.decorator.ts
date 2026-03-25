/**
 * @fileoverview UsePipes 管道装饰器
 *
 * @UsePipes() 用于将管道（Pipe）绑定到控制器或方法上。
 * 管道是 NestJS 请求处理管道中的重要组件，主要用于数据转换和验证。
 *
 * 核心概念:
 * - 管道（Pipe）: 实现 PipeTransform 接口的类
 * - 职责: 数据转换（transformation）和数据验证（validation）
 * - 执行时机: 在路由处理器执行之前，对输入数据进行处理
 *
 * 管道的两个典型用途:
 * 1. 转换: 将输入数据转换为所需的格式（如字符串转数字）
 * 2. 验证: 评估输入数据的有效性，无效则抛出异常
 *
 * 内置管道:
 * - ValidationPipe: 配合 class-validator 进行 DTO 验证
 * - ParseIntPipe: 将字符串转换为整数
 * - ParseBoolPipe: 将字符串转换为布尔值
 * - ParseArrayPipe: 将字符串转换为数组
 * - ParseUUIDPipe: 验证并解析 UUID
 * - DefaultValuePipe: 提供默认值
 *
 * 元数据存储:
 * - PIPES_METADATA: 存储应用于控制器或方法的管道列表
 */

import { PIPES_METADATA } from '../../constants';
import { PipeTransform } from '../../interfaces/index';
import { extendArrayMetadata } from '../../utils/extend-metadata.util';
import { isFunction } from '../../utils/shared.utils';
import { validateEach } from '../../utils/validate-each.util';

/**
 * @UsePipes() 装饰器
 *
 * 将管道绑定到控制器或方法的作用域。
 *
 * 作用域规则:
 * - 控制器级别: 管道应用于该控制器的所有方法
 * - 方法级别: 管道仅应用于该特定方法
 * - 参数级别: 使用参数装饰器时可以针对单个参数应用管道
 * - 全局级别: 使用 app.useGlobalPipes() 应用于所有路由
 *
 * @param pipes 管道实例或管道类（可以是单个或多个）
 * @returns ClassDecorator & MethodDecorator 类和方法装饰器
 *
 * @example
 * ```typescript
 * // 场景1: 全局 DTO 验证
 *
 * // main.ts
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule);
 *
 *   // 全局启用验证管道
 *   app.useGlobalPipes(new ValidationPipe({
 *     whitelist: true,           // 自动剥离非 DTO 属性
 *     forbidNonWhitelisted: true, // 非白名单属性抛出错误
 *     transform: true,            // 自动转换类型
 *   }));
 *
 *   await app.listen(3000);
 * }
 *
 * // create-user.dto.ts
 * import { IsEmail, IsString, MinLength } from 'class-validator';
 *
 * export class CreateUserDto {
 *   @IsString()
 *   @MinLength(2)
 *   name: string;
 *
 *   @IsEmail()
 *   email: string;
 *
 *   @IsString()
 *   @MinLength(8)
 *   password: string;
 * }
 *
 * // users.controller.ts
 * @Controller('users')
 * export class UsersController {
 *   @Post()
 *   create(@Body() createUserDto: CreateUserDto) {
 *     // createUserDto 已经过验证，可以安全使用
 *     return this.usersService.create(createUserDto);
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景2: 控制器级别管道
 *
 * @Controller('items')
 * @UsePipes(new ValidationPipe({ transform: true }))
 * export class ItemsController {
 *   @Get()
 *   findAll(@Query() query: FindItemsDto) {}  // 自动验证
 *
 *   @Post()
 *   create(@Body() dto: CreateItemDto) {}     // 自动验证
 *
 *   @Put(':id')
 *   update(@Body() dto: UpdateItemDto) {}     // 自动验证
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景3: 方法级别管道
 *
 * @Controller('products')
 * export class ProductsController {
 *   @Get()
 *   findAll() {}  // 无管道
 *
 *   @Post()
 *   @UsePipes(ValidationPipe)  // 只有这个方法使用验证管道
 *   create(@Body() dto: CreateProductDto) {}
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景4: 参数级别管道（内置管道）
 *
 * @Controller('users')
 * export class UsersController {
 *   @Get(':id')
 *   findOne(@Param('id', ParseIntPipe) id: number) {
 *     // id 已被转换为数字
 *     // 如果 id 不是有效数字，会抛出 BadRequestException
 *     return this.usersService.findOne(id);
 *   }
 *
 *   @Get()
 *   findAll(
 *     @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
 *     @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
 *   ) {
 *     // page 默认为 1，limit 默认为 10
 *     return this.usersService.findAll({ page, limit });
 *   }
 *
 *   @Get(':uuid')
 *   findByUuid(@Param('uuid', ParseUUIDPipe) uuid: string) {
 *     // uuid 格式已验证
 *     return this.usersService.findByUuid(uuid);
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景5: 自定义管道
 *
 * @Injectable()
 * export class ParseDatePipe implements PipeTransform<string, Date> {
 *   transform(value: string): Date {
 *     const date = new Date(value);
 *
 *     if (isNaN(date.getTime())) {
 *       throw new BadRequestException('无效的日期格式');
 *     }
 *
 *     return date;
 *   }
 * }
 *
 * // 使用
 * @Controller('events')
 * export class EventsController {
 *   @Get()
 *   findByDate(@Query('date', ParseDatePipe) date: Date) {
 *     return this.eventsService.findByDate(date);
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景6: 自定义验证管道（复杂逻辑）
 *
 * @Injectable()
 * export class JoiValidationPipe implements PipeTransform {
 *   constructor(private schema: Joi.ObjectSchema) {}
 *
 *   transform(value: any) {
 *     const { error, value: validatedValue } = this.schema.validate(value);
 *
 *     if (error) {
 *       throw new BadRequestException(
 *         `验证失败: ${error.details.map(d => d.message).join(', ')}`,
 *       );
 *     }
 *
 *     return validatedValue;
 *   }
 * }
 *
 * // 定义 Joi schema
 * const createUserSchema = Joi.object({
 *   name: Joi.string().min(2).required(),
 *   email: Joi.string().email().required(),
 *   age: Joi.number().min(0).max(150),
 * });
 *
 * // 使用
 * @Controller('users')
 * export class UsersController {
 *   @Post()
 *   @UsePipes(new JoiValidationPipe(createUserSchema))
 *   create(@Body() createUserDto: CreateUserDto) {
 *     return this.usersService.create(createUserDto);
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景7: 文件验证管道
 *
 * @Injectable()
 * export class FileValidationPipe implements PipeTransform {
 *   constructor(
 *     private readonly allowedTypes: string[],
 *     private readonly maxSize: number,
 *   ) {}
 *
 *   transform(file: Express.Multer.File) {
 *     if (!file) {
 *       throw new BadRequestException('文件不能为空');
 *     }
 *
 *     if (!this.allowedTypes.includes(file.mimetype)) {
 *       throw new BadRequestException(
 *         `不支持的文件类型: ${file.mimetype}`,
 *       );
 *     }
 *
 *     if (file.size > this.maxSize) {
 *       throw new BadRequestException(
 *         `文件大小超过限制: ${this.maxSize} bytes`,
 *       );
 *     }
 *
 *     return file;
 *   }
 * }
 *
 * // 使用
 * @Controller('upload')
 * export class UploadController {
 *   @Post('image')
 *   uploadImage(
 *     @UploadedFile(
 *       new FileValidationPipe(
 *         ['image/jpeg', 'image/png'],
 *         5 * 1024 * 1024,  // 5MB
 *       ),
 *     )
 *     file: Express.Multer.File,
 *   ) {
 *     return { filename: file.filename };
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景8: 管道链（多个管道组合）
 *
 * @Controller('products')
 * export class ProductsController {
 *   @Get(':id')
 *   findOne(
 *     @Param(
 *       'id',
 *       new DefaultValuePipe('0'),  // 1. 提供默认值
 *       ParseIntPipe,                // 2. 转换为数字
 *       new PositiveIntPipe(),       // 3. 验证为正整数
 *     )
 *     id: number,
 *   ) {
 *     return this.productsService.findOne(id);
 *   }
 * }
 * ```
 */
export function UsePipes(
  ...pipes: (PipeTransform | Function)[]
): ClassDecorator & MethodDecorator {
  return (
    target: any,
    key?: string | symbol,
    descriptor?: TypedPropertyDescriptor<any>,
  ) => {
    // 验证函数: 检查传入的管道是否有效
    // 有效的管道必须是函数（类）或具有 transform 方法的对象（实例）
    const isPipeValid = <T extends Function | Record<string, any>>(pipe: T) =>
      pipe && (isFunction(pipe) || isFunction(pipe.transform));

    // 判断是方法装饰器还是类装饰器
    if (descriptor) {
      // === 方法装饰器模式 ===

      // 将管道添加到方法的元数据中（追加模式）
      extendArrayMetadata(PIPES_METADATA, pipes, descriptor.value);
      return descriptor;
    }

    // === 类装饰器模式 ===

    // 验证所有传入的管道
    validateEach(target, pipes, isPipeValid, '@UsePipes', 'pipe');

    // 将管道添加到类的元数据中（追加模式）
    extendArrayMetadata(PIPES_METADATA, pipes, target);
    return target;
  };
}
