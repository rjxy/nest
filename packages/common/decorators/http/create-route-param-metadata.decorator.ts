/**
 * @fileoverview 自定义路由参数装饰器工厂
 *
 * createParamDecorator() 是一个强大的工具函数，允许你创建自定义的参数装饰器。
 * 这使得你可以封装常用的参数提取逻辑，创建语义化的装饰器。
 *
 * 核心概念:
 * - 自定义参数装饰器: 扩展内置装饰器的能力
 * - 工厂函数: 定义如何从请求中提取数据
 * - 管道支持: 自定义装饰器也支持管道
 *
 * 使用场景:
 * - 提取自定义请求数据（如从请求中提取用户信息）
 * - 封装常用的参数处理逻辑
 * - 创建领域特定的装饰器
 */

import { uid } from 'uid';
import { ROUTE_ARGS_METADATA } from '../../constants';
import { PipeTransform } from '../../index';
import { Type } from '../../interfaces';
import { CustomParamFactory } from '../../interfaces/features/custom-route-param-factory.interface';
import { assignCustomParameterMetadata } from '../../utils/assign-custom-metadata.util';
import { isFunction, isNil } from '../../utils/shared.utils';

/**
 * 参数装饰器增强器类型
 * 可以在自定义装饰器上附加额外的装饰器逻辑
 */
export type ParamDecoratorEnhancer = ParameterDecorator;

/**
 * createParamDecorator() 函数
 *
 * 创建自定义的路由参数装饰器。
 * 返回一个装饰器工厂，可以像内置装饰器一样使用。
 *
 * @param factory 工厂函数，定义如何从执行上下文中提取数据
 * @param enhancers 可选的增强器装饰器数组
 * @returns 参数装饰器工厂函数
 *
 * @example
 * ```typescript
 * // 场景1: 创建 @User() 装饰器提取当前用户
 *
 * import { createParamDecorator, ExecutionContext } from '@nestjs/common';
 *
 * export const User = createParamDecorator(
 *   (data: string, ctx: ExecutionContext) => {
 *     const request = ctx.switchToHttp().getRequest();
 *     const user = request.user;
 *
 *     // 如果指定了属性名，返回用户的特定属性
 *     return data ? user?.[data] : user;
 *   },
 * );
 *
 * // 使用
 * @Controller('users')
 * export class UsersController {
 *   @Get('me')
 *   @UseGuards(AuthGuard)
 *   getMe(@User() user: UserEntity) {
 *     return user;
 *   }
 *
 *   @Get('my-email')
 *   @UseGuards(AuthGuard)
 *   getMyEmail(@User('email') email: string) {
 *     return { email };
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景2: 创建 @Cookies() 装饰器
 *
 * export const Cookies = createParamDecorator(
 *   (data: string, ctx: ExecutionContext) => {
 *     const request = ctx.switchToHttp().getRequest();
 *     return data ? request.cookies?.[data] : request.cookies;
 *   },
 * );
 *
 * // 使用
 * @Controller('auth')
 * export class AuthController {
 *   @Get('session')
 *   getSession(@Cookies('session_id') sessionId: string) {
 *     return this.authService.validateSession(sessionId);
 *   }
 *
 *   @Get('all-cookies')
 *   getAllCookies(@Cookies() cookies: Record<string, string>) {
 *     return cookies;
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景3: 创建 @UserAgent() 装饰器
 *
 * export const UserAgent = createParamDecorator(
 *   (data: unknown, ctx: ExecutionContext) => {
 *     const request = ctx.switchToHttp().getRequest();
 *     return request.headers['user-agent'];
 *   },
 * );
 *
 * // 使用
 * @Controller('analytics')
 * export class AnalyticsController {
 *   @Post('track')
 *   track(@UserAgent() userAgent: string, @Body() event: TrackEventDto) {
 *     return this.analyticsService.track({
 *       ...event,
 *       userAgent,
 *     });
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景4: 结合管道使用
 *
 * export const GetUser = createParamDecorator(
 *   (data: unknown, ctx: ExecutionContext) => {
 *     const request = ctx.switchToHttp().getRequest();
 *     return request.user;
 *   },
 * );
 *
 * // 创建验证管道
 * @Injectable()
 * export class UserExistsPipe implements PipeTransform {
 *   async transform(user: UserEntity) {
 *     if (!user) {
 *       throw new UnauthorizedException('用户未登录');
 *     }
 *     return user;
 *   }
 * }
 *
 * // 使用装饰器 + 管道
 * @Controller('orders')
 * export class OrdersController {
 *   @Post()
 *   @UseGuards(AuthGuard)
 *   createOrder(@GetUser(UserExistsPipe) user: UserEntity) {
 *     return this.ordersService.create(user);
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景5: 创建 @Tenant() 装饰器（多租户场景）
 *
 * export const Tenant = createParamDecorator(
 *   (data: unknown, ctx: ExecutionContext) => {
 *     const request = ctx.switchToHttp().getRequest();
 *     // 从子域名或请求头中提取租户信息
 *     const host = request.headers.host;
 *     const tenantId = host.split('.')[0];
 *     return tenantId;
 *   },
 * );
 *
 * // 使用
 * @Controller('data')
 * export class DataController {
 *   @Get()
 *   getData(@Tenant() tenantId: string) {
 *     return this.dataService.getByTenant(tenantId);
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景6: 创建复杂的装饰器（解析请求语言）
 *
 * interface LanguageData {
 *   lang: string;
 *   region?: string;
 * }
 *
 * export const Language = createParamDecorator(
 *   (data: keyof LanguageData | undefined, ctx: ExecutionContext): LanguageData | string => {
 *     const request = ctx.switchToHttp().getRequest();
 *     const acceptLanguage = request.headers['accept-language'] || 'en';
 *     const [langTag] = acceptLanguage.split(',');
 *     const [lang, region] = langTag.split('-');
 *
 *     const result: LanguageData = { lang, region };
 *
 *     return data ? result[data] : result;
 *   },
 * );
 *
 * // 使用
 * @Controller('i18n')
 * export class I18nController {
 *   @Get('greeting')
 *   getGreeting(@Language('lang') lang: string) {
 *     return this.i18nService.getGreeting(lang);
 *   }
 *
 *   @Get('info')
 *   getInfo(@Language() languageData: LanguageData) {
 *     return { detected: languageData };
 *   }
 * }
 * ```
 *
 * @publicApi
 */
