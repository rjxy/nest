/**
 * 路由执行上下文
 *
 * 本文件实现了路由执行上下文创建器，是 NestJS 路由系统的核心组件。
 * 负责创建路由处理函数，协调管道、守卫、拦截器的执行流程。
 *
 * @module router/router-execution-context
 *
 * 请求处理流程：
 * 1. 守卫（Guards）- 权限验证
 * 2. 拦截器前置处理（Interceptors - before）
 * 3. 管道（Pipes）- 参数验证和转换
 * 4. 路由处理器（Handler）- 业务逻辑
 * 5. 拦截器后置处理（Interceptors - after）
 * 6. 响应处理 - 发送响应
 */

import {
  CanActivate,
  ForbiddenException,
  HttpServer,
  ParamData,
  PipeTransform,
  RequestMethod,
} from '@nestjs/common';
import {
  CUSTOM_ROUTE_ARGS_METADATA,
  HEADERS_METADATA,
  HTTP_CODE_METADATA,
  REDIRECT_METADATA,
  RENDER_METADATA,
  ROUTE_ARGS_METADATA,
  SSE_METADATA,
} from '@nestjs/common/constants';
import { RouteParamMetadata } from '@nestjs/common/decorators';
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';
import { ContextType, Controller } from '@nestjs/common/interfaces';
import { isEmpty, isString } from '@nestjs/common/utils/shared.utils';
import { IncomingMessage } from 'http';
import { Observable } from 'rxjs';
import {
  FORBIDDEN_MESSAGE,
  GuardsConsumer,
  GuardsContextCreator,
} from '../guards';
import { ContextUtils } from '../helpers/context-utils';
import { ExecutionContextHost } from '../helpers/execution-context-host';
import {
  HandleResponseFn,
  HandlerMetadata,
  HandlerMetadataStorage,
  HandlerResponseBasicFn,
} from '../helpers/handler-metadata-storage';
import { STATIC_CONTEXT } from '../injector/constants';
import { InterceptorsConsumer } from '../interceptors/interceptors-consumer';
import { InterceptorsContextCreator } from '../interceptors/interceptors-context-creator';
import { PipesConsumer } from '../pipes/pipes-consumer';
import { PipesContextCreator } from '../pipes/pipes-context-creator';
import { IRouteParamsFactory } from './interfaces/route-params-factory.interface';
import {
  CustomHeader,
  RedirectResponse,
  RouterResponseController,
} from './router-response-controller';
import { HeaderStream } from './sse-stream';

/**
 * 参数属性接口
 *
 * 描述单个路由参数的完整信息。
 *
 * @interface ParamProperties
 */
export interface ParamProperties {
  /**
   * 参数在方法签名中的索引位置
   */
  index: number;

  /**
   * 参数类型
   */
  type: RouteParamtypes | string;

  /**
   * 参数附加数据（如属性名）
   */
  data: ParamData;

  /**
   * 应用于此参数的管道数组
   */
  pipes: PipeTransform[];

  /**
   * 从请求中提取参数值的函数
   */
  extractValue: <TRequest, TResponse>(
    req: TRequest,
    res: TResponse,
    next: Function,
  ) => any;
}

/**
 * 路由执行上下文类
 *
 * 创建路由处理函数，整合守卫、拦截器、管道等组件的执行逻辑。
 *
 * @class RouterExecutionContext
 */
export class RouterExecutionContext {
  /**
   * 处理器元数据存储
   */
  private readonly handlerMetadataStorage = new HandlerMetadataStorage();

  /**
   * 上下文工具类
   */
  private readonly contextUtils = new ContextUtils();

  /**
   * 响应控制器
   */
  private readonly responseController: RouterResponseController;

  /**
   * 构造函数
   *
   * @param paramsFactory - 参数工厂
   * @param pipesContextCreator - 管道上下文创建器
   * @param pipesConsumer - 管道消费者
   * @param guardsContextCreator - 守卫上下文创建器
   * @param guardsConsumer - 守卫消费者
   * @param interceptorsContextCreator - 拦截器上下文创建器
   * @param interceptorsConsumer - 拦截器消费者
   * @param applicationRef - HTTP 适配器引用
   */
  constructor(
    private readonly paramsFactory: IRouteParamsFactory,
    private readonly pipesContextCreator: PipesContextCreator,
    private readonly pipesConsumer: PipesConsumer,
    private readonly guardsContextCreator: GuardsContextCreator,
    private readonly guardsConsumer: GuardsConsumer,
    private readonly interceptorsContextCreator: InterceptorsContextCreator,
    private readonly interceptorsConsumer: InterceptorsConsumer,
    readonly applicationRef: HttpServer,
  ) {
    this.responseController = new RouterResponseController(applicationRef);
  }

