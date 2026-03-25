/**
 * @fileoverview 参数令牌工厂
 * @module @nestjs/core/pipes/params-token-factory
 *
 * 该文件提供了 ParamsTokenFactory 类，用于将路由参数类型枚举转换为字符串标识。
 * 这在管道处理过程中非常重要，因为管道需要知道当前处理的参数类型。
 *
 * @example 参数类型转换示例
 * ```typescript
 * import { ParamsTokenFactory } from '@nestjs/core/pipes';
 * import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';
 *
 * const factory = new ParamsTokenFactory();
 *
 * // 将枚举转换为字符串
 * console.log(factory.exchangeEnumForString(RouteParamtypes.BODY));  // 输出: 'body'
 * console.log(factory.exchangeEnumForString(RouteParamtypes.PARAM)); // 输出: 'param'
 * console.log(factory.exchangeEnumForString(RouteParamtypes.QUERY)); // 输出: 'query'
 * ```
 *
 * @example 在管道中使用参数类型
 * ```typescript
 * import { PipeTransform, Injectable, ArgumentMetadata } from '@nestjs/common';
 *
 * @Injectable()
 * export class LoggingPipe implements PipeTransform {
 *   transform(value: any, metadata: ArgumentMetadata) {
 *     // metadata.type 的值就是由 ParamsTokenFactory 转换而来
 *     console.log(`参数类型: ${metadata.type}`); // 'body' | 'param' | 'query' | 'custom'
 *     console.log(`参数名称: ${metadata.data}`);
 *     console.log(`参数值: ${value}`);
 *     return value;
 *   }
 * }
 * ```
 */

import { Paramtype } from '@nestjs/common';
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';

/**
 * 参数令牌工厂类
 *
 * 负责将路由参数类型枚举值（RouteParamtypes）转换为对应的字符串标识（Paramtype）。
 * 这种转换使得管道能够以统一的字符串格式识别参数来源。
 *
 * 参数类型映射关系：
 * - RouteParamtypes.BODY  -> 'body'  : 请求体参数
 * - RouteParamtypes.PARAM -> 'param' : 路由路径参数（如 /users/:id）
 * - RouteParamtypes.QUERY -> 'query' : 查询字符串参数（如 ?page=1）
 * - 其他类型             -> 'custom' : 自定义参数装饰器
 *
 * @example 在控制器中各种参数类型的使用
 * ```typescript
 * import { Controller, Get, Post, Body, Param, Query } from '@nestjs/common';
 *
 * @Controller('users')
 * export class UsersController {
 *   // @Param 装饰的参数，type = 'param'
 *   @Get(':id')
 *   getUser(@Param('id') id: string) {
 *     return { id };
 *   }
 *
 *   // @Query 装饰的参数，type = 'query'
 *   @Get()
 *   findAll(@Query('page') page: number) {
 *     return { page };
 *   }
 *
 *   // @Body 装饰的参数，type = 'body'
 *   @Post()
 *   create(@Body() createUserDto: CreateUserDto) {
 *     return createUserDto;
 *   }
 * }
 * ```
 */
export class ParamsTokenFactory {
  /**
   * 将路由参数类型枚举转换为字符串标识
   *
   * @param type - 路由参数类型枚举值
   * @returns 对应的参数类型字符串：'body' | 'param' | 'query' | 'custom'
   *
   * @example
   * ```typescript
   * const factory = new ParamsTokenFactory();
   *
   * // 各种参数类型的转换
   * factory.exchangeEnumForString(RouteParamtypes.BODY);    // 'body'
   * factory.exchangeEnumForString(RouteParamtypes.PARAM);   // 'param'
   * factory.exchangeEnumForString(RouteParamtypes.QUERY);   // 'query'
   * factory.exchangeEnumForString(RouteParamtypes.HEADERS); // 'custom'（不在映射表中）
   * factory.exchangeEnumForString(RouteParamtypes.REQUEST); // 'custom'（不在映射表中）
   * ```
   */
  public exchangeEnumForString(type: RouteParamtypes): Paramtype {
    switch (type) {
      case RouteParamtypes.BODY:
        return 'body';
      case RouteParamtypes.PARAM:
        return 'param';
      case RouteParamtypes.QUERY:
        return 'query';
      default:
        return 'custom';
    }
  }
}
