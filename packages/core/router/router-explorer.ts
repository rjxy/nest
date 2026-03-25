/**
 * 路由探索器
 *
 * 本文件实现了路由探索器，负责扫描控制器实例并将路由注册到 HTTP 适配器。
 * 这是 NestJS 路由系统的核心组件，处理路由注册、版本控制、主机过滤等功能。
 *
 * @module router/router-explorer
 *
 * 主要职责：
 * 1. 扫描控制器的所有路由方法
 * 2. 创建路由处理代理
 * 3. 处理请求作用域和单例作用域的路由
 * 4. 应用版本过滤和主机过滤
 * 5. 将路由注册到底层 HTTP 框架
 */

import { HttpServer } from '@nestjs/common';
import { PATH_METADATA } from '@nestjs/common/constants';
import { RequestMethod, VersioningType } from '@nestjs/common/enums';
import { InternalServerErrorException } from '@nestjs/common/exceptions';
import { Controller } from '@nestjs/common/interfaces/controllers/controller.interface';
import { Type } from '@nestjs/common/interfaces/type.interface';
import { VersionValue } from '@nestjs/common/interfaces/version-options.interface';
import { Logger } from '@nestjs/common/services/logger.service';
import {
  addLeadingSlash,
  isUndefined,
} from '@nestjs/common/utils/shared.utils';
import { pathToRegexp } from 'path-to-regexp';
import { ApplicationConfig } from '../application-config';
import { UnknownRequestMappingException } from '../errors/exceptions/unknown-request-mapping.exception';
import { GuardsConsumer, GuardsContextCreator } from '../guards';
import { ContextIdFactory } from '../helpers/context-id-factory';
import { ExecutionContextHost } from '../helpers/execution-context-host';
import {
  ROUTE_MAPPED_MESSAGE,
  VERSIONED_ROUTE_MAPPED_MESSAGE,
} from '../helpers/messages';
import { RouterMethodFactory } from '../helpers/router-method-factory';
import { STATIC_CONTEXT } from '../injector/constants';
import { NestContainer } from '../injector/container';
import { Injector } from '../injector/injector';
import { ContextId, InstanceWrapper } from '../injector/instance-wrapper';
import { Module } from '../injector/module';
import { GraphInspector } from '../inspector/graph-inspector';
import {
  Entrypoint,
  HttpEntrypointMetadata,
} from '../inspector/interfaces/entrypoint.interface';
import {
  InterceptorsConsumer,
  InterceptorsContextCreator,
} from '../interceptors';
import { MetadataScanner } from '../metadata-scanner';
import { PipesConsumer, PipesContextCreator } from '../pipes';
import { ExceptionsFilter } from './interfaces/exceptions-filter.interface';
import { RoutePathMetadata } from './interfaces/route-path-metadata.interface';
import { PathsExplorer } from './paths-explorer';
import { REQUEST_CONTEXT_ID } from './request/request-constants';
import { RouteParamsFactory } from './route-params-factory';
import { RoutePathFactory } from './route-path-factory';
import { RouterExecutionContext } from './router-execution-context';
import { RouterProxy, RouterProxyCallback } from './router-proxy';

/**
 * 路由定义接口
 *
 * 描述单个路由的完整信息。
 *
 * @interface RouteDefinition
 */
export interface RouteDefinition {
  /**
   * 路由路径数组
   */
  path: string[];

  /**
   * HTTP 请求方法
   */
  requestMethod: RequestMethod;

  /**
   * 目标回调函数
   */
  targetCallback: RouterProxyCallback;

  /**
   * 方法名称
   */
  methodName: string;

  /**
   * API 版本号
   */
  version?: VersionValue;
}

/**
 * 路由探索器类
 *
 * 扫描控制器实例，提取路由信息，并将路由注册到 HTTP 适配器。
 *
 * @class RouterExplorer
 */
export class RouterExplorer {
  /**
   * 路由执行上下文创建器
   */
  private readonly executionContextCreator: RouterExecutionContext;

  /**
   * 路径探索器
   */
  private readonly pathsExplorer: PathsExplorer;

  /**
   * 路由方法工厂
   */
  private readonly routerMethodFactory = new RouterMethodFactory();

  /**
   * 日志记录器
   */
  private readonly logger = new Logger(RouterExplorer.name, {
    timestamp: true,
  });

