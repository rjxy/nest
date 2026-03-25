/**
 * 路由参数工厂
 *
 * 本文件实现了路由参数工厂，负责从 HTTP 请求对象中提取各种类型的参数值。
 * 这是 NestJS 参数装饰器（@Body、@Query、@Param 等）的底层实现。
 *
 * @module router/route-params-factory
 *
 * 支持的参数类型：
 * - NEXT: next 函数
 * - REQUEST: 完整请求对象
 * - RESPONSE: 响应对象
 * - BODY: 请求体或请求体中的指定字段
 * - RAW_BODY: 原始请求体
 * - PARAM: URL 路径参数
 * - HOST: 主机参数
 * - QUERY: 查询字符串参数
 * - HEADERS: 请求头
 * - SESSION: 会话对象
 * - FILE: 上传的单个文件
 * - FILES: 上传的多个文件
 * - IP: 客户端 IP 地址
 */

import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';
import { IRouteParamsFactory } from './interfaces/route-params-factory.interface';

/**
 * 路由参数工厂类
 *
 * 实现 IRouteParamsFactory 接口，根据参数类型从请求上下文中提取对应的值。
 *
 * @class RouteParamsFactory
 * @implements {IRouteParamsFactory}
 */
export class RouteParamsFactory implements IRouteParamsFactory {
  /**
   * 根据参数类型交换对应的值
   *
   * 根据传入的参数类型（key）和附加数据（data），从请求上下文中提取相应的值。
   *
   * @typeParam TRequest - 请求对象类型
   * @typeParam TResponse - 响应对象类型
   * @typeParam TResult - 返回值类型
   *
   * @param key - 参数类型枚举值或自定义字符串
   * @param data - 附加数据，通常是属性名称
   * @param context - 请求上下文，包含 req、res、next
   * @returns 提取的参数值，未匹配时返回 null
   */
  public exchangeKeyForValue<
    TRequest extends Record<string, any> = any,
    TResponse = any,
    TResult = any,
  >(
    key: RouteParamtypes | string,
    data: string,
    { req, res, next }: { req: TRequest; res: TResponse; next: Function },
  ): TResult | null {
    switch (key) {
      /**
       * 返回 next 函数
       * 用于 @Next() 装饰器
       */
      case RouteParamtypes.NEXT:
        return next as any;

      /**
       * 返回完整请求对象
       * 用于 @Req() 或 @Request() 装饰器
       */
      case RouteParamtypes.REQUEST:
        return req as any;

      /**
       * 返回响应对象
       * 用于 @Res() 或 @Response() 装饰器
       */
      case RouteParamtypes.RESPONSE:
        return res as any;

      /**
       * 返回请求体或请求体中的指定字段
       * 用于 @Body() 或 @Body('fieldName') 装饰器
       */
      case RouteParamtypes.BODY:
        return data && req.body ? req.body[data] : req.body;

      /**
       * 返回原始请求体（未解析的）
       * 用于 @RawBody() 装饰器
       */
      case RouteParamtypes.RAW_BODY:
        return req.rawBody;

      /**
       * 返回 URL 路径参数
       * 用于 @Param() 或 @Param('id') 装饰器
       */
      case RouteParamtypes.PARAM:
        return data ? req.params[data] : req.params;

      /**
       * 返回主机参数（从主机路由中提取的参数）
       * 用于 @HostParam() 装饰器
       */
      case RouteParamtypes.HOST:
        const hosts = req.hosts || {};
        return data ? hosts[data] : hosts;

      /**
       * 返回查询字符串参数
       * 用于 @Query() 或 @Query('name') 装饰器
       */
      case RouteParamtypes.QUERY:
        return data ? req.query[data] : req.query;

      /**
       * 返回请求头
       * 用于 @Headers() 或 @Headers('authorization') 装饰器
       * 注意：请求头名称会被转换为小写
       */
      case RouteParamtypes.HEADERS:
        return data ? req.headers[data.toLowerCase()] : req.headers;

      /**
       * 返回会话对象
       * 用于 @Session() 装饰器
       * 需要配置 session 中间件
       */
      case RouteParamtypes.SESSION:
        return req.session;

      /**
       * 返回上传的单个文件
       * 用于 @UploadedFile() 装饰器
       * 需要配置 multer 或其他文件上传中间件
       */
      case RouteParamtypes.FILE:
        return req[data || 'file'];

      /**
       * 返回上传的多个文件
       * 用于 @UploadedFiles() 装饰器
       */
      case RouteParamtypes.FILES:
        return req.files;

      /**
       * 返回客户端 IP 地址
       * 用于 @Ip() 装饰器
       */
      case RouteParamtypes.IP:
        return req.ip;

      /**
       * 未知参数类型返回 null
       */
      default:
        return null;
    }
  }
}
