import { ParamData } from '@nestjs/common';
import {
  PARAMTYPES_METADATA,
  RESPONSE_PASSTHROUGH_METADATA,
} from '@nestjs/common/constants';
import {
  ContextType,
  Controller,
  PipeTransform,
  Type,
} from '@nestjs/common/interfaces';
import { isFunction } from '@nestjs/common/utils/shared.utils';
import { ExecutionContextHost } from './execution-context-host';

/**
 * 参数属性接口
 *
 * 描述一个控制器方法参数的完整属性信息，包括索引、类型、数据、管道和值提取函数。
 *
 * @example
 * ```typescript
 * // 对于如下控制器方法
 * @Get(':id')
 * getUser(@Param('id', ParseIntPipe) id: number) {}
 *
 * // 对应的 ParamProperties
 * const paramProps: ParamProperties = {
 *   index: 0,                    // 参数在方法签名中的索引
 *   type: RouteParamtypes.PARAM, // 参数类型（@Param）
 *   data: 'id',                  // 传递给装饰器的数据
 *   pipes: [ParseIntPipe],       // 要应用的管道
 *   extractValue: (req) => req.params.id, // 值提取函数
 * };
 * ```
 */
export interface ParamProperties<T = any, IExtractor extends Function = any> {
  /**
   * 参数在方法签名中的索引位置
   */
  index: number;

  /**
   * 参数类型（如 PARAM、QUERY、BODY 等）
   */
  type: T | string;

  /**
   * 传递给参数装饰器的数据（如 @Param('id') 中的 'id'）
   */
  data: ParamData;

  /**
   * 要应用到该参数的管道数组
   */
  pipes: PipeTransform[];

  /**
   * 从请求参数中提取值的函数
   */
  extractValue: IExtractor;
}

/**
 * ContextUtils（上下文工具类）
 *
 * 提供上下文处理相关的实用方法，主要用于：
 * - 反射获取参数元数据
 * - 处理参数类型映射
 * - 创建执行上下文工厂
 * - 合并参数元类型信息
 *
 * 这个类是 NestJS 路由处理和依赖注入系统的重要辅助工具。
 *
 * @example
 * ```typescript
 * const contextUtils = new ContextUtils();
 *
 * // 反射获取方法参数类型
 * const paramtypes = contextUtils.reflectCallbackParamtypes(
 *   userController,
 *   'getUser',
 * );
 *
 * // 创建执行上下文工厂
 * const contextFactory = contextUtils.getContextFactory(
 *   'http',
 *   userController,
 *   userController.getUser,
 * );
 * ```
 */
export class ContextUtils {
  /**
   * 映射参数类型
   *
   * 从参数键中提取类型部分。参数键的格式通常为 "type:index"，
   * 此方法提取冒号前的类型部分。
   *
   * @param key - 参数键（如 "0:0"、"1:1"）
   * @returns 参数类型字符串
   *
   * @example
   * ```typescript
   * const type = contextUtils.mapParamType('body:0');
   * // type = 'body'
   *
   * const type2 = contextUtils.mapParamType('param:1');
   * // type2 = 'param'
   * ```
   */
  public mapParamType(key: string): string {
    const keyPair = key.split(':');
    return keyPair[0];
  }

  /**
   * 反射获取回调函数的参数类型
   *
   * 使用 TypeScript 的反射元数据获取方法参数的类型信息。
   * 这需要在 tsconfig.json 中启用 emitDecoratorMetadata。
   *
   * @param instance - 控制器实例
   * @param methodName - 方法名称
   * @returns 参数类型数组
   *
   * @example
   * ```typescript
   * // 假设有如下控制器方法
   * class UserController {
   *   getUser(id: number, name: string) {}
   * }
   *
   * const paramtypes = contextUtils.reflectCallbackParamtypes(
   *   userController,
   *   'getUser',
   * );
   * // paramtypes = [Number, String]
   * ```
   */
  public reflectCallbackParamtypes(
    instance: Controller,
    methodName: string,
  ): any[] {
    return Reflect.getMetadata(PARAMTYPES_METADATA, instance, methodName);
  }

  /**
   * 反射获取回调函数的元数据
   *
   * 从控制器构造函数上获取指定方法的元数据。
   *
   * @param instance - 控制器实例
   * @param methodName - 方法名称
   * @param metadataKey - 元数据键
   * @returns 元数据值
   *
   * @example
   * ```typescript
   * // 获取路由参数元数据
   * const paramsMetadata = contextUtils.reflectCallbackMetadata(
   *   userController,
   *   'getUser',
   *   ROUTE_ARGS_METADATA,
   * );
   * ```
   */
  public reflectCallbackMetadata<T = any>(
    instance: Controller,
    methodName: string,
    metadataKey: string,
  ): T {
    return Reflect.getMetadata(metadataKey, instance.constructor, methodName);
  }