  /**
   * 异常过滤器缓存
   */
  private readonly exceptionFiltersCache = new WeakMap();

  /**
   * 构造函数
   *
   * @param metadataScanner - 元数据扫描器
   * @param container - NestJS 容器
   * @param injector - 注入器
   * @param routerProxy - 路由代理
   * @param exceptionsFilter - 异常过滤器
   * @param config - 应用配置
   * @param routePathFactory - 路由路径工厂
   * @param graphInspector - 图检查器
   */
  constructor(
    metadataScanner: MetadataScanner,
    private readonly container: NestContainer,
    private readonly injector: Injector,
    private readonly routerProxy: RouterProxy,
    private readonly exceptionsFilter: ExceptionsFilter,
    config: ApplicationConfig,
    private readonly routePathFactory: RoutePathFactory,
    private readonly graphInspector: GraphInspector,
  ) {
    this.pathsExplorer = new PathsExplorer(metadataScanner);

    /**
     * 初始化各种上下文创建器和消费者
     */
    const routeParamsFactory = new RouteParamsFactory();
    const pipesContextCreator = new PipesContextCreator(container, config);
    const pipesConsumer = new PipesConsumer();
    const guardsContextCreator = new GuardsContextCreator(container, config);
    const guardsConsumer = new GuardsConsumer();
    const interceptorsContextCreator = new InterceptorsContextCreator(
      container,
      config,
    );
    const interceptorsConsumer = new InterceptorsConsumer();

    /**
     * 创建路由执行上下文
     */
    this.executionContextCreator = new RouterExecutionContext(
      routeParamsFactory,
      pipesContextCreator,
      pipesConsumer,
      guardsContextCreator,
      guardsConsumer,
      interceptorsContextCreator,
      interceptorsConsumer,
      container.getHttpAdapterRef(),
    );
  }

  /**
   * 探索控制器实例的所有路由
   *
   * 扫描控制器的路由方法并将其注册到 HTTP 适配器。
   *
   * @param instanceWrapper - 实例包装器
   * @param moduleKey - 模块名称
   * @param httpAdapterRef - HTTP 适配器引用
   * @param host - 主机过滤器
   * @param routePathMetadata - 路由路径元数据
   */
  public explore<T extends HttpServer = any>(
    instanceWrapper: InstanceWrapper,
    moduleKey: string,
    httpAdapterRef: T,
    host: string | RegExp | Array<string | RegExp>,
    routePathMetadata: RoutePathMetadata,
  ) {
    const { instance } = instanceWrapper;

    /**
     * 扫描控制器的所有路由路径
     */
    const routerPaths = this.pathsExplorer.scanForPaths(instance);

    /**
     * 将路由注册到路由代理
     */
    this.applyPathsToRouterProxy(
      httpAdapterRef,
      routerPaths,
      instanceWrapper,
      moduleKey,
      routePathMetadata,
      host,
    );
  }

  /**
   * 提取控制器的路由路径
   *
   * 从控制器类的元数据中提取 @Controller() 装饰器定义的路径。
   *
   * @param metatype - 控制器类
   * @returns 路径数组
   */
  public extractRouterPath(metatype: Type<Controller>): string[] {
    const path = Reflect.getMetadata(PATH_METADATA, metatype);

    if (isUndefined(path)) {
      throw new UnknownRequestMappingException(metatype);
    }

    if (Array.isArray(path)) {
      return path.map(p => addLeadingSlash(p));
    }

    return [addLeadingSlash(path)];
  }

  /**
   * 将路由路径应用到路由代理
   *
   * 遍历所有路由定义，将每个路由注册到 HTTP 适配器。
   *
   * @param router - HTTP 适配器
   * @param routeDefinitions - 路由定义数组
   * @param instanceWrapper - 实例包装器
   * @param moduleKey - 模块名称
   * @param routePathMetadata - 路由路径元数据
   * @param host - 主机过滤器
   */
  public applyPathsToRouterProxy<T extends HttpServer>(
    router: T,
    routeDefinitions: RouteDefinition[],
    instanceWrapper: InstanceWrapper,
    moduleKey: string,
    routePathMetadata: RoutePathMetadata,
    host: string | RegExp | Array<string | RegExp>,
  ) {
    (routeDefinitions || []).forEach(routeDefinition => {
      const { version: methodVersion } = routeDefinition;
      routePathMetadata.methodVersion = methodVersion;

      this.applyCallbackToRouter(
        router,
        routeDefinition,
        instanceWrapper,
        moduleKey,
        routePathMetadata,
        host,
      );
    });
  }

