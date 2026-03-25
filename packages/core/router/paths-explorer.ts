/**
 * 路径探索器
 *
 * 本文件提供扫描控制器实例并提取路由定义的功能。
 * PathsExplorer 负责从控制器类中发现所有带有路由装饰器的方法。
 *
 * @module router/paths-explorer
 */

import {
  METHOD_METADATA,
  PATH_METADATA,
  VERSION_METADATA,
} from '@nestjs/common/constants';
import { RequestMethod } from '@nestjs/common/enums';
import { Controller } from '@nestjs/common/interfaces/controllers/controller.interface';
import { VersionValue } from '@nestjs/common/interfaces/version-options.interface';
import {
  addLeadingSlash,
  isString,
  isUndefined,
} from '@nestjs/common/utils/shared.utils';
import { MetadataScanner } from '../metadata-scanner';
import { RouterProxyCallback } from './router-proxy';

/**
 * 路由定义接口
 *
 * 描述从控制器方法提取的完整路由信息。
 *
 * @interface RouteDefinition
 *
 * @example
 * ```typescript
 * // 控制器方法
 * @Get('profile')
 * @Version('2')
 * getProfile() {}
 *
 * // 对应的 RouteDefinition
 * const routeDef: RouteDefinition = {
 *   path: ['/profile'],
 *   requestMethod: RequestMethod.GET,
 *   targetCallback: getProfile,
 *   methodName: 'getProfile',
 *   version: '2',
 * };
 * ```
 */
export interface RouteDefinition {
  /**
   * 路由路径数组
   * 一个方法可以映射到多个路径
   */
  path: string[];

  /**
   * HTTP 请求方法
   */
  requestMethod: RequestMethod;

  /**
   * 目标回调函数（控制器方法）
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
 * 路径探索器类
 *
 * 扫描控制器实例，提取所有路由方法的定义信息。
 * 使用 MetadataScanner 遍历控制器原型链上的所有方法。
 *
 * @class PathsExplorer
 *
 * @example
 * ```typescript
 * // 创建探索器
 * const scanner = new MetadataScanner();
 * const explorer = new PathsExplorer(scanner);
 *
 * // 控制器实例
 * @Controller('users')
 * class UsersController {
 *   @Get()
 *   findAll() {}
 *
 *   @Get(':id')
 *   findOne(@Param('id') id: string) {}
 *
 *   @Post()
 *   @Version('2')
 *   create(@Body() dto: CreateUserDto) {}
 *
 *   private helperMethod() {} // 非路由方法，会被忽略
 * }
 *
 * // 扫描路由
 * const routes = explorer.scanForPaths(new UsersController());
 *
 * // 返回结果
 * // [
 * //   { path: ['/'], requestMethod: GET, methodName: 'findAll', ... },
 * //   { path: ['/:id'], requestMethod: GET, methodName: 'findOne', ... },
 * //   { path: ['/'], requestMethod: POST, methodName: 'create', version: '2', ... },
 * // ]
 * ```
 */
export class PathsExplorer {
  /**
   * 构造函数
   *
   * @param metadataScanner - 元数据扫描器，用于遍历类的所有方法
   */
  constructor(private readonly metadataScanner: MetadataScanner) {}

  /**
   * 扫描控制器实例的所有路由路径
   *
   * 遍历控制器的所有方法，提取带有路由装饰器（@Get、@Post 等）的方法定义。
   *
   * @param instance - 控制器实例
   * @param prototype - 可选的原型对象，默认使用实例的原型
   * @returns 路由定义数组
   *
   * @example
   * ```typescript
   * const controller = new UsersController();
   * const routes = explorer.scanForPaths(controller);
   *
   * routes.forEach(route => {
   *   console.log(`${route.requestMethod} ${route.path.join(', ')}`);
   * });
   * // 输出:
   * // GET /
   * // GET /:id
   * // POST /
   * ```
   */
  public scanForPaths(
    instance: Controller,
    prototype?: object,
  ): RouteDefinition[] {
    /**
     * 获取实例原型
     */
    const instancePrototype = isUndefined(prototype)
      ? Object.getPrototypeOf(instance)
      : prototype;

    /**
     * 遍历所有方法名，提取路由元数据
     */
    return this.metadataScanner
      .getAllMethodNames(instancePrototype)
      .reduce((acc, method) => {
        const route = this.exploreMethodMetadata(
          instance,
          instancePrototype,
          method,
        );

        if (route) {
          acc.push(route);
        }

        return acc;
      }, [] as RouteDefinition[]);
  }

  /**
   * 探索单个方法的路由元数据
   *
   * 从指定方法上提取路由路径、HTTP 方法和版本等元数据。
   *
   * @param instance - 控制器实例
   * @param prototype - 控制器原型
   * @param methodName - 方法名称
   * @returns 路由定义，如果方法没有路由装饰器则返回 null
   *
   * @example
   * ```typescript
   * // 方法定义
   * @Get('profile')
   * @Version('2')
   * getProfile() {}
   *
   * // 提取元数据
   * const route = explorer.exploreMethodMetadata(
   *   controller,
   *   controllerPrototype,
   *   'getProfile'
   * );
   *
   * // 返回
   * // {
   * //   path: ['/profile'],
   * //   requestMethod: RequestMethod.GET,
   * //   targetCallback: [Function: getProfile],
   * //   methodName: 'getProfile',
   * //   version: '2'
   * // }
   * ```
   */
  public exploreMethodMetadata(
    instance: Controller,
    prototype: object,
    methodName: string,
  ): RouteDefinition | null {
    /**
     * 获取实例和原型上的方法引用
     */
    const instanceCallback = instance[methodName];
    const prototypeCallback = prototype[methodName];

    /**
     * 获取路由路径元数据（通过 @Get()、@Post() 等装饰器设置）
     */
    const routePath = Reflect.getMetadata(PATH_METADATA, prototypeCallback);

    /**
     * 如果没有路由路径，说明这不是一个路由方法
     */
    if (isUndefined(routePath)) {
      return null;
    }

    /**
     * 获取 HTTP 请求方法
     */
    const requestMethod: RequestMethod = Reflect.getMetadata(
      METHOD_METADATA,
      prototypeCallback,
    );

    /**
     * 获取版本号（通过 @Version() 装饰器设置）
     */
    const version: VersionValue | undefined = Reflect.getMetadata(
      VERSION_METADATA,
      prototypeCallback,
    );

    /**
     * 规范化路径格式（确保以 / 开头）
     */
    const path = isString(routePath)
      ? [addLeadingSlash(routePath)]
      : routePath.map((p: string) => addLeadingSlash(p));

    return {
      path,
      requestMethod,
      targetCallback: instanceCallback,
      methodName,
      version,
    };
  }
}
