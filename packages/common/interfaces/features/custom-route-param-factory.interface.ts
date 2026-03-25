import { ExecutionContext } from './execution-context.interface';

/**
 * 自定义路由参数工厂类型
 *
 * 定义创建自定义路由参数装饰器时使用的工厂函数类型。
 * 该工厂函数接收装饰器传入的数据和执行上下文，返回要注入到路由处理程序的值。
 *
 * @typeParam TData - 装饰器传入的数据类型，默认为 `any`
 * @typeParam TOutput - 工厂函数返回的值类型，默认为 `any`
 *
 * @remarks
 * NestJS 提供了许多内置的参数装饰器（如 @Body(), @Query(), @Param() 等），
 * 但有时你需要创建自定义的参数装饰器来提取特定的数据。
 * 使用 `createParamDecorator` 函数时，需要传入符合此类型的工厂函数。
 *
 * @example
 * ```typescript
 * import { createParamDecorator, ExecutionContext } from '@nestjs/common';
 *
 * // 创建一个获取当前用户的自定义装饰器
 * export const CurrentUser = createParamDecorator(
 *   (data: string | undefined, ctx: ExecutionContext) => {
 *     const request = ctx.switchToHttp().getRequest();
 *     const user = request.user;
 *
 *     // 如果指定了属性名，返回用户对象的特定属性
 *     return data ? user?.[data] : user;
 *   },
 * );
 *
 * // 在控制器中使用
 * @Controller('users')
 * export class UsersController {
 *   @Get('profile')
 *   getProfile(@CurrentUser() user: User) {
 *     return user;
 *   }
 *
 *   @Get('email')
 *   getEmail(@CurrentUser('email') email: string) {
 *     return { email };
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 创建一个解析请求头的装饰器
 * export const Headers = createParamDecorator(
 *   (data: string | undefined, ctx: ExecutionContext) => {
 *     const request = ctx.switchToHttp().getRequest();
 *     return data ? request.headers[data.toLowerCase()] : request.headers;
 *   },
 * );
 *
 * // 使用示例
 * @Get()
 * findAll(@Headers('authorization') auth: string) {
 *   console.log('Authorization:', auth);
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 创建一个获取客户端 IP 的装饰器
 * export const ClientIp = createParamDecorator(
 *   (data: unknown, ctx: ExecutionContext): string => {
 *     const request = ctx.switchToHttp().getRequest();
 *     return (
 *       request.ip ||
 *       request.headers['x-forwarded-for'] ||
 *       request.connection.remoteAddress
 *     );
 *   },
 * );
 *
 * // 使用示例
 * @Post('login')
 * login(@ClientIp() ip: string, @Body() dto: LoginDto) {
 *   console.log(`登录请求来自 IP: ${ip}`);
 *   return this.authService.login(dto, ip);
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 创建支持管道的自定义装饰器
 * import { ValidationPipe } from '@nestjs/common';
 *
 * // 装饰器可以与管道配合使用
 * @Get(':id')
 * findOne(
 *   @CurrentUser(new ValidationPipe({ validateCustomDecorators: true })) user: User
 * ) {
 *   return user;
 * }
 * ```
 *
 * @see {@link https://docs.nestjs.com/custom-decorators | 自定义装饰器文档}
 * @see ExecutionContext - 执行上下文接口
 * @publicApi
 */
export type CustomParamFactory<TData = any, TOutput = any> = (
  data: TData,
  context: ExecutionContext,
) => TOutput;
