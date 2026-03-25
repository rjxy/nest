/**
 * 路由映射器模块
 *
 * RoutesMapper 负责将各种形式的路由定义转换为标准的 RouteInfo 对象。
 * 它是中间件配置系统中的关键组件，处理从用户输入到内部表示的转换。
 *
 * 支持的路由定义形式：
 * - 字符串路径：'cats'、'/users/:id'
 * - 控制器类：CatsController
 * - RouteInfo 对象：{ path: 'cats', method: RequestMethod.GET }
 *
 * 核心功能：
 * - 解析控制器的路由元数据
 * - 处理模块路径前缀
 * - 处理版本控制配置
 * - 扫描控制器方法的路由定义
 *
 * @module middleware/routes-mapper
 */

import {
  MODULE_PATH,
  PATH_METADATA,
  VERSION_METADATA,
} from '@nestjs/common/constants';
import {
  RouteInfo,
  Type,
  VERSION_NEUTRAL,
  VersionValue,
} from '@nestjs/common/interfaces';
import {
  addLeadingSlash,
  isString,
  isUndefined,
} from '@nestjs/common/utils/shared.utils';
import { ApplicationConfig } from '../application-config';
import { NestContainer } from '../injector/container';
import { Module } from '../injector/module';
import { MetadataScanner } from '../metadata-scanner';
import { PathsExplorer, RouteDefinition } from '../router/paths-explorer';
import { targetModulesByContainer } from '../router/router-module';

/**
 * 路由映射器类
 *
 * 将用户定义的路由（字符串、控制器、RouteInfo）转换为标准化的 RouteInfo 数组。
 * 用于中间件的 forRoutes() 方法处理各种路由格式。
 *
 * @example
 * ```typescript
 * const mapper = new RoutesMapper(container, applicationConfig);
 *
 * // 字符串路径
 * mapper.mapRouteToRouteInfo('cats');
 * // → [{ path: '/cats', method: -1 }]
 *
 * // 控制器类
 * mapper.mapRouteToRouteInfo(CatsController);
 * // → [
 * //     { path: '/cats', method: RequestMethod.GET },
 * //     { path: '/cats/:id', method: RequestMethod.GET },
 * //     { path: '/cats', method: RequestMethod.POST }
 * //   ]
 *
 * // RouteInfo 对象
 * mapper.mapRouteToRouteInfo({ path: 'cats', method: RequestMethod.GET });
 * // → [{ path: '/cats', method: RequestMethod.GET }]
 * ```
 */
export class RoutesMapper {
  /**
   * 路径探索器，用于扫描控制器方法
   */
  private readonly pathsExplorer: PathsExplorer;

  /**
   * 构造函数
   *
   * @param container - Nest 容器，用于查找模块和控制器
   * @param applicationConfig - 应用配置，包含版本控制设置
   */
  constructor(
    private readonly container: NestContainer,
    private readonly applicationConfig: ApplicationConfig,
  ) {
    this.pathsExplorer = new PathsExplorer(new MetadataScanner());
  }

  /**
   * 将路由定义映射为 RouteInfo 数组
   *
   * 这是主要的公共方法，根据输入类型分派到对应的处理方法。
   *
   * @param controllerOrRoute - 路由定义，可以是：
   *   - 字符串路径
   *   - 控制器类
   *   - RouteInfo 对象
   * @returns RouteInfo[] - 标准化的路由信息数组
   *
   * @example
   * ```typescript
   * // 在中间件配置中使用
   * consumer
   *   .apply(LoggerMiddleware)
   *   .forRoutes(
   *     'cats',           // 字符串
   *     CatsController,   // 控制器
   *     { path: 'dogs', method: RequestMethod.GET }  // RouteInfo
   *   );
   *
   * // 每种形式都会被转换为 RouteInfo[]
   * ```
   */
  public mapRouteToRouteInfo(
    controllerOrRoute: Type<any> | RouteInfo | string,
  ): RouteInfo[] {
    /**
     * 处理字符串路径
     */
    if (isString(controllerOrRoute)) {
      return this.getRouteInfoFromPath(controllerOrRoute);
    }

    const routePathOrPaths = this.getRoutePath(controllerOrRoute);

    /**
     * 处理 RouteInfo 对象（没有 @Controller 装饰器的对象）
     */
    if (this.isRouteInfo(routePathOrPaths, controllerOrRoute)) {
      return this.getRouteInfoFromObject(controllerOrRoute);
    }

    /**
     * 处理控制器类
     */
    return this.getRouteInfoFromController(
      controllerOrRoute,
      routePathOrPaths!,
    );
  }

