/**
 * 参数类型
 *
 * 定义 NestJS 中支持的参数来源类型。
 * 用于在管道（Pipe）中识别参数的来源，以便进行适当的验证和转换。
 *
 * @remarks
 * 参数类型对应不同的参数装饰器：
 * - `body`: 对应 @Body() 装饰器，从请求体中提取数据
 * - `query`: 对应 @Query() 装饰器，从 URL 查询参数中提取数据
 * - `param`: 对应 @Param() 装饰器，从路由参数中提取数据
 * - `custom`: 对应自定义参数装饰器（使用 createParamDecorator 创建）
 *
 * @example
 * ```typescript
 * import { PipeTransform, Injectable, ArgumentMetadata } from '@nestjs/common';
 *
 * @Injectable()
 * export class CustomPipe implements PipeTransform {
 *   transform(value: any, metadata: ArgumentMetadata) {
 *     // 根据参数类型进行不同的处理
 *     switch (metadata.type) {
 *       case 'body':
 *         // 验证请求体
 *         return this.validateBody(value);
 *       case 'query':
 *         // 转换查询参数
 *         return this.parseQuery(value);
 *       case 'param':
 *         // 验证路由参数
 *         return this.validateParam(value);
 *       case 'custom':
 *         // 处理自定义参数
 *         return value;
 *       default:
 *         return value;
 *     }
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 在控制器中的参数对应
 * @Controller('users')
 * export class UsersController {
 *   @Post()
 *   create(
 *     @Body() dto: CreateUserDto,       // type: 'body'
 *     @Query('page') page: number,      // type: 'query'
 *   ) {}
 *
 *   @Get(':id')
 *   findOne(
 *     @Param('id') id: string,          // type: 'param'
 *     @CurrentUser() user: User,        // type: 'custom'
 *   ) {}
 * }
 * ```
 *
 * @see ArgumentMetadata - 参数元数据接口
 * @see PipeTransform - 管道转换接口
 * @publicApi
 */
export type Paramtype = 'body' | 'query' | 'param' | 'custom';