  /**
   * 创建路由处理函数
   *
   * 生成完整的请求处理函数，包含守卫验证、参数解析、拦截器处理等全部流程。
   *
   * @param instance - 控制器实例
   * @param callback - 路由处理方法
   * @param methodName - 方法名称
   * @param moduleKey - 模块名称
   * @param requestMethod - HTTP 请求方法
   * @param contextId - 上下文 ID
   * @param inquirerId - 查询者 ID
   * @returns 路由处理函数
   */
  public create(
    instance: Controller,
    callback: (...args: any[]) => unknown,
    methodName: string,
    moduleKey: string,
    requestMethod: RequestMethod,
    contextId = STATIC_CONTEXT,
    inquirerId?: string,
  ) {
    const contextType: ContextType = 'http';

    /**
     * 获取处理器元数据
     */
    const {
      argsLength,
      fnHandleResponse,
      paramtypes,
      getParamsMetadata,
      httpStatusCode,
      responseHeaders,
      hasCustomHeaders,
    } = this.getMetadata(
      instance,
      callback,
      methodName,
      moduleKey,
      requestMethod,
      contextType,
    );

    /**
     * 合并参数元数据和类型信息
     */
    const paramsOptions = this.contextUtils.mergeParamsMetatypes(
      getParamsMetadata(moduleKey, contextId, inquirerId),
      paramtypes,
    );

    /**
     * 创建管道数组
     */
    const pipes = this.pipesContextCreator.create(
      instance,
      callback,
      moduleKey,
      contextId,
      inquirerId,
    );

    /**
     * 创建守卫数组
     */
    const guards = this.guardsContextCreator.create(
      instance,
      callback,
      moduleKey,
      contextId,
      inquirerId,
    );

    /**
     * 创建拦截器数组
     */
    const interceptors = this.interceptorsContextCreator.create(
      instance,
      callback,
      moduleKey,
      contextId,
      inquirerId,
    );

    /**
     * 创建守卫执行函数
     */
    const fnCanActivate = this.createGuardsFn(
      guards,
      instance,
      callback,
      contextType,
    );

    /**
     * 创建管道执行函数
     */
    const fnApplyPipes = this.createPipesFn(pipes, paramsOptions);

    /**
     * 创建处理器函数
     * 负责执行管道和调用实际的控制器方法
     */
    const handler =
      <TRequest, TResponse>(
        args: any[],
        req: TRequest,
        res: TResponse,
        next: Function,
      ) =>
      async () => {
        fnApplyPipes && (await fnApplyPipes(args, req, res, next));
        return callback.apply(instance, args);
      };

    /**
     * 返回最终的路由处理函数
     */
    return async <TRequest, TResponse>(
      req: TRequest,
      res: TResponse,
      next: Function,
    ) => {
      /**
       * 创建参数数组
       */
      const args = this.contextUtils.createNullArray(argsLength);

      /**
       * 执行守卫验证
       */
      fnCanActivate && (await fnCanActivate([req, res, next]));

      /**
       * 设置响应状态码
       */
      this.responseController.setStatus(res, httpStatusCode);

      /**
       * 设置自定义响应头
       */
      hasCustomHeaders &&
        this.responseController.setHeaders(res, responseHeaders);

      /**
       * 执行拦截器链和处理器
       */
      const result = await this.interceptorsConsumer.intercept(
        interceptors,
        [req, res, next],
        instance,
        callback,
        handler(args, req, res, next),
        contextType,
      );

      /**
       * 处理响应
       */
      await (fnHandleResponse as HandlerResponseBasicFn)(result, res, req);
    };
  }

