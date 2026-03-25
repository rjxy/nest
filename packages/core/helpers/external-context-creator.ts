import { ForbiddenException, ParamData } from '@nestjs/common';
import { CUSTOM_ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import {
  ContextType,
  Controller,
  PipeTransform,
} from '@nestjs/common/interfaces';
import { isEmpty } from '@nestjs/common/utils/shared.utils';
import { isObservable, lastValueFrom } from 'rxjs';
import { ExternalExceptionFilterContext } from '../exceptions/external-exception-filter-context';
import { GuardsConsumer, GuardsContextCreator } from '../guards';
import { FORBIDDEN_MESSAGE } from '../guards/constants';
import { STATIC_CONTEXT } from '../injector/constants';
import { NestContainer } from '../injector/container';
import { ContextId } from '../injector/instance-wrapper';
import { ModulesContainer } from '../injector/modules-container';
import {
  InterceptorsConsumer,
  InterceptorsContextCreator,
} from '../interceptors';
import { PipesConsumer, PipesContextCreator } from '../pipes';
import { ContextUtils, ParamProperties } from './context-utils';
import { ExternalErrorProxy } from './external-proxy';
import { HandlerMetadataStorage } from './handler-metadata-storage';
import { ExternalHandlerMetadata } from './interfaces/external-handler-metadata.interface';
import { ParamsMetadata } from './interfaces/params-metadata.interface';

/**
 * 参数工厂接口
 *
 * 定义如何从请求参数中提取指定类型的值。
 *
 * @example
 * ```typescript
 * const paramsFactory: ParamsFactory = {
 *   exchangeKeyForValue(type, data, args) {
 *     const [request] = args;
 *     switch (type) {
 *       case RouteParamtypes.PARAM:
 *         return data ? request.params[data] : request.params;
 *       case RouteParamtypes.QUERY:
 *         return data ? request.query[data] : request.query;
 *       case RouteParamtypes.BODY:
 *         return data ? request.body[data] : request.body;
 *     }
 *   },
 * };
 * ```
 */
export interface ParamsFactory {
  /**
   * 根据参数类型和数据从请求参数中提取值
   *
   * @param type - 参数类型（如 PARAM、QUERY、BODY）
   * @param data - 传递给参数装饰器的数据（如属性名）
   * @param args - 原始请求参数数组
   * @returns 提取的参数值
   */
  exchangeKeyForValue(type: number, data: ParamData, args: any): any;
}

/**
 * 外部上下文选项接口
 *
 * 控制外部上下文创建时是否启用守卫、拦截器和过滤器。
 *
 * @example
 * ```typescript
 * const options: ExternalContextOptions = {
 *   guards: true,       // 启用守卫
 *   interceptors: true, // 启用拦截器
 *   filters: true,      // 启用异常过滤器
 * };
 * ```
 */
export interface ExternalContextOptions {
  /**
   * 是否启用守卫
   */
  guards?: boolean;

  /**
   * 是否启用拦截器
   */
  interceptors?: boolean;

  /**
   * 是否启用异常过滤器
   */
  filters?: boolean;
}

/**
 * ExternalContextCreator（外部上下文创建器）
 *
 * 用于为外部处理器（如微服务、WebSocket、GraphQL 解析器等）创建完整的执行上下文。
 * 这个类是 NestJS 框架扩展性的核心，使得各种通信协议都能复用守卫、拦截器、管道和过滤器。
 *
 * 主要功能：
 * 1. 创建外部处理器的执行代理
 * 2. 集成守卫进行权限验证
 * 3. 集成拦截器进行请求/响应转换
 * 4. 集成管道进行参数验证和转换
 * 5. 集成异常过滤器进行错误处理
 *
 * 处理流程：
 * 1. 解析处理器元数据
 * 2. 创建守卫、拦截器、管道、过滤器上下文
 * 3. 执行守卫检查
 * 4. 执行拦截器链
 * 5. 应用管道转换参数
 * 6. 调用实际处理方法
 * 7. 处理异常（如果发生）
 *
 * @example
 * ```typescript
 * // 创建外部上下文创建器（通常由框架内部完成）
 * const externalContextCreator = ExternalContextCreator.fromContainer(container);
 *
 * // 为 GraphQL 解析器创建执行代理
 * const handler = externalContextCreator.create(
 *   resolver,
 *   resolver.getUser,
 *   'getUser',
 *   GRAPHQL_ARGS_METADATA,
 *   graphqlParamsFactory,
 *   contextId,
 *   inquirerId,
 *   { guards: true, interceptors: true, filters: true },
 *   'graphql',
 * );
 *
 * // 调用代理处理请求
 * const result = await handler(parent, args, context, info);
 * ```
 */
export class ExternalContextCreator {
  /**
   * 上下文工具类实例
   */
  private readonly contextUtils = new ContextUtils();

  /**
   * 外部错误代理，用于包装异常过滤器
   */
  private readonly externalErrorProxy = new ExternalErrorProxy();

  /**
   * 处理器元数据存储，用于缓存已解析的元数据
   */
  private readonly handlerMetadataStorage =
    new HandlerMetadataStorage<ExternalHandlerMetadata>();

  /**
   * NestJS 依赖注入容器引用
   */
  private container: NestContainer;

  /**
   * 创建 ExternalContextCreator 实例
   *
   * @param guardsContextCreator - 守卫上下文创建器
   * @param guardsConsumer - 守卫消费者
   * @param interceptorsContextCreator - 拦截器上下文创建器
   * @param interceptorsConsumer - 拦截器消费者
   * @param modulesContainer - 模块容器
   * @param pipesContextCreator - 管道上下文创建器
   * @param pipesConsumer - 管道消费者
   * @param filtersContextCreator - 过滤器上下文创建器
   */
  constructor(
    private readonly guardsContextCreator: GuardsContextCreator,
    private readonly guardsConsumer: GuardsConsumer,
    private readonly interceptorsContextCreator: InterceptorsContextCreator,
    private readonly interceptorsConsumer: InterceptorsConsumer,
    private readonly modulesContainer: ModulesContainer,
    private readonly pipesContextCreator: PipesContextCreator,
    private readonly pipesConsumer: PipesConsumer,
    private readonly filtersContextCreator: ExternalExceptionFilterContext,
  ) {}

  /**
   * 从容器创建 ExternalContextCreator 实例
   *
   * 这是创建 ExternalContextCreator 的推荐方式，它会自动配置所有必需的依赖。
   *
   * @param container - NestJS 依赖注入容器
   * @returns 配置好的 ExternalContextCreator 实例
   *
   * @example
   * ```typescript
   * // 在自定义适配器中使用
   * const container = app.get(NestContainer);
   * const externalContextCreator = ExternalContextCreator.fromContainer(container);
   * ```
   */
  static fromContainer(container: NestContainer): ExternalContextCreator {
    const guardsContextCreator = new GuardsContextCreator(
      container,
      container.applicationConfig,
    );
    const guardsConsumer = new GuardsConsumer();
    const interceptorsContextCreator = new InterceptorsContextCreator(
      container,
      container.applicationConfig,
    );
    const interceptorsConsumer = new InterceptorsConsumer();
    const pipesContextCreator = new PipesContextCreator(
      container,
      container.applicationConfig,
    );
    const pipesConsumer = new PipesConsumer();
    const filtersContextCreator = new ExternalExceptionFilterContext(
      container,
      container.applicationConfig,
    );

    const externalContextCreator = new ExternalContextCreator(
      guardsContextCreator,
      guardsConsumer,
      interceptorsContextCreator,
      interceptorsConsumer,
      container.getModules(),
      pipesContextCreator,
      pipesConsumer,
      filtersContextCreator,
    );
    externalContextCreator.container = container;
    return externalContextCreator;
  }

  /**
   * 创建外部处理器的执行代理
   *
   * 这是类的核心方法，为指定的处理器方法创建一个包含完整增强功能的执行代理。
   *
   * @param instance - 处理器实例（控制器、解析器等）
   * @param callback - 要代理的方法
   * @param methodName - 方法名称
   * @param metadataKey - 参数元数据键
   * @param paramsFactory - 参数工厂
   * @param contextId - 上下文ID
   * @param inquirerId - 查询者ID
   * @param options - 上下文选项（是否启用守卫、拦截器、过滤器）
   * @param contextType - 上下文类型
   * @returns 代理函数
   *
   * @example
   * ```typescript
   * // 为微服务处理器创建代理
   * const proxy = externalContextCreator.create(
   *   userService,
   *   userService.handleGetUser,
   *   'handleGetUser',
   *   PARAM_METADATA_KEY,
   *   rpcParamsFactory,
   *   contextId,
   *   undefined,
   *   { guards: true, interceptors: true, filters: true },
   *   'rpc',
   * );
   *
   * // 执行代理
   * const result = await proxy(data, context);
   * ```
   */
  public create<
    TParamsMetadata extends ParamsMetadata = ParamsMetadata,
    TContext extends string = ContextType,
  >(
    instance: Controller,
    callback: (...args: unknown[]) => unknown,
    methodName: string,
    metadataKey?: string,
    paramsFactory?: ParamsFactory,
    contextId = STATIC_CONTEXT,
    inquirerId?: string,
    options: ExternalContextOptions = {
      interceptors: true,
      guards: true,
      filters: true,
    },
    contextType: TContext = 'http' as TContext,
  ) {
    // 获取模块键
    const moduleKey = this.getContextModuleKey(instance.constructor);

    // 获取处理器元数据
    const { argsLength, paramtypes, getParamsMetadata } = this.getMetadata<
      TParamsMetadata,
      TContext
    >(instance, methodName, metadataKey, paramsFactory, contextType);

    // 创建管道上下文
    const pipes = this.pipesContextCreator.create(
      instance,
      callback,
      moduleKey,
      contextId,
      inquirerId,
    );

    // 创建守卫上下文
    const guards = this.guardsContextCreator.create(
      instance,
      callback,
      moduleKey,
      contextId,
      inquirerId,
    );

    // 创建异常过滤器上下文
    const exceptionFilter = this.filtersContextCreator.create(
      instance,
      callback as (...args: any[]) => any,
      moduleKey,
      contextId,
      inquirerId,
    );

    // 创建拦截器上下文（如果启用）
    const interceptors = options.interceptors
      ? this.interceptorsContextCreator.create(
          instance,
          callback,
          moduleKey,
          contextId,
          inquirerId,
        )
      : [];

    // 获取参数元数据
    const paramsMetadata = getParamsMetadata(moduleKey, contextId, inquirerId);
    const paramsOptions = paramsMetadata
      ? this.contextUtils.mergeParamsMetatypes(paramsMetadata, paramtypes)
      : [];

    // 创建守卫执行函数
    const fnCanActivate = options.guards
      ? this.createGuardsFn(guards, instance, callback, contextType)
      : null;

    // 创建管道执行函数
    const fnApplyPipes = this.createPipesFn(pipes, paramsOptions);

    // 创建处理器执行函数
    const handler =
      (initialArgs: unknown[], ...args: unknown[]) =>
      async () => {
        if (fnApplyPipes) {
          await fnApplyPipes(initialArgs, ...args);
          return callback.apply(instance, initialArgs);
        }
        return callback.apply(instance, args);
      };

    // 创建目标执行函数
    const target = async (...args: any[]) => {
      const initialArgs = this.contextUtils.createNullArray(argsLength);

      // 执行守卫检查
      fnCanActivate && (await fnCanActivate(args));

      // 执行拦截器链并调用处理器
      const result = await this.interceptorsConsumer.intercept(
        interceptors,
        args,
        instance,
        callback,
        handler(initialArgs, ...args),
        contextType,
      );
      return this.transformToResult(result);
    };

    // 如果启用过滤器，包装错误代理
    return options.filters
      ? this.externalErrorProxy.createProxy(
          target,
          exceptionFilter,
          contextType,
        )
      : target;
  }

  /**
   * 获取处理器元数据
   *
   * 解析并缓存处理器方法的元数据信息。
   *
   * @param instance - 处理器实例
   * @param methodName - 方法名称
   * @param metadataKey - 元数据键
   * @param paramsFactory - 参数工厂
   * @param contextType - 上下文类型
   * @returns 处理器元数据对象
   */
  public getMetadata<TMetadata, TContext extends string = ContextType>(
    instance: Controller,
    methodName: string,
    metadataKey?: string,
    paramsFactory?: ParamsFactory,
    contextType?: TContext,
  ): ExternalHandlerMetadata {
    // 检查缓存
    const cacheMetadata = this.handlerMetadataStorage.get(instance, methodName);
    if (cacheMetadata) {
      return cacheMetadata;
    }

    // 反射获取元数据
    const metadata =
      this.contextUtils.reflectCallbackMetadata<TMetadata>(
        instance,
        methodName,
        metadataKey || '',
      ) || {};

    const keys = Object.keys(metadata);
    const argsLength = this.contextUtils.getArgumentsLength(keys, metadata);
    const paramtypes = this.contextUtils.reflectCallbackParamtypes(
      instance,
      methodName,
    );

    // 创建上下文工厂
    const contextFactory = this.contextUtils.getContextFactory<TContext>(
      contextType!,
      instance,
      instance[methodName],
    );

    // 创建参数元数据获取函数
    const getParamsMetadata = (
      moduleKey: string,
      contextId = STATIC_CONTEXT,
      inquirerId?: string,
    ) =>
      paramsFactory
        ? this.exchangeKeysForValues(
            keys,
            metadata,
            moduleKey,
            paramsFactory,
            contextId,
            inquirerId,
            contextFactory,
          )
        : null;

    // 组装并缓存元数据
    const handlerMetadata: ExternalHandlerMetadata = {
      argsLength,
      paramtypes,
      getParamsMetadata: getParamsMetadata as any,
    };
    this.handlerMetadataStorage.set(instance, methodName, handlerMetadata);
    return handlerMetadata;
  }

  /**
   * 获取上下文所属模块的键
   *
   * @param moduleCtor - 模块构造函数
   * @returns 模块键字符串
   */
  public getContextModuleKey(moduleCtor: Function | undefined): string {
    const emptyModuleKey = '';
    if (!moduleCtor) {
      return emptyModuleKey;
    }
    const moduleContainerEntries = this.modulesContainer.entries();
    for (const [key, moduleRef] of moduleContainerEntries) {
      if (moduleRef.hasProvider(moduleCtor)) {
        return key;
      }
    }
    return emptyModuleKey;
  }

  /**
   * 将元数据键转换为参数属性数组
   *
   * 解析参数装饰器的元数据，创建用于提取参数值的属性对象。
   *
   * @param keys - 元数据键数组
   * @param metadata - 元数据对象
   * @param moduleContext - 模块上下文
   * @param paramsFactory - 参数工厂
   * @param contextId - 上下文ID
   * @param inquirerId - 查询者ID
   * @param contextFactory - 上下文工厂
   * @returns 参数属性数组
   */
  public exchangeKeysForValues<TMetadata = any>(
    keys: string[],
    metadata: TMetadata,
    moduleContext: string,
    paramsFactory: ParamsFactory,
    contextId = STATIC_CONTEXT,
    inquirerId?: string,
    contextFactory = this.contextUtils.getContextFactory('http'),
  ): ParamProperties[] {
    this.pipesContextCreator.setModuleContext(moduleContext);

    return keys.map(key => {
      const { index, data, pipes: pipesCollection } = metadata[key];

      // 创建管道实例
      const pipes = this.pipesContextCreator.createConcreteContext(
        pipesCollection,
        contextId,
        inquirerId,
      );
      const type = this.contextUtils.mapParamType(key);

      // 处理自定义参数装饰器
      if (key.includes(CUSTOM_ROUTE_ARGS_METADATA)) {
        const { factory } = metadata[key];
        const customExtractValue = this.contextUtils.getCustomFactory(
          factory,
          data,
          contextFactory,
        );
        return { index, extractValue: customExtractValue, type, data, pipes };
      }

      // 处理内置参数装饰器
      const numericType = Number(type);
      const extractValue = (...args: unknown[]) =>
        paramsFactory.exchangeKeyForValue(numericType, data, args);

      return { index, extractValue, type: numericType, data, pipes };
    });
  }

  /**
   * 创建管道执行函数
   *
   * @param pipes - 管道数组
   * @param paramsOptions - 参数选项数组
   * @returns 管道执行函数或 null
   */
  public createPipesFn(
    pipes: PipeTransform[],
    paramsOptions: (ParamProperties & { metatype?: unknown })[],
  ) {
    const pipesFn = async (args: unknown[], ...params: unknown[]) => {
      const resolveParamValue = async (
        param: ParamProperties & { metatype?: unknown },
      ) => {
        const {
          index,
          extractValue,
          type,
          data,
          metatype,
          pipes: paramPipes,
        } = param;
        const value = extractValue(...params);

        args[index] = await this.getParamValue(
          value,
          { metatype, type, data },
          pipes.concat(paramPipes),
        );
      };
      await Promise.all(paramsOptions.map(resolveParamValue));
    };
    return paramsOptions.length ? pipesFn : null;
  }

  /**
   * 获取经过管道处理后的参数值
   *
   * @param value - 原始值
   * @param options - 包含元类型、类型和数据的选项
   * @param pipes - 要应用的管道数组
   * @returns 处理后的值
   */
  public async getParamValue<T>(
    value: T,
    { metatype, type, data }: { metatype: any; type: any; data: any },
    pipes: PipeTransform[],
  ): Promise<any> {
    return isEmpty(pipes)
      ? value
      : this.pipesConsumer.apply(value, { metatype, type, data }, pipes);
  }

  /**
   * 将结果转换为最终值
   *
   * 如果结果是 Observable，则等待其完成并返回最后一个值。
   *
   * @param resultOrDeferred - 结果或 Observable
   * @returns 最终结果值
   */
  public async transformToResult(resultOrDeferred: any) {
    if (isObservable(resultOrDeferred)) {
      return lastValueFrom(resultOrDeferred);
    }
    return resultOrDeferred;
  }

  /**
   * 创建守卫执行函数
   *
   * @param guards - 守卫数组
   * @param instance - 处理器实例
   * @param callback - 处理方法
   * @param contextType - 上下文类型
   * @returns 守卫执行函数或 null
   */
  public createGuardsFn<TContext extends string = ContextType>(
    guards: any[],
    instance: Controller,
    callback: (...args: any[]) => any,
    contextType?: TContext,
  ): Function | null {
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
   * 注册请求提供者
   *
   * 将请求对象注册到依赖注入容器中，用于请求作用域的依赖解析。
   *
   * @param request - 请求对象
   * @param contextId - 上下文ID
   *
   * @example
   * ```typescript
   * // 在处理请求前注册请求提供者
   * externalContextCreator.registerRequestProvider(request, contextId);
   *
   * // 之后可以在请求作用域的服务中注入 REQUEST
   * @Injectable({ scope: Scope.REQUEST })
   * class RequestScopedService {
   *   constructor(@Inject(REQUEST) private request: Request) {}
   * }
   * ```
   */
  public registerRequestProvider<T = any>(request: T, contextId: ContextId) {
    this.container.registerRequestProvider<T>(request, contextId);
  }
}
