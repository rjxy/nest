/**
 * 自定义路由参数元数据分配工具
 *
 * 该模块提供了为自定义路由参数装饰器分配元数据的功能。
 * 在 NestJS 中，自定义参数装饰器允许开发者创建自己的参数提取逻辑，
 * 此工具函数负责将这些自定义参数的元数据存储到正确的位置。
 *
 * @module assign-custom-metadata.util
 *
 * @example 使用场景 - 创建自定义参数装饰器
 * ```typescript
 * import { createParamDecorator, ExecutionContext } from '@nestjs/common';
 *
 * // 创建一个提取当前用户的自定义装饰器
 * export const CurrentUser = createParamDecorator(
 *   (data: string, ctx: ExecutionContext) => {
 *     const request = ctx.switchToHttp().getRequest();
 *     const user = request.user;
 *     // 如果指定了 data，则返回用户对象的特定属性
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
 */
import { CUSTOM_ROUTE_ARGS_METADATA } from '../constants';
import {
  ParamData,
  RouteParamMetadata,
} from '../decorators/http/route-params.decorator';
import { PipeTransform, Type } from '../interfaces';
import { CustomParamFactory } from '../interfaces/features/custom-route-param-factory.interface';

/**
 * 为自定义路由参数分配元数据
 *
 * 该函数用于将自定义参数装饰器的元数据添加到现有的参数元数据对象中。
 * 它使用特殊的键格式来标识自定义参数，以便框架能够在运行时正确解析。
 *
 * @description
 * 元数据键的格式为: `${paramtype}${CUSTOM_ROUTE_ARGS_METADATA}:${index}`
 * 例如: `custom:__customRouteArgs__:0` 表示第一个自定义参数
 *
 * @template T - 管道转换类型
 *
 * @param args - 现有的路由参数元数据对象，键为参数索引，值为参数元数据
 * @param paramtype - 参数类型标识符，可以是数字或字符串
 * @param index - 参数在方法签名中的位置索引（从 0 开始）
 * @param factory - 自定义参数工厂函数，用于在请求时提取参数值
 * @param data - 可选的额外数据，传递给工厂函数（如属性路径）
 * @param pipes - 可选的管道数组，用于转换或验证参数值
 *
 * @returns 包含新添加的自定义参数元数据的对象
 *
 * @example 内部使用示例
 * ```typescript
 * // 假设我们有一个自定义参数装饰器的实现
 * const existingArgs = {
 *   '0': { index: 0, data: undefined, pipes: [] }  // @Body()
 * };
 *
 * const result = assignCustomParameterMetadata(
 *   existingArgs,
 *   'currentUser',           // 参数类型
 *   1,                       // 参数索引
 *   (data, ctx) => ctx.getRequest().user,  // 工厂函数
 *   'email',                 // 传递的数据
 *   ValidationPipe           // 应用的管道
 * );
 *
 * // result:
 * // {
 * //   '0': { index: 0, data: undefined, pipes: [] },
 * //   'currentUser__customRouteArgs__:1': {
 * //     index: 1,
 * //     factory: [Function],
 * //     data: 'email',
 * //     pipes: [ValidationPipe]
 * //   }
 * // }
 * ```
 *
 * @see {@link createParamDecorator} - 创建自定义参数装饰器的公共 API
 * @see {@link RouteParamMetadata} - 路由参数元数据接口
 */
export function assignCustomParameterMetadata(
  args: Record<number, RouteParamMetadata>,
  paramtype: number | string,
  index: number,
  factory: CustomParamFactory,
  data?: ParamData,
  ...pipes: (Type<PipeTransform> | PipeTransform)[]
) {
  return {
    ...args,
    [`${paramtype}${CUSTOM_ROUTE_ARGS_METADATA}:${index}`]: {
      index,
      factory,
      data,
      pipes,
    },
  };
}