  /**
   * 将回调函数应用到路由器
   *
   * 创建路由处理代理并注册到 HTTP 适配器。
   *
   * @param router - HTTP 适配器
   * @param routeDefinition - 路由定义
   * @param instanceWrapper - 实例包装器
   * @param moduleKey - 模块名称
   * @param routePathMetadata - 路由路径元数据
   * @param host - 主机过滤器
   */
  private applyCallbackToRouter<T extends HttpServer>(
    router: T,
    routeDefinition: RouteDefinition,
    instanceWrapper: InstanceWrapper,
    moduleKey: string,
    routePathMetadata: RoutePathMetadata,
    host: string | RegExp | Array<string | RegExp>,
  ) {
    const {
      path: paths,
      requestMethod,
      targetCallback,
      methodName,
    } = routeDefinition;

    const { instance } = instanceWrapper;

    /**
     * 获取 HTTP 适配器对应的路由方法
     */
    const routerMethodRef = this.routerMethodFactory
      .get(router, requestMethod)
      .bind(router);

    /**
     * 检查是否为请求作用域
     */
    const isRequestScoped = !instanceWrapper.isDependencyTreeStatic();

    /**
     * 根据作用域类型创建不同的代理
     */
    const proxy = isRequestScoped
      ? this.createRequestScopedHandler(
          instanceWrapper,
          requestMethod,
          this.container.getModuleByKey(moduleKey)!,
          moduleKey,
          methodName,
        )
      : this.createCallbackProxy(
          instance,
          targetCallback,
          methodName,
          moduleKey,
          requestMethod,
        );

    /**
     * 检查是否启用版本控制
     */
    const isVersioned =
      (routePathMetadata.methodVersion ||
        routePathMetadata.controllerVersion) &&
      routePathMetadata.versioningOptions;

    let routeHandler = this.applyHostFilter(host, proxy);

    paths.forEach(path => {
      /**
       * 应用版本过滤（非 URI 版本控制时）
       */
      if (
        isVersioned &&
        routePathMetadata.versioningOptions!.type !== VersioningType.URI
      ) {
        routeHandler = this.applyVersionFilter(
          router,
          routePathMetadata,
          routeHandler,
        );
      }

      routePathMetadata.methodPath = path;

      /**
       * 创建完整的路由路径
       */
      const pathsToRegister = this.routePathFactory.create(
        routePathMetadata,
        requestMethod,
      );

      pathsToRegister.forEach(path => {
        /**
         * 创建入口点定义（用于调试和检查）
         */
        const entrypointDefinition: Entrypoint<HttpEntrypointMetadata> = {
          type: 'http-endpoint',
          methodName,
          className: instanceWrapper.name,
          classNodeId: instanceWrapper.id,
          metadata: {
            key: path,
            path,
            requestMethod: RequestMethod[
              requestMethod
            ] as keyof typeof RequestMethod,
            methodVersion: routePathMetadata.methodVersion,
            controllerVersion: routePathMetadata.controllerVersion,
          },
        };

        /**
         * 复制元数据到路由处理器
         */
        this.copyMetadataToCallback(targetCallback, routeHandler);

        /**
         * 规范化路径
         */
        const normalizedPath = router.normalizePath
          ? router.normalizePath(path)
          : path;

        /**
         * 获取路由触发回调
         */
        const httpAdapter = this.container.getHttpAdapterRef();
        const onRouteTriggered = httpAdapter.getOnRouteTriggered?.();

        /**
         * 注册路由到 HTTP 适配器
         */
        if (onRouteTriggered) {
          routerMethodRef(normalizedPath, (...args: unknown[]) => {
            onRouteTriggered(requestMethod, path);
            return routeHandler(...args);
          });
        } else {
          routerMethodRef(normalizedPath, routeHandler);
        }

        /**
         * 将入口点定义插入图检查器
         */
        this.graphInspector.insertEntrypointDefinition<HttpEntrypointMetadata>(
          entrypointDefinition,
          instanceWrapper.id,
        );
      });

      /**
       * 生成用于日志的路径
       */
      const pathsToLog = this.routePathFactory.create(
        {
          ...routePathMetadata,
          versioningOptions: undefined,
        },
        requestMethod,
      );

      /**
       * 打印路由注册日志
       */
      pathsToLog.forEach(path => {
        if (isVersioned) {
          const version = this.routePathFactory.getVersion(routePathMetadata);
          this.logger.log(
            VERSIONED_ROUTE_MAPPED_MESSAGE(path, requestMethod, version!),
          );
        } else {
          this.logger.log(ROUTE_MAPPED_MESSAGE(path, requestMethod));
        }
      });
    });
  }