  /**
   * 从字符串路径创建 RouteInfo
   *
   * 字符串路径会被转换为匹配所有 HTTP 方法的路由。
   *
   * @param routePath - 路径字符串
   * @returns RouteInfo[] - 包含单个 RouteInfo 的数组
   *
   * @example
   * ```typescript
   * getRouteInfoFromPath('users');
   * // → [{ path: '/users', method: -1 }]
   * // method: -1 表示匹配所有 HTTP 方法
   * ```
   */
  private getRouteInfoFromPath(routePath: string): RouteInfo[] {
    const defaultRequestMethod = -1;
    return [
      {
        path: addLeadingSlash(routePath),
        method: defaultRequestMethod as any,
      },
    ];
  }

  /**
   * 从 RouteInfo 对象创建标准化的 RouteInfo
   *
   * 确保路径以斜杠开头，并保留版本信息。
   *
   * @param routeInfoObject - 原始 RouteInfo 对象
   * @returns RouteInfo[] - 标准化的 RouteInfo 数组
   *
   * @example
   * ```typescript
   * getRouteInfoFromObject({ path: 'users', method: RequestMethod.GET, version: '1' });
   * // → [{ path: '/users', method: 0, version: '1' }]
   * ```
   */
  private getRouteInfoFromObject(routeInfoObject: RouteInfo): RouteInfo[] {
    const routeInfo: RouteInfo = {
      path: addLeadingSlash(routeInfoObject.path),
      method: routeInfoObject.method,
    };

    if (routeInfoObject.version) {
      routeInfo.version = routeInfoObject.version;
    }
    return [routeInfo];
  }

  /**
   * 从控制器类提取 RouteInfo
   *
   * 扫描控制器的所有路由处理方法，提取路径和方法信息。
   * 考虑控制器前缀、模块路径和版本控制。
   *
   * @param controller - 控制器类
   * @param routePath - 控制器的基础路径（@Controller 装饰器的值）
   * @returns RouteInfo[] - 控制器所有路由的 RouteInfo 数组
   *
   * @example
   * ```typescript
   * @Controller('cats')
   * class CatsController {
   *   @Get()
   *   findAll() {}
   *
   *   @Get(':id')
   *   findOne() {}
   *
   *   @Post()
   *   create() {}
   * }
   *
   * getRouteInfoFromController(CatsController, 'cats');
   * // → [
   * //     { path: '/cats', method: RequestMethod.GET },
   * //     { path: '/cats/:id', method: RequestMethod.GET },
   * //     { path: '/cats', method: RequestMethod.POST }
   * //   ]
   * ```
   */
  private getRouteInfoFromController(
    controller: Type<any>,
    routePath: string,
  ): RouteInfo[] {
    /**
     * 扫描控制器的所有路由方法
     */
    const controllerPaths = this.pathsExplorer.scanForPaths(
      Object.create(controller),
      controller.prototype,
    );

    /**
     * 获取控制器级别的版本元数据
     */
    const controllerVersion = this.getVersionMetadata(controller);
    const versioningConfig = this.applicationConfig.getVersioning();

    /**
     * 获取控制器所属模块和模块路径
     */
    const moduleRef = this.getHostModuleOfController(controller);
    const modulePath = this.getModulePath(moduleRef?.metatype);

    /**
     * 辅助函数：数组连接
     */
    const concatPaths = <T>(acc: T[], currentValue: T[]) =>
      acc.concat(currentValue);

    /**
     * 将 VERSION_NEUTRAL 转换为 undefined
     */
    const toUndefinedIfNeural = (version: VersionValue) =>
      version === VERSION_NEUTRAL ? undefined : version;

    /**
     * 将单个路由定义转换为 RouteInfo
     *
     * @param item - 路由定义（包含 path、requestMethod、version）
     * @param prefix - 控制器前缀
     */
    const toRouteInfo = (item: RouteDefinition, prefix: string) =>
      item.path?.flatMap(p => {
        let endpointPath = modulePath ?? '';
        endpointPath += this.normalizeGlobalPath(prefix) + addLeadingSlash(p);

        const routeInfo: RouteInfo = {
          path: endpointPath,
          method: item.requestMethod,
        };

        /**
         * 处理版本信息
         * 方法级别版本优先于控制器级别版本
         */
        const version = item.version ?? controllerVersion;
        if (version && versioningConfig) {
          if (typeof version !== 'string' && Array.isArray(version)) {
            return version.map(v => ({
              ...routeInfo,
              version: toUndefinedIfNeural(v),
            }));
          }
          routeInfo.version = toUndefinedIfNeural(version);
        }

        return routeInfo;
      });

    /**
     * 处理可能的多路径控制器（@Controller(['cats', 'kittens'])）
     */
    return ([] as string[])
      .concat(routePath)
      .map(routePath =>
        controllerPaths
          .map(item => toRouteInfo(item, routePath))
          .reduce(concatPaths, []),
      )
      .reduce(concatPaths, []);
  }