export function createParamDecorator<FactoryData = any, FactoryOutput = any>(
  factory: CustomParamFactory<FactoryData, FactoryOutput>,
  enhancers: ParamDecoratorEnhancer[] = [],
): (
  ...dataOrPipes: (Type<PipeTransform> | PipeTransform | FactoryData)[]
) => ParameterDecorator {
  // 为每个自定义装饰器生成唯一的参数类型标识
  const paramtype = uid(21);

  return (
      data?,
      ...pipes: (Type<PipeTransform> | PipeTransform | FactoryData)[]
    ): ParameterDecorator =>
    (target, key, index) => {
      // 获取已存在的路由参数元数据
      const args =
        Reflect.getMetadata(ROUTE_ARGS_METADATA, target.constructor, key!) ||
        {};

      // 判断是否是管道
      const isPipe = (pipe: any) =>
        pipe &&
        ((isFunction(pipe) &&
          pipe.prototype &&
          isFunction(pipe.prototype.transform)) ||
          isFunction(pipe.transform));

      // 判断第一个参数是数据还是管道
      const hasParamData = isNil(data) || !isPipe(data);
      const paramData = hasParamData ? (data as any) : undefined;
      const paramPipes = hasParamData ? pipes : [data, ...pipes];

      // 存储自定义参数的元数据
      Reflect.defineMetadata(
        ROUTE_ARGS_METADATA,
        assignCustomParameterMetadata(
          args,
          paramtype,
          index,
          factory,
          paramData,
          ...(paramPipes as PipeTransform[]),
        ),
        target.constructor,
        key!,
      );

      // 应用所有增强器
      enhancers.forEach(fn => fn(target, key, index));
    };
}
