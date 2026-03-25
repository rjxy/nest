/**
 * 中间件模块核心类
 *
 * MiddlewareModule 是 NestJS 中间件系统的核心协调器，负责：
 * - 注册和解析中间件配置
 * - 将中间件绑定到对应的路由
 * - 处理中间件的依赖注入和作用域
 * - 管理中间件的异常过滤
 *
 * 中间件执行流程：
 * ```
 * 请求进入 → 全局中间件 → 模块中间件 → 路由守卫 → 拦截器 → 管道 → 控制器处理程序
 * ```
 *
 * 核心概念：
 * - 静态中间件：依赖树完全静态，可以复用同一个实例
 * - 请求作用域中间件：每个请求创建新实例
 * - 持久中间件：跨请求保持状态
 *
 * 使用示例：
 * ```typescript
 * // NestJS 内部使用，开发者通常不直接使用此类
 * // 中间件通过模块的 configure 方法配置
 *
 * @Module({})
 * export class AppModule implements NestModule {
 *   configure(consumer: MiddlewareConsumer) {
 *     consumer
 *       .apply(LoggerMiddleware)
 *       .forRoutes('*');
 *   }
 * }
 * ```
 *
 * @module middleware/middleware-module
 */

import { HttpServer, InjectionToken, Logger } from '@nestjs/common';
import { RequestMethod } from '@nestjs/common/enums/request-method.enum';
import {
  MiddlewareConfiguration,
  NestMiddleware,
  RouteInfo,
} from '@nestjs/common/interfaces/middleware';
import { NestApplicationContextOptions } from '@nestjs/common/interfaces/nest-application-context-options.interface';
import { isUndefined } from '@nestjs/common/utils/shared.utils';
import { ApplicationConfig } from '../application-config';
import { InvalidMiddlewareException } from '../errors/exceptions/invalid-middleware.exception';
import { RuntimeException } from '../errors/exceptions/runtime.exception';
import { ContextIdFactory } from '../helpers/context-id-factory';
import { ExecutionContextHost } from '../helpers/execution-context-host';
import { STATIC_CONTEXT } from '../injector/constants';
import { NestContainer } from '../injector/container';
import { Injector } from '../injector/injector';
import { ContextId, InstanceWrapper } from '../injector/instance-wrapper';
import { Module } from '../injector/module';
import { GraphInspector } from '../inspector/graph-inspector';
import {
  Entrypoint,
  MiddlewareEntrypointMetadata,
} from '../inspector/interfaces/entrypoint.interface';
import { REQUEST_CONTEXT_ID } from '../router/request/request-constants';
import { RouterExceptionFilters } from '../router/router-exception-filters';
import { RouterProxy } from '../router/router-proxy';
import { isRequestMethodAll } from '../router/utils';
import { MiddlewareBuilder } from './builder';
import { MiddlewareContainer } from './container';
import { MiddlewareResolver } from './resolver';
import { RouteInfoPathExtractor } from './route-info-path-extractor';
import { RoutesMapper } from './routes-mapper';

/**
 * 中间件模块类
 *
 * 负责整个中间件系统的生命周期管理，包括：
 * - 注册阶段：收集所有模块的中间件配置
 * - 解析阶段：解析中间件的依赖关系
 * - 绑定阶段：将中间件绑定到 HTTP 路由
 *
 * 泛型参数：
 * @template TAppOptions - 应用配置选项类型
 *
 * @example
 * ```typescript
 * // 中间件的完整配置示例
 *
 * // 1. 定义中间件
 * @Injectable()
 * export class LoggerMiddleware implements NestMiddleware {
 *   use(req: Request, res: Response, next: NextFunction) {
 *     console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
 *     next();
 *   }
 * }
 *
 * // 2. 在模块中配置
 * @Module({
 *   providers: [LoggerMiddleware],
 * })
 * export class AppModule implements NestModule {
 *   configure(consumer: MiddlewareConsumer) {
 *     consumer
 *       .apply(LoggerMiddleware)
 *       .exclude({ path: 'health', method: RequestMethod.GET })
 *       .forRoutes('*');
 *   }
 * }
 *
 * // 3. 使用函数式中间件
 * export function corsMiddleware(req, res, next) {
 *   res.header('Access-Control-Allow-Origin', '*');
 *   next();
 * }
 *
 * // 4. 请求作用域中间件
 * @Injectable({ scope: Scope.REQUEST })
 * export class RequestScopedMiddleware implements NestMiddleware {
 *   constructor(private readonly userService: UserService) {}
 *
 *   use(req: Request, res: Response, next: NextFunction) {
 *     // 每个请求都会创建新实例
 *     next();
 *   }
 * }
 * ```
 */
