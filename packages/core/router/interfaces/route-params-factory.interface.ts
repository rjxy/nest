/**
 * 路由参数工厂接口定义
 *
 * 本文件定义了路由参数工厂的接口，用于从请求对象中提取各种类型的参数值。
 * 这是 NestJS 参数装饰器（@Body、@Query、@Param 等）的底层实现基础。
 *
 * @module router/interfaces/route-params-factory
 */

import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';

/**
 * 路由参数工厂接口
 *
 * 定义了从请求上下文中提取参数值的标准方法。RouteParamsFactory 类实现此接口，
 * 根据参数类型从 request、response 或 next 对象中提取对应的值。
 *
 * @interface IRouteParamsFactory
 *
 * @example
 * ```typescript
 * // 控制器中使用参数装饰器
 * @Controller('users')
 * class UsersController {
 *   @Get(':id')
 *   findOne(
 *     @Param('id') id: string,           // RouteParamtypes.PARAM
 *     @Query('include') include: string, // RouteParamtypes.QUERY
 *     @Headers('authorization') auth: string, // RouteParamtypes.HEADERS
 *   ) {
 *     return { id, include, auth };
 *   }
 *
 *   @Post()
 *   create(
 *     @Body() dto: CreateUserDto,        // RouteParamtypes.BODY
 *     @Req() request: Request,           // RouteParamtypes.REQUEST
 *     @Ip() ip: string,                  // RouteParamtypes.IP
 *   ) {
 *     return this.usersService.create(dto);
 *   }
 * }
 *
 * // 工厂内部实现逻辑
 * class RouteParamsFactory implements IRouteParamsFactory {
 *   exchangeKeyForValue(key, data, { req, res, next }) {
 *     switch (key) {
 *       case RouteParamtypes.BODY:
 *         return data ? req.body[data] : req.body;
 *       case RouteParamtypes.QUERY:
 *         return data ? req.query[data] : req.query;
 *       case RouteParamtypes.PARAM:
 *         return data ? req.params[data] : req.params;
 *       // ...
 *     }
 *   }
 * }
 * ```
 */
export interface IRouteParamsFactory {
  /**
   * 根据参数类型从请求上下文中提取值
   *
   * @typeParam TRequest - 请求对象类型
   * @typeParam TResponse - 响应对象类型
   * @typeParam TResult - 返回值类型
   *
   * @param key - 参数类型（RouteParamtypes 枚举值或自定义字符串）
   * @param data - 参数的附加数据（如属性名）
   * @param context - 请求上下文对象，包含 req、res、next
   * @returns 提取的参数值，未找到时返回 null
   *
   * @example
   * ```typescript
   * // @Param('id') 装饰器的提取逻辑
   * factory.exchangeKeyForValue(
   *   RouteParamtypes.PARAM,
   *   'id',
   *   { req, res, next }
   * );
   * // 返回: req.params.id
   *
   * // @Body() 装饰器（无参数名）的提取逻辑
   * factory.exchangeKeyForValue(
   *   RouteParamtypes.BODY,
   *   undefined,
   *   { req, res, next }
   * );
   * // 返回: req.body（整个请求体）
   * ```
   */
  exchangeKeyForValue<
    TRequest extends Record<string, any> = any,
    TResponse = any,
    TResult = any,
  >(
    key: RouteParamtypes | string,
    data: any,
    { req, res, next }: { req: TRequest; res: TResponse; next: Function },
  ): TResult | null;
}