  /**
   * 判断对象是否为 RouteInfo（而非控制器类）
   *
   * 如果对象没有 PATH_METADATA（即没有 @Controller 装饰器），
   * 则认为它是 RouteInfo 对象。
   *
   * @param path - 从对象获取的路径元数据
   * @param objectOrClass - 待判断的对象
   * @returns boolean - 是否为 RouteInfo
   */
  private isRouteInfo(
    path: string | string[] | undefined,
    objectOrClass: Function | RouteInfo,
  ): objectOrClass is RouteInfo {
    return isUndefined(path);
  }

  /**
   * 标准化全局路径
   *
   * 确保路径以斜杠开头，根路径返回空字符串。
   *
   * @param path - 原始路径
   * @returns string - 标准化后的路径
   */
  private normalizeGlobalPath(path: string): string {
    const prefix = addLeadingSlash(path);
    return prefix === '/' ? '' : prefix;
  }

  /**
   * 获取控制器或路由的路径元数据
   *
   * 读取 @Controller 装饰器设置的 PATH_METADATA。
   *
   * @param route - 控制器类或 RouteInfo 对象
   * @returns string | undefined - 路径元数据
   */
  private getRoutePath(route: Type<any> | RouteInfo): string | undefined {
    return Reflect.getMetadata(PATH_METADATA, route);
  }

  /**
   * 获取控制器所属的宿主模块
   *
   * 在所有已注册的模块中查找包含该控制器的模块。
   *
   * @param metatype - 控制器类
   * @returns Module | undefined - 宿主模块
   *
   * @example
   * ```typescript
   * // CatsController 在 CatsModule 中声明
   * @Module({
   *   controllers: [CatsController]
   * })
   * class CatsModule {}
   *
   * getHostModuleOfController(CatsController);
   * // → CatsModule 的 Module 实例
   * ```
   */
  private getHostModuleOfController(
    metatype: Type<unknown>,
  ): Module | undefined {
    if (!metatype) {
      return;
    }
    const modulesContainer = this.container.getModules();
    const moduleRefsSet = targetModulesByContainer.get(modulesContainer);
    if (!moduleRefsSet) {
      return;
    }

    const modules = Array.from(modulesContainer.values()).filter(moduleRef =>
      moduleRefsSet.has(moduleRef),
    );
    return modules.find(({ controllers }) => controllers.has(metatype));
  }

  /**
   * 获取模块的路径前缀
   *
   * 读取 @Module 装饰器或 RouterModule.register() 设置的 MODULE_PATH。
   *
   * @param metatype - 模块类
   * @returns string | undefined - 模块路径
   *
   * @example
   * ```typescript
   * // 使用 RouterModule 设置模块路径
   * RouterModule.register([
   *   { path: 'admin', module: AdminModule }
   * ]);
   *
   * getModulePath(AdminModule);
   * // → '/admin'
   * ```
   */
  private getModulePath(
    metatype: Type<unknown> | undefined,
  ): string | undefined {
    if (!metatype) {
      return;
    }
    const modulesContainer = this.container.getModules();
    const modulePath = Reflect.getMetadata(
      MODULE_PATH + modulesContainer.applicationId,
      metatype,
    );
    return modulePath ?? Reflect.getMetadata(MODULE_PATH, metatype);
  }

  /**
   * 获取控制器的版本元数据
   *
   * 读取 @Version 装饰器或使用默认版本配置。
   *
   * @param metatype - 控制器类
   * @returns VersionValue | undefined - 版本值
   *
   * @example
   * ```typescript
   * @Controller('cats')
   * @Version('1')
   * class CatsController {}
   *
   * getVersionMetadata(CatsController);
   * // → '1'
   * ```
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