  /**
   * 获取处理器元数据
   *
   * 收集控制器方法的所有元数据信息，包括参数、响应处理等。
   * 使用缓存避免重复计算。
   *
   * @param instance - 控制器实例
   * @param callback - 路由处理方法
   * @param methodName - 方法名称
   * @param moduleKey - 模块名称
   * @param requestMethod - HTTP 请求方法
   * @param contextType - 上下文类型
   * @returns 处理器元数据
   */
  public getMetadata<TContext extends ContextType = ContextType>(
    instance: Controller,
    callback: (...args: any[]) => any,
    methodName: string,
    moduleKey: string,
    requestMethod: RequestMethod,
    contextType: TContext,
  ): HandlerMetadata {
    /**
     * 检查缓存
     */
    const cacheMetadata = this.handlerMetadataStorage.get(instance, methodName);
    if (cacheMetadata) {
      return cacheMetadata;
    }

    /**
     * 获取路由参数元数据
     */
    const metadata =
      this.contextUtils.reflectCallbackMetadata(
        instance,
        methodName,
        ROUTE_ARGS_METADATA,
      ) || {};

    const keys = Object.keys(metadata);
    const argsLength = this.contextUtils.getArgumentsLength(keys, metadata);

    /**
     * 获取参数类型信息
     */
    const paramtypes = this.contextUtils.reflectCallbackParamtypes(
      instance,
      methodName,
    );

    /**
     * 创建上下文工厂
     */
    const contextFactory = this.contextUtils.getContextFactory(
      contextType,
      instance,
      callback,
    );

    /**
     * 获取参数元数据的函数
     */
    const getParamsMetadata = (
      moduleKey: string,
      contextId = STATIC_CONTEXT,
      inquirerId?: string,
    ) =>
      this.exchangeKeysForValues(
        keys,
        metadata,
        moduleKey,
        contextId,
        inquirerId,
        contextFactory,
      );

    const paramsMetadata = getParamsMetadata(moduleKey);

    /**
     * 检查是否手动处理响应
     */
    const isResponseHandled = this.isResponseHandled(
      instance,
      methodName,
      paramsMetadata,
    );

    /**
     * 获取重定向配置
     */
    const httpRedirectResponse = this.reflectRedirect(callback);

    /**
     * 创建响应处理函数
     */
    const fnHandleResponse = this.createHandleResponseFn(
      callback,
      isResponseHandled,
      httpRedirectResponse,
    );

    /**
     * 获取 HTTP 状态码
     */
    const httpCode = this.reflectHttpStatusCode(callback);
    const httpStatusCode = httpCode
      ? httpCode
      : this.responseController.getStatusByMethod(requestMethod);

    /**
     * 获取响应头配置
     */
    const responseHeaders = this.reflectResponseHeaders(callback);
    const hasCustomHeaders = !isEmpty(responseHeaders);

    /**
     * 组装并缓存元数据
     */
    const handlerMetadata: HandlerMetadata = {
      argsLength,
      fnHandleResponse,
      paramtypes,
      getParamsMetadata,
      httpStatusCode,
      hasCustomHeaders,
      responseHeaders,
    };

    this.handlerMetadataStorage.set(instance, methodName, handlerMetadata);
    return handlerMetadata;
  }

  /**
   * 反射重定向元数据
   *
   * @param callback - 路由处理方法
   * @returns 重定向响应配置
   */
  public reflectRedirect(
    callback: (...args: unknown[]) => unknown,
  ): RedirectResponse {
    return Reflect.getMetadata(REDIRECT_METADATA, callback);
  }

  /**
   * 反射 HTTP 状态码元数据
   *
   * @param callback - 路由处理方法
   * @returns HTTP 状态码
   */
  public reflectHttpStatusCode(
    callback: (...args: unknown[]) => unknown,
  ): number {
    return Reflect.getMetadata(HTTP_CODE_METADATA, callback);
  }

  /**
   * 反射渲染模板元数据
   *
   * @param callback - 路由处理方法
   * @returns 模板名称
   */
  public reflectRenderTemplate(
    callback: (...args: unknown[]) => unknown,
  ): string {
    return Reflect.getMetadata(RENDER_METADATA, callback);
  }

  /**
   * 反射响应头元数据
   *
   * @param callback - 路由处理方法
   * @returns 自定义响应头数组
   */
  public reflectResponseHeaders(
    callback: (...args: unknown[]) => unknown,
  ): CustomHeader[] {
    return Reflect.getMetadata(HEADERS_METADATA, callback) || [];
  }