  /**
   * 应用主机过滤器
   *
   * 创建主机过滤包装器，只有匹配主机的请求才会被处理。
   *
   * @param host - 主机配置
   * @param handler - 原始处理器
   * @returns 包装后的处理器
   */
  private applyHostFilter(
    host: string | RegExp | Array<string | RegExp>,
    handler: Function,
  ) {
    if (!host) {
      return handler;
    }

    const httpAdapterRef = this.container.getHttpAdapterRef();
    const hosts = Array.isArray(host) ? host : [host];

    /**
     * 将主机配置转换为正则表达式
     */
    const hostRegExps = hosts.map((host: string | RegExp) => {
      if (typeof host === 'string') {
        try {
          return pathToRegexp(host);
        } catch (e) {
          if (e instanceof TypeError) {
            this.logger.error(
              `不支持的主机 "${host}" 语法。在过去的版本中，?、* 和 + 用于表示可选或重复的路径参数。最新版本的 "path-to-regexp" 现在要求使用命名参数。更多信息请参阅迁移指南。`,
            );
          }
          throw e;
        }
      }
      return { regexp: host, keys: [] };
    });

    const unsupportedFilteringErrorMessage = Array.isArray(host)
      ? `HTTP 适配器不支持主机过滤: ["${host.join('", "')}"]`
      : `HTTP 适配器不支持主机过滤: "${host}"`;

    /**
     * 返回主机过滤包装器
     */
    return <TRequest extends Record<string, any> = any, TResponse = any>(
      req: TRequest,
      res: TResponse,
      next: () => void,
    ) => {
      (req as Record<string, any>).hosts = {};
      const hostname = httpAdapterRef.getRequestHostname(req) || '';

      for (const exp of hostRegExps) {
        const match = hostname.match(exp.regexp);
        if (match) {
          /**
           * 提取主机参数
           */
          if (exp.keys.length > 0) {
            exp.keys.forEach((key, i) => (req.hosts[key.name] = match[i + 1]));
          } else if (exp.regexp && match.groups) {
            for (const groupName in match.groups) {
              req.hosts[groupName] = match.groups[groupName];
            }
          }
          return handler(req, res, next);
        }
      }

      if (!next) {
        throw new InternalServerErrorException(
          unsupportedFilteringErrorMessage,
        );
      }
      return next();
    };
  }

  /**
   * 应用版本过滤器
   *
   * 创建版本过滤包装器，只有匹配版本的请求才会被处理。
   *
   * @param router - HTTP 适配器
   * @param routePathMetadata - 路由路径元数据
   * @param handler - 原始处理器
   * @returns 包装后的处理器
   */
  private applyVersionFilter<T extends HttpServer>(
    router: T,
    routePathMetadata: RoutePathMetadata,
    handler: Function,
  ) {
    const version = this.routePathFactory.getVersion(routePathMetadata)!;
    return router.applyVersionFilter(
      handler,
      version,
      routePathMetadata.versioningOptions!,
    );
  }