export class MiddlewareModule<
  TAppOptions extends NestApplicationContextOptions =
    NestApplicationContextOptions,
> {
  /**
   * 路由代理，用于创建中间件的代理函数
   */
  private readonly routerProxy = new RouterProxy();

  /**
   * 异常过滤器缓存，避免重复创建
   */
  private readonly exceptionFiltersCache = new WeakMap();

  /**
   * 日志记录器
   */
  private readonly logger = new Logger(MiddlewareModule.name);

  /**
   * 依赖注入器
   */
  private injector: Injector;

  /**
   * 路由异常过滤器
   */
  private routerExceptionFilter: RouterExceptionFilters;

  /**
   * 路由映射器
   */
  private routesMapper: RoutesMapper;

  /**
   * 中间件解析器
   */
  private resolver: MiddlewareResolver;

  /**
   * Nest 容器
   */
  private container: NestContainer;

  /**
   * HTTP 适配器
   */
  private httpAdapter: HttpServer;

  /**
   * 图形检查器（用于依赖关系可视化）
   */
  private graphInspector: GraphInspector;

  /**
   * 应用选项
   */
  private appOptions: TAppOptions;

  /**
   * 路由信息路径提取器
   */
  private routeInfoPathExtractor: RouteInfoPathExtractor;

  /**
   * 注册中间件模块
   *
   * 这是中间件系统的初始化入口，执行以下操作：
   * 1. 初始化各种辅助组件
   * 2. 遍历所有模块并加载中间件配置
   * 3. 解析中间件实例
   *
   * @param middlewareContainer - 中间件容器
   * @param container - Nest 容器
   * @param config - 应用配置
   * @param injector - 依赖注入器
   * @param httpAdapter - HTTP 适配器
   * @param graphInspector - 图形检查器
   * @param options - 应用选项
   *
   * @example
   * ```typescript
   * // NestJS 内部调用示例
   * await middlewareModule.register(
   *   middlewareContainer,
   *   container,
   *   applicationConfig,
   *   injector,
   *   httpAdapter,
   *   graphInspector,
   *   appOptions
   * );
   * ```
   */
  public async register(
    middlewareContainer: MiddlewareContainer,
    container: NestContainer,
    config: ApplicationConfig,
    injector: Injector,
    httpAdapter: HttpServer,
    graphInspector: GraphInspector,
    options: TAppOptions,
  ) {
    this.appOptions = options;

    const appRef = container.getHttpAdapterRef();
    this.routerExceptionFilter = new RouterExceptionFilters(
      container,
      config,
      appRef,
    );
    this.routesMapper = new RoutesMapper(container, config);
    this.resolver = new MiddlewareResolver(middlewareContainer, injector);
    this.routeInfoPathExtractor = new RouteInfoPathExtractor(config);
    this.injector = injector;
    this.container = container;
    this.httpAdapter = httpAdapter;
    this.graphInspector = graphInspector;

    const modules = container.getModules();
    await this.resolveMiddleware(middlewareContainer, modules);
  }

  /**
   * 解析所有模块的中间件
   *
   * 遍历所有模块，加载中间件配置并解析实例。
   * 使用 Promise.all 并行处理以提高性能。
   *
   * @param middlewareContainer - 中间件容器
   * @param modules - 模块映射表
   */
  public async resolveMiddleware(
    middlewareContainer: MiddlewareContainer,
    modules: Map<string, Module>,
  ) {
    const moduleEntries = [...modules.entries()];

    /**
     * 加载单个模块的中间件配置
     */
    const loadMiddlewareConfiguration = async ([moduleName, moduleRef]: [
      string,
      Module,
    ]) => {
      await this.loadConfiguration(middlewareContainer, moduleRef, moduleName);
      await this.resolver.resolveInstances(moduleRef, moduleName);
    };

    await Promise.all(moduleEntries.map(loadMiddlewareConfiguration));
  }

  /**
   * 加载模块的中间件配置
   *
   * 调用模块实例的 configure 方法来收集中间件配置。
   * 如果模块没有实现 configure 方法，则跳过。
   *
   * @param middlewareContainer - 中间件容器
   * @param moduleRef - 模块引用
   * @param moduleKey - 模块唯一标识
   *
   * @example
   * ```typescript
   * // 模块的 configure 方法会被调用
   * class AppModule implements NestModule {
   *   configure(consumer: MiddlewareConsumer) {
   *     consumer.apply(LoggerMiddleware).forRoutes('*');
   *   }
   * }
   * ```
   */
  public async loadConfiguration(
    middlewareContainer: MiddlewareContainer,
    moduleRef: Module,
    moduleKey: string,
  ) {
    const { instance } = moduleRef;
    if (!instance.configure) {
      return;
    }

    const middlewareBuilder = new MiddlewareBuilder(
      this.routesMapper,
      this.httpAdapter,
      this.routeInfoPathExtractor,
    );

    try {
      await instance.configure(middlewareBuilder);
    } catch (err) {
      if (!this.appOptions.preview) {
        throw err;
      }
      const warningMessage =
        `Warning! "${moduleRef.name}" module exposes a "configure" method that throws an exception in the preview mode` +
        ` (possibly due to missing dependencies). Note: you can ignore this message, just be aware that some of those conditional middlewares will not be reflected in your graph.`;
      this.logger.warn(warningMessage);
    }

    if (!(middlewareBuilder instanceof MiddlewareBuilder)) {
      return;
    }

    const config = middlewareBuilder.build();
    middlewareContainer.insertConfig(config, moduleKey);
  }

  /**
   * 注册中间件到 HTTP 服务器
   *
   * 将所有配置的中间件注册到底层 HTTP 服务器。
   * 中间件按模块距离排序，全局模块优先。
   *
   * @param middlewareContainer - 中间件容器
   * @param applicationRef - 应用引用
   */
  public async registerMiddleware(
    middlewareContainer: MiddlewareContainer,
    applicationRef: any,
  ) {
    const configs = middlewareContainer.getConfigurations();

    /**
     * 注册模块的所有中间件配置
     */
    const registerAllConfigs = async (
      moduleKey: string,
      middlewareConfig: MiddlewareConfiguration[],
    ) => {
      for (const config of middlewareConfig) {
        await this.registerMiddlewareConfig(
          middlewareContainer,
          config,
          moduleKey,
          applicationRef,
        );
      }
    };

    /**
     * 按模块距离排序
     * 全局模块（distance = MAX_VALUE）排在前面
     * 其他模块按距离升序排列
     */
    const entriesSortedByDistance = [...configs.entries()].sort(
      ([moduleA], [moduleB]) => {
        const moduleARef = this.container.getModuleByKey(moduleA)!;
        const moduleBRef = this.container.getModuleByKey(moduleB)!;
        const isModuleAGlobal = moduleARef.distance === Number.MAX_VALUE;
        const isModuleBGlobal = moduleBRef.distance === Number.MAX_VALUE;
        if (isModuleAGlobal && isModuleBGlobal) {
          return 0;
        }
        if (isModuleAGlobal) {
          return -1;
        }
        if (isModuleBGlobal) {
          return 1;
        }
        return moduleARef.distance - moduleBRef.distance;
      },
    );

    for (const [moduleRef, moduleConfigurations] of entriesSortedByDistance) {
      await registerAllConfigs(moduleRef, [...moduleConfigurations]);
    }
  }

  /**
   * 注册单个中间件配置
   *
   * 遍历配置中的所有路由，为每个路由注册中间件。
   *
   * @param middlewareContainer - 中间件容器
   * @param config - 中间件配置
   * @param moduleKey - 模块唯一标识
   * @param applicationRef - 应用引用
   */
  public async registerMiddlewareConfig(
    middlewareContainer: MiddlewareContainer,
    config: MiddlewareConfiguration,
    moduleKey: string,
    applicationRef: any,
  ) {
    const { forRoutes } = config;
    for (const routeInfo of forRoutes) {
      await this.registerRouteMiddleware(
        middlewareContainer,
        routeInfo as RouteInfo,
        config,
        moduleKey,
        applicationRef,
      );
    }
  }

  /**
   * 为特定路由注册中间件
   *
   * 将中间件绑定到指定的路由。处理以下内容：
   * - 获取中间件实例包装器
   * - 记录到图形检查器
   * - 绑定中间件处理程序
   *
   * @param middlewareContainer - 中间件容器
   * @param routeInfo - 路由信息
   * @param config - 中间件配置
   * @param moduleKey - 模块唯一标识
   * @param applicationRef - 应用引用
   */
  public async registerRouteMiddleware(
    middlewareContainer: MiddlewareContainer,
    routeInfo: RouteInfo,
    config: MiddlewareConfiguration,
    moduleKey: string,
    applicationRef: any,
  ) {
    const middlewareCollection = [].concat(config.middleware);
    const moduleRef = this.container.getModuleByKey(moduleKey)!;

    for (const metatype of middlewareCollection) {
      const collection = middlewareContainer.getMiddlewareCollection(moduleKey);
      const instanceWrapper = collection.get(metatype);

      if (isUndefined(instanceWrapper)) {
        throw new RuntimeException();
      }

      /**
       * 瞬态中间件不在此处注册
       * 它们会在每次请求时动态创建
       */
      if (instanceWrapper.isTransient) {
        return;
      }

      /**
       * 将中间件节点添加到依赖图
       */
      this.graphInspector.insertClassNode(
        moduleRef,
        instanceWrapper,
        'middleware',
      );

      /**
       * 创建中间件入口点定义
       * 用于依赖关系可视化和调试
       */
      const middlewareDefinition: Entrypoint<MiddlewareEntrypointMetadata> = {
        type: 'middleware',
        methodName: 'use',
        className: instanceWrapper.name,
        classNodeId: instanceWrapper.id,
        metadata: {
          key: routeInfo.path,
          path: routeInfo.path,
          requestMethod:
            (RequestMethod[routeInfo.method] as keyof typeof RequestMethod) ??
            'ALL',
          version: routeInfo.version,
        },
      };
      this.graphInspector.insertEntrypointDefinition(
        middlewareDefinition,
        instanceWrapper.id,
      );

      await this.bindHandler(
        instanceWrapper,
        applicationRef,
        routeInfo,
        moduleRef,
        collection,
      );
    }
  }

  /**
   * 绑定中间件处理程序
   *
   * 根据中间件的依赖树特性选择不同的绑定策略：
   * - 静态依赖树：复用同一个实例
   * - 非静态依赖树：每次请求动态创建实例
   *
   * @param wrapper - 中间件实例包装器
   * @param applicationRef - HTTP 服务器
   * @param routeInfo - 路由信息
   * @param moduleRef - 模块引用
   * @param collection - 中间件集合
   */
  private async bindHandler(
    wrapper: InstanceWrapper<NestMiddleware>,
    applicationRef: HttpServer,
    routeInfo: RouteInfo,
    moduleRef: Module,
    collection: Map<InjectionToken, InstanceWrapper>,
  ) {
    const { instance, metatype } = wrapper;

    /**
     * 验证中间件实现了 use 方法
     */
    if (isUndefined(instance?.use)) {
      throw new InvalidMiddlewareException(metatype!.name);
    }

    const isStatic = wrapper.isDependencyTreeStatic();

    /**
     * 静态中间件：直接创建代理并注册
     */
    if (isStatic) {
      const proxy = await this.createProxy(instance);
      return this.registerHandler(applicationRef, routeInfo, proxy);
    }

    const isTreeDurable = wrapper.isDependencyTreeDurable();

    /**
     * 非静态中间件：每次请求动态加载实例
     * 支持请求作用域和瞬态作用域
     */
    await this.registerHandler(
      applicationRef,
      routeInfo,
      async <TRequest, TResponse>(
        req: TRequest,
        res: TResponse,
        next: () => void,
      ) => {
        try {
          const contextId = this.getContextId(req, isTreeDurable);
          const contextInstance = await this.injector.loadPerContext(
            instance,
            moduleRef,
            collection,
            contextId,
          );
          const proxy = await this.createProxy<TRequest, TResponse>(
            contextInstance,
            contextId,
          );
          return proxy(req, res, next);
        } catch (err) {
          let exceptionsHandler = this.exceptionFiltersCache.get(instance.use);
          if (!exceptionsHandler) {
            exceptionsHandler = this.routerExceptionFilter.create(
              instance,
              instance.use,
              undefined,
            );
            this.exceptionFiltersCache.set(instance.use, exceptionsHandler);
          }
          const host = new ExecutionContextHost([req, res, next]);
          exceptionsHandler.next(err, host);
        }
      },
    );
  }

  /**
   * 创建中间件代理函数
   *
   * 包装中间件的 use 方法，添加异常处理功能。
   *
   * @template TRequest - 请求类型
   * @template TResponse - 响应类型
   * @param instance - 中间件实例
   * @param contextId - 上下文 ID（默认为静态上下文）
   * @returns 代理函数
   */
  private async createProxy<TRequest = unknown, TResponse = unknown>(
    instance: NestMiddleware,
    contextId = STATIC_CONTEXT,
  ): Promise<(req: TRequest, res: TResponse, next: () => void) => void> {
    const exceptionsHandler = this.routerExceptionFilter.create(
      instance,
      instance.use,
      undefined,
      contextId,
    );
    const middleware = instance.use.bind(instance);
    return this.routerProxy.createProxy(middleware, exceptionsHandler);
  }

  /**
   * 注册中间件处理程序到路由
   *
   * 将中间件代理函数注册到底层 HTTP 服务器的指定路由。
   * 对于非 ALL 方法的路由，会添加方法检查逻辑。
   *
   * @param applicationRef - HTTP 服务器
   * @param routeInfo - 路由信息
   * @param proxy - 中间件代理函数
   */
  private async registerHandler(
    applicationRef: HttpServer,
    routeInfo: RouteInfo,
    proxy: <TRequest, TResponse>(
      req: TRequest,
      res: TResponse,
      next: () => void,
    ) => void,
  ) {
    const { method } = routeInfo;
    const paths = this.routeInfoPathExtractor.extractPathsFrom(routeInfo);
    const isMethodAll = isRequestMethodAll(method);
    const requestMethod = RequestMethod[method];
    const router = await applicationRef.createMiddlewareFactory(method);

    /**
     * 根据 HTTP 方法创建中间件函数
     * - ALL：直接使用代理
     * - 特定方法：添加方法检查
     */
    const middlewareFunction = isMethodAll
      ? proxy
      : <TRequest, TResponse>(
          req: TRequest,
          res: TResponse,
          next: () => void,
        ) => {
          if (applicationRef.getRequestMethod?.(req) === requestMethod) {
            return proxy(req, res, next);
          }
          return next();
        };

    /**
     * 处理路径
     * 如果包含根路径，使用 '/'
     */
    const pathsToApplyMiddleware = [] as string[];
    paths.some(path => path.match(/^\/?$/))
      ? pathsToApplyMiddleware.push('/')
      : pathsToApplyMiddleware.push(...paths);

    /**
     * 为每个路径注册中间件
     */
    pathsToApplyMiddleware.forEach(path => router(path, middlewareFunction));
  }

  /**
   * 获取请求上下文 ID
   *
   * 为请求创建或获取唯一的上下文标识符。
   * 上下文 ID 用于请求作用域的依赖注入。
   *
   * @param request - 请求对象
   * @param isTreeDurable - 依赖树是否持久
   * @returns ContextId - 上下文标识符
   */
  private getContextId(request: unknown, isTreeDurable: boolean): ContextId {
    const contextId = ContextIdFactory.getByRequest(request as object);

    if (!request![REQUEST_CONTEXT_ID]) {
      /**
       * 将上下文 ID 绑定到请求对象
       * 使用 Object.defineProperty 确保不可枚举
       */
      Object.defineProperty(request, REQUEST_CONTEXT_ID, {
        value: contextId,
        enumerable: false,
        writable: false,
        configurable: false,
      });

      /**
       * 注册请求提供者
       * - 持久树：只注册 payload
       * - 非持久树：合并请求对象和 payload
       */
      const requestProviderValue = isTreeDurable
        ? contextId.payload
        : Object.assign(request as object, contextId.payload);
      this.container.registerRequestProvider(requestProviderValue, contextId);
    }

    return contextId;
  }
}
