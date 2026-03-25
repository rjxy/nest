/**
 * 路由解析器
 *
 * 本文件实现了路由解析器，是 NestJS 路由系统的入口点。
 * 负责遍历所有模块，提取控制器，并将路由注册到 HTTP 适配器。
 *
 * @module router/routes-resolver
 *
 * 主要职责：
 * 1. 遍历应用中所有模块的控制器
 * 2. 将路由注册到底层 HTTP 框架
 * 3. 注册 404 未找到处理器
 * 4. 注册全局异常处理器
 */

import {
  BadRequestException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import {
  HOST_METADATA,
  MODULE_PATH,
  VERSION_METADATA,
} from '@nestjs/common/constants';
import {
  Controller,
  HttpServer,
  Type,
  VersionValue,
} from '@nestjs/common/interfaces';
import { Logger } from '@nestjs/common/services/logger.service';
import { ApplicationConfig } from '../application-config';
import {
  CONTROLLER_MAPPING_MESSAGE,
  VERSIONED_CONTROLLER_MAPPING_MESSAGE,
} from '../helpers/messages';
import { NestContainer } from '../injector/container';
import { Injector } from '../injector/injector';
import { InstanceWrapper } from '../injector/instance-wrapper';
import { GraphInspector } from '../inspector/graph-inspector';
import { MetadataScanner } from '../metadata-scanner';
import { Resolver } from './interfaces/resolver.interface';
import { RoutePathMetadata } from './interfaces/route-path-metadata.interface';
import { RoutePathFactory } from './route-path-factory';
import { RouterExceptionFilters } from './router-exception-filters';
import { RouterExplorer } from './router-explorer';
import { RouterProxy } from './router-proxy';

/**
 * 路由解析器类
 *
 * 实现 Resolver 接口，负责解析和注册应用中所有的路由。
 *
 * @class RoutesResolver
 * @implements {Resolver}
 */
export class RoutesResolver implements Resolver {
  /**
   * 日志记录器
   */
  private readonly logger = new Logger(RoutesResolver.name, {
    timestamp: true,
  });

  /**
   * 路由代理
   */
  private readonly routerProxy = new RouterProxy();

  /**
   * 路由路径工厂
   */
  private readonly routePathFactory: RoutePathFactory;

  /**
   * 路由异常过滤器
   */
  private readonly routerExceptionsFilter: RouterExceptionFilters;

  /**
   * 路由探索器
   */
  private readonly routerExplorer: RouterExplorer;

  /**
   * 构造函数
   *
   * @param container - NestJS 容器
   * @param applicationConfig - 应用配置
   * @param injector - 注入器
   * @param graphInspector - 图检查器
   */
  constructor(
    private readonly container: NestContainer,
    private readonly applicationConfig: ApplicationConfig,
    private readonly injector: Injector,
    graphInspector: GraphInspector,
  ) {
    const httpAdapterRef = container.getHttpAdapterRef();

    /**
     * 初始化路由异常过滤器
     */
    this.routerExceptionsFilter = new RouterExceptionFilters(
      container,
      applicationConfig,
      httpAdapterRef,
    );

    /**
     * 初始化路由路径工厂
     */
    this.routePathFactory = new RoutePathFactory(this.applicationConfig);

    /**
     * 初始化路由探索器
     */
    const metadataScanner = new MetadataScanner();
    this.routerExplorer = new RouterExplorer(
      metadataScanner,
      this.container,
      this.injector,
      this.routerProxy,
      this.routerExceptionsFilter,
      this.applicationConfig,
      this.routePathFactory,
      graphInspector,
    );
  }

  /**
   * 解析并注册所有路由
   *
   * 遍历所有模块的控制器，将路由注册到 HTTP 适配器。
   *
   * @param applicationRef - HTTP 适配器引用
   * @param globalPrefix - 全局路由前缀
   */
  public resolve<T extends HttpServer>(
    applicationRef: T,
    globalPrefix: string,
  ) {
    const modules = this.container.getModules();

    /**
     * 遍历所有模块
     */
    modules.forEach(({ controllers, metatype }, moduleName) => {
      /**
       * 获取模块路径元数据
       */
      const modulePath = this.getModulePathMetadata(metatype)!;

      /**
       * 注册模块内的所有路由
       */
      this.registerRouters(
        controllers,
        moduleName,
        globalPrefix,
        modulePath,
        applicationRef,
      );
    });
  }

  /**
   * 注册路由
   *
   * 将控制器集合中的所有路由注册到 HTTP 适配器。
   *
   * @param routes - 控制器映射
   * @param moduleName - 模块名称
   * @param globalPrefix - 全局前缀
   * @param modulePath - 模块路径
   * @param applicationRef - HTTP 适配器引用
   */
  public registerRouters(
    routes: Map<string | symbol | Function, InstanceWrapper<Controller>>,
    moduleName: string,
    globalPrefix: string,
    modulePath: string,
    applicationRef: HttpServer,
  ) {
    routes.forEach(instanceWrapper => {
      const { metatype } = instanceWrapper;

      /**
       * 获取主机元数据
       */
      const host = this.getHostMetadata(metatype!);

      /**
       * 提取控制器路径
       */
      const routerPaths = this.routerExplorer.extractRouterPath(
        metatype as Type<any>,
      );

      /**
       * 获取控制器版本
       */
      const controllerVersion = this.getVersionMetadata(metatype!);
      const controllerName = metatype!.name;

      routerPaths.forEach(path => {
        /**
         * 生成用于日志的路径
         */
        const pathsToLog = this.routePathFactory.create({
          ctrlPath: path,
          modulePath,
          globalPrefix,
        });

        /**
         * 打印控制器映射日志
         */
        if (!controllerVersion) {
          pathsToLog.forEach(path => {
            const logMessage = CONTROLLER_MAPPING_MESSAGE(controllerName, path);
            this.logger.log(logMessage);
          });
        } else {
          pathsToLog.forEach(path => {
            const logMessage = VERSIONED_CONTROLLER_MAPPING_MESSAGE(
              controllerName,
              path,
              controllerVersion,
            );
            this.logger.log(logMessage);
          });
        }

        /**
         * 构建路由路径元数据
         */
        const versioningOptions = this.applicationConfig.getVersioning();
        const routePathMetadata: RoutePathMetadata = {
          ctrlPath: path,
          modulePath,
          globalPrefix,
          controllerVersion,
          versioningOptions,
        };

        /**
         * 探索并注册路由
         */
        this.routerExplorer.explore(
          instanceWrapper,
          moduleName,
          applicationRef,
          host!,
          routePathMetadata,
        );
      });
    });
  }

  /**
   * 注册 404 未找到处理器
   *
   * 当请求的路由不存在时，返回 404 响应。
   */
  public registerNotFoundHandler() {
    const applicationRef = this.container.getHttpAdapterRef();

    /**
     * 创建 404 回调函数
     */
    const callback = <TRequest, TResponse>(req: TRequest, res: TResponse) => {
      const method = applicationRef.getRequestMethod(req);
      const url = applicationRef.getRequestUrl(req);
      throw new NotFoundException(`Cannot ${method} ${url}`);
    };

    /**
     * 创建异常处理器
     */
    const handler = this.routerExceptionsFilter.create({}, callback, undefined);

    /**
     * 创建代理并注册
     */
    const proxy = this.routerProxy.createProxy(callback, handler);
    applicationRef.setNotFoundHandler &&
      applicationRef.setNotFoundHandler(
        proxy,
        this.applicationConfig.getGlobalPrefix(),
      );
  }

  /**
   * 注册全局异常处理器
   *
   * 捕获底层框架（Express/Fastify）的异常，转换为 NestJS 异常格式。
   */
  public registerExceptionHandler() {
    /**
     * 创建异常转换回调
     */
    const callback = <TError, TRequest, TResponse>(
      err: TError,
      req: TRequest,
      res: TResponse,
      next: Function,
    ) => {
      throw this.mapExternalException(err);
    };

    /**
     * 创建异常处理器
     */
    const handler = this.routerExceptionsFilter.create(
      {},
      callback as any,
      undefined,
    );

    /**
     * 创建异常层代理并注册
     */
    const proxy = this.routerProxy.createExceptionLayerProxy(callback, handler);
    const applicationRef = this.container.getHttpAdapterRef();
    applicationRef.setErrorHandler &&
      applicationRef.setErrorHandler(
        proxy,
        this.applicationConfig.getGlobalPrefix(),
      );
  }

  /**
   * 映射外部异常
   *
   * 将底层框架的异常转换为 NestJS 异常格式。
   *
   * @param err - 原始异常
   * @returns 转换后的异常
   */
  public mapExternalException(err: any) {
    switch (true) {
      /**
       * SyntaxError: Express body-parser 解析无效 JSON 时抛出
       * URIError: Express 解析无效百分比编码的路径参数时抛出
       */
      case err instanceof SyntaxError || err instanceof URIError:
        return new BadRequestException(err.message);

      /**
       * Fastify HTTP 错误
       */
      case this.isHttpFastifyError(err):
        return new HttpException(err.message, err.statusCode);

      default:
        return err;
    }
  }

  /**
   * 检查是否为 Fastify HTTP 错误
   *
   * @param error - 错误对象
   * @returns 是否为 Fastify HTTP 错误
   */
  private isHttpFastifyError(
    error: any,
  ): error is Error & { statusCode: number } {
    return (
      error.statusCode !== undefined &&
      error instanceof Error &&
      error.name === 'FastifyError'
    );
  }

  /**
   * 获取模块路径元数据
   *
   * 从模块类获取通过 RouterModule 配置的路径前缀。
   *
   * @param metatype - 模块类
   * @returns 模块路径
   */
  private getModulePathMetadata(metatype: Type<unknown>): string | undefined {
    const modulesContainer = this.container.getModules();

    /**
     * 优先使用应用级别的模块路径
     */
    const modulePath = Reflect.getMetadata(
      MODULE_PATH + modulesContainer.applicationId,
      metatype,
    );

    return modulePath ?? Reflect.getMetadata(MODULE_PATH, metatype);
  }

  /**
   * 获取主机元数据
   *
   * 从控制器类获取 @Controller({ host: '...' }) 配置的主机。
   *
   * @param metatype - 控制器类
   * @returns 主机配置
   */
  private getHostMetadata(
    metatype: Type<unknown> | Function,
  ): string | string[] | undefined {
    return Reflect.getMetadata(HOST_METADATA, metatype);
  }

  /**
   * 获取版本元数据
   *
   * 从控制器类获取 API 版本配置。
   *
   * @param metatype - 控制器类
   * @returns 版本值
   */
  private getVersionMetadata(
    metatype: Type<unknown> | Function,
  ): VersionValue | undefined {
    const versioningConfig = this.applicationConfig.getVersioning();
    if (versioningConfig) {
      return (
        Reflect.getMetadata(VERSION_METADATA, metatype) ??
        versioningConfig.defaultVersion
      );
    }
  }
}