  /**
   * 创建回调代理
   *
   * 为单例作用域的控制器方法创建执行代理。
   *
   * @param instance - 控制器实例
   * @param callback - 路由处理回调
   * @param methodName - 方法名称
   * @param moduleRef - 模块引用
   * @param requestMethod - HTTP 请求方法
   * @param contextId - 上下文 ID
   * @param inquirerId - 查询者 ID
   * @returns 路由代理
   */
  private createCallbackProxy(
    instance: Controller,
    callback: RouterProxyCallback,
    methodName: string,
    moduleRef: string,
    requestMethod: RequestMethod,
    contextId = STATIC_CONTEXT,
    inquirerId?: string,
  ) {
    /**
     * 创建执行上下文
     */
    const executionContext = this.executionContextCreator.create(
      instance,
      callback,
      methodName,
      moduleRef,
      requestMethod,
      contextId,
      inquirerId,
    );

    /**
     * 创建异常过滤器
     */
    const exceptionFilter = this.exceptionsFilter.create(
      instance,
      callback,
      moduleRef,
      contextId,
      inquirerId,
    );

    /**
     * 返回路由代理
     */
    return this.routerProxy.createProxy(executionContext, exceptionFilter);
  }

  /**
   * 创建请求作用域处理器
   *
   * 为请求作用域的控制器创建处理器。
   * 每个请求都会创建新的控制器实例。
   *
   * @param instanceWrapper - 实例包装器
   * @param requestMethod - HTTP 请求方法
   * @param moduleRef - 模块引用
   * @param moduleKey - 模块名称
   * @param methodName - 方法名称
   * @returns 请求作用域处理器
   */
  public createRequestScopedHandler(
    instanceWrapper: InstanceWrapper,
    requestMethod: RequestMethod,
    moduleRef: Module,
    moduleKey: string,
    methodName: string,
  ) {
    const { instance } = instanceWrapper;
    const collection = moduleRef.controllers;
    const isTreeDurable = instanceWrapper.isDependencyTreeDurable();

    return async <TRequest extends Record<any, any>, TResponse>(
      req: TRequest,
      res: TResponse,
      next: () => void,
    ) => {
      try {
        /**
         * 获取或创建请求上下文 ID
         */
        const contextId = this.getContextId(req, isTreeDurable);

        /**
         * 加载请求作用域的控制器实例
         */
        const contextInstance = await this.injector.loadPerContext(
          instance,
          moduleRef,
          collection,
          contextId,
        );

        /**
         * 创建并执行回调代理
         */
        await this.createCallbackProxy(
          contextInstance,
          contextInstance[methodName],
          methodName,
          moduleKey,
          requestMethod,
          contextId,
          instanceWrapper.id,
        )(req, res, next);
      } catch (err) {
        /**
         * 处理异常
         */
        let exceptionFilter = this.exceptionFiltersCache.get(
          instance[methodName],
        );

        if (!exceptionFilter) {
          exceptionFilter = this.exceptionsFilter.create(
            instance,
            instance[methodName],
            moduleKey,
          );
          this.exceptionFiltersCache.set(instance[methodName], exceptionFilter);
        }

        const host = new ExecutionContextHost([req, res, next]);
        exceptionFilter.next(err, host);
      }
    };
  }

  /**
   * 获取请求上下文 ID
   *
   * 从请求对象获取或创建上下文 ID，用于请求作用域实例管理。
   *
   * @param request - 请求对象
   * @param isTreeDurable - 是否为持久树
   * @returns 上下文 ID
   */
  private getContextId<T extends Record<any, unknown> = any>(
    request: T,
    isTreeDurable: boolean,
  ): ContextId {
    const contextId = ContextIdFactory.getByRequest(request);

    if (!request[REQUEST_CONTEXT_ID as any]) {
      /**
       * 将上下文 ID 附加到请求对象
       */
      Object.defineProperty(request, REQUEST_CONTEXT_ID, {
        value: contextId,
        enumerable: false,
        writable: false,
        configurable: false,
      });

      /**
       * 注册请求提供者
       */
      const requestProviderValue = isTreeDurable
        ? contextId.payload
        : Object.assign(request, contextId.payload);
      this.container.registerRequestProvider(requestProviderValue, contextId);
    }

    return contextId;
  }

  /**
   * 复制元数据到回调函数
   *
   * 将原始回调函数的元数据复制到目标回调函数。
   *
   * @param originalCallback - 原始回调函数
   * @param targetCallback - 目标回调函数
   */
  private copyMetadataToCallback(
    originalCallback: RouterProxyCallback,
    targetCallback: Function,
  ) {
    for (const key of Reflect.getMetadataKeys(originalCallback)) {
      Reflect.defineMetadata(
        key,
        Reflect.getMetadata(key, originalCallback),
        targetCallback,
      );
    }
  }
}