  /**
   * 反射 SSE 元数据
   *
   * @param callback - 路由处理方法
   * @returns SSE 配置
   */
  public reflectSse(callback: (...args: unknown[]) => unknown): string {
    return Reflect.getMetadata(SSE_METADATA, callback);
  }

  /**
   * 将参数键转换为实际值
   *
   * 解析参数元数据，创建参数属性数组，包含提取函数和管道配置。
   *
   * @param keys - 参数键数组
   * @param metadata - 参数元数据
   * @param moduleContext - 模块上下文
   * @param contextId - 上下文 ID
   * @param inquirerId - 查询者 ID
   * @param contextFactory - 上下文工厂
   * @returns 参数属性数组
   */
  public exchangeKeysForValues(
    keys: string[],
    metadata: Record<number, RouteParamMetadata>,
    moduleContext: string,
    contextId = STATIC_CONTEXT,
    inquirerId?: string,
    contextFactory?: (args: unknown[]) => ExecutionContextHost,
  ): ParamProperties[] {
    this.pipesContextCreator.setModuleContext(moduleContext);

    return keys.map(key => {
      const { index, data, pipes: pipesCollection } = metadata[key];

      /**
       * 创建具体的管道实例
       */
      const pipes = this.pipesContextCreator.createConcreteContext(
        pipesCollection,
        contextId,
        inquirerId,
      );

      const type = this.contextUtils.mapParamType(key);

      /**
       * 处理自定义参数装饰器
       */
      if (key.includes(CUSTOM_ROUTE_ARGS_METADATA)) {
        const { factory } = metadata[key];
        const customExtractValue = this.contextUtils.getCustomFactory(
          factory,
          data,
          contextFactory!,
        );
        return { index, extractValue: customExtractValue, type, data, pipes };
      }

      /**
       * 处理内置参数装饰器
       */
      const numericType = Number(type);
      const extractValue = <TRequest, TResponse>(
        req: TRequest,
        res: TResponse,
        next: Function,
      ) =>
        this.paramsFactory.exchangeKeyForValue(numericType, data, {
          req: req as Record<string, any>,
          res,
          next,
        });

      return { index, extractValue, type: numericType, data, pipes };
    });
  }

  /**
   * 获取参数值（经过管道处理）
   *
   * @param value - 原始参数值
   * @param metadata - 参数元数据
   * @param pipes - 管道数组
   * @returns 处理后的参数值
   */
  public async getParamValue<T>(
    value: T,
    {
      metatype,
      type,
      data,
    }: { metatype: unknown; type: RouteParamtypes; data: unknown },
    pipes: PipeTransform[],
  ): Promise<unknown> {
    if (!isEmpty(pipes)) {
      return this.pipesConsumer.apply(
        value,
        { metatype, type, data } as any,
        pipes,
      );
    }
    return value;
  }

  /**
   * 检查参数类型是否可被管道处理
   *
   * 只有特定类型的参数需要通过管道进行验证和转换。
   *
   * @param type - 参数类型
   * @returns 是否可被管道处理
   */
  public isPipeable(type: number | string): boolean {
    return (
      type === RouteParamtypes.BODY ||
      type === RouteParamtypes.RAW_BODY ||
      type === RouteParamtypes.QUERY ||
      type === RouteParamtypes.PARAM ||
      type === RouteParamtypes.FILE ||
      type === RouteParamtypes.FILES ||
      isString(type)
    );
  }

  /**
   * 创建守卫执行函数
   *
   * @param guards - 守卫数组
   * @param instance - 控制器实例
   * @param callback - 路由处理方法
   * @param contextType - 上下文类型
   * @returns 守卫执行函数或 null
   */
  public createGuardsFn<TContext extends string = ContextType>(
    guards: CanActivate[],
    instance: Controller,
    callback: (...args: any[]) => any,
    contextType?: TContext,
  ): ((args: any[]) => Promise<void>) | null {
    const canActivateFn = async (args: any[]) => {
      const canActivate = await this.guardsConsumer.tryActivate<TContext>(
        guards,
        args,
        instance,
        callback,
        contextType,
      );
      if (!canActivate) {
        throw new ForbiddenException(FORBIDDEN_MESSAGE);
      }
    };
    return guards.length ? canActivateFn : null;
  }