  /**
   * 反射获取响应直通设置
   *
   * 检查方法是否使用了 @Res({ passthrough: true }) 或 @Response({ passthrough: true })。
   * 当 passthrough 为 true 时，框架仍会处理响应，即使注入了原始响应对象。
   *
   * @param instance - 控制器实例
   * @param methodName - 方法名称
   * @returns 是否启用了直通模式
   *
   * @example
   * ```typescript
   * // 假设有如下控制器方法
   * @Get()
   * getUser(@Res({ passthrough: true }) res: Response) {
   *   res.setHeader('X-Custom', 'value');
   *   return { name: 'John' }; // 框架仍会处理这个返回值
   * }
   *
   * const passthrough = contextUtils.reflectPassthrough(controller, 'getUser');
   * // passthrough = true
   * ```
   */
  public reflectPassthrough(instance: Controller, methodName: string): boolean {
    return Reflect.getMetadata(
      RESPONSE_PASSTHROUGH_METADATA,
      instance.constructor,
      methodName,
    );
  }

  /**
   * 获取参数数组所需的长度
   *
   * 根据元数据中的参数索引计算参数数组的最小长度。
   *
   * @param keys - 元数据键数组
   * @param metadata - 元数据对象
   * @returns 参数数组所需长度
   *
   * @example
   * ```typescript
   * const metadata = {
   *   '0:0': { index: 0 },
   *   '1:2': { index: 2 },
   * };
   * const keys = ['0:0', '1:2'];
   *
   * const length = contextUtils.getArgumentsLength(keys, metadata);
   * // length = 3（索引0到2，共3个位置）
   * ```
   */
  public getArgumentsLength<T>(keys: string[], metadata: T): number {
    return keys.length
      ? Math.max(...keys.map(key => metadata[key].index)) + 1
      : 0;
  }

  /**
   * 创建指定长度的空数组
   *
   * 创建一个所有元素都为 undefined 的数组，用于存放方法参数。
   *
   * @param length - 数组长度
   * @returns 填充了 undefined 的数组
   *
   * @example
   * ```typescript
   * const args = contextUtils.createNullArray(3);
   * // args = [undefined, undefined, undefined]
   * ```
   */
  public createNullArray(length: number): any[] {
    const a = new Array(length);
    for (let i = 0; i < length; ++i) a[i] = undefined;
    return a;
  }

  /**
   * 合并参数属性和参数元类型
   *
   * 将参数的元类型信息（TypeScript 类型）合并到参数属性中。
   * 元类型信息对于管道验证非常重要。
   *
   * @param paramsProperties - 参数属性数组
   * @param paramtypes - 参数元类型数组
   * @returns 合并后的参数属性数组（包含 metatype）
   *
   * @example
   * ```typescript
   * const paramsProperties = [
   *   { index: 0, type: 'param', data: 'id', pipes: [], extractValue: fn },
   * ];
   * const paramtypes = [Number];
   *
   * const merged = contextUtils.mergeParamsMetatypes(paramsProperties, paramtypes);
   * // merged = [{ index: 0, type: 'param', ..., metatype: Number }]
   * ```
   */
  public mergeParamsMetatypes(
    paramsProperties: ParamProperties[],
    paramtypes: any[],
  ): (ParamProperties & { metatype?: any })[] {
    if (!paramtypes) {
      return paramsProperties;
    }
    return paramsProperties.map(param => ({
      ...param,
      metatype: paramtypes[param.index],
    }));
  }

  /**
   * 获取自定义工厂函数
   *
   * 包装自定义参数装饰器的工厂函数，使其可以接收执行上下文。
   *
   * @param factory - 原始工厂函数
   * @param data - 传递给装饰器的数据
   * @param contextFactory - 执行上下文工厂
   * @returns 包装后的工厂函数
   *
   * @example
   * ```typescript
   * // 自定义参数装饰器
   * const User = createParamDecorator((data, ctx: ExecutionContext) => {
   *   const request = ctx.switchToHttp().getRequest();
   *   return request.user;
   * });
   *
   * // 内部使用 getCustomFactory 包装
   * const extractValue = contextUtils.getCustomFactory(
   *   userDecoratorFactory,
   *   undefined,
   *   contextFactory,
   * );
   * ```
   */
  public getCustomFactory(
    factory: (...args: unknown[]) => void,
    data: unknown,
    contextFactory: (args: unknown[]) => ExecutionContextHost,
  ): (...args: unknown[]) => unknown {
    return isFunction(factory)
      ? (...args: unknown[]) => factory(data, contextFactory(args))
      : () => null;
  }

  /**
   * 获取上下文工厂函数
   *
   * 创建一个工厂函数，用于根据请求参数生成 ExecutionContextHost 实例。
   *
   * @param contextType - 上下文类型（'http'、'ws'、'rpc' 等）
   * @param instance - 控制器或处理器实例
   * @param callback - 正在处理的方法
   * @returns 上下文工厂函数
   *
   * @example
   * ```typescript
   * const contextFactory = contextUtils.getContextFactory(
   *   'http',
   *   userController,
   *   userController.getUser,
   * );
   *
   * // 在请求处理时创建上下文
   * const executionContext = contextFactory([request, response, next]);
   * executionContext.getType(); // 'http'
   * executionContext.getClass(); // UserController
   * executionContext.getHandler(); // getUser
   * ```
   */
  public getContextFactory<TContext extends string = ContextType>(
    contextType: TContext,
    instance?: object,
    callback?: Function,
  ): (args: unknown[]) => ExecutionContextHost {
    const type = instance && (instance.constructor as Type<unknown>);
    return (args: unknown[]) => {
      const ctx = new ExecutionContextHost(args, type, callback);
      ctx.setType(contextType);
      return ctx;
    };
  }
}