  /**
   * 创建管道执行函数
   *
   * @param pipes - 管道数组
   * @param paramsOptions - 参数选项
   * @returns 管道执行函数或 null
   */
  public createPipesFn(
    pipes: PipeTransform[],
    paramsOptions: (ParamProperties & { metatype?: any })[],
  ) {
    const pipesFn = async <TRequest, TResponse>(
      args: any[],
      req: TRequest,
      res: TResponse,
      next: Function,
    ) => {
      /**
       * 解析单个参数值
       */
      const resolveParamValue = async (
        param: ParamProperties & { metatype?: any },
      ) => {
        const {
          index,
          extractValue,
          type,
          data,
          metatype,
          pipes: paramPipes,
        } = param;

        /**
         * 从请求中提取值
         */
        const value = extractValue(req, res, next);

        /**
         * 如果参数可被管道处理，则通过管道
         */
        args[index] = this.isPipeable(type)
          ? await this.getParamValue(
              value,
              { metatype, type, data } as any,
              pipes.concat(paramPipes),
            )
          : value;
      };

      /**
       * 并行处理所有参数
       */
      await Promise.all(paramsOptions.map(resolveParamValue));
    };

    return paramsOptions.length ? pipesFn : null;
  }

  /**
   * 创建响应处理函数
   *
   * 根据路由配置创建合适的响应处理函数（普通响应、重定向、渲染、SSE）。
   *
   * @param callback - 路由处理方法
   * @param isResponseHandled - 是否手动处理响应
   * @param redirectResponse - 重定向配置
   * @param httpStatusCode - HTTP 状态码
   * @returns 响应处理函数
   */
  public createHandleResponseFn(
    callback: (...args: unknown[]) => unknown,
    isResponseHandled: boolean,
    redirectResponse?: RedirectResponse,
    httpStatusCode?: number,
  ): HandleResponseFn {
    /**
     * 模板渲染响应
     */
    const renderTemplate = this.reflectRenderTemplate(callback);
    if (renderTemplate) {
      return async <TResult, TResponse>(result: TResult, res: TResponse) => {
        return await this.responseController.render(
          result,
          res,
          renderTemplate,
        );
      };
    }

    /**
     * 重定向响应
     */
    if (redirectResponse && isString(redirectResponse.url)) {
      return async <TResult, TResponse>(result: TResult, res: TResponse) => {
        await this.responseController.redirect(result, res, redirectResponse);
      };
    }

    /**
     * Server-Sent Events 响应
     */
    const isSseHandler = !!this.reflectSse(callback);
    if (isSseHandler) {
      return async <
        TResult extends Observable<unknown> = any,
        TResponse extends HeaderStream = any,
        TRequest extends IncomingMessage = any,
      >(
        result: TResult,
        res: TResponse,
        req: TRequest,
      ) => {
        await this.responseController.sse(
          result,
          (res as any).raw || res,
          (req as any).raw || req,
          { additionalHeaders: res.getHeaders?.() as any },
        );
      };
    }

    /**
     * 普通响应
     */
    return async <TResult, TResponse>(result: TResult, res: TResponse) => {
      result = await this.responseController.transformToResult(result);
      !isResponseHandled &&
        (await this.responseController.apply(result, res, httpStatusCode));
      return res;
    };
  }

  /**
   * 检查是否手动处理响应
   *
   * 如果方法参数中使用了 @Res() 或 @Next() 装饰器且未启用 passthrough，
   * 则认为响应由用户手动处理。
   *
   * @param instance - 控制器实例
   * @param methodName - 方法名称
   * @param paramsMetadata - 参数元数据
   * @returns 是否手动处理响应
   */
  private isResponseHandled(
    instance: Controller,
    methodName: string,
    paramsMetadata: ParamProperties[],
  ): boolean {
    /**
     * 检查是否使用了 @Res() 或 @Next() 装饰器
     */
    const hasResponseOrNextDecorator = paramsMetadata.some(
      ({ type }) =>
        type === RouteParamtypes.RESPONSE || type === RouteParamtypes.NEXT,
    );

    /**
     * 检查是否启用了 passthrough 模式
     */
    const isPassthroughEnabled = this.contextUtils.reflectPassthrough(
      instance,
      methodName,
    );

    return hasResponseOrNextDecorator && !isPassthroughEnabled;
  }
}
