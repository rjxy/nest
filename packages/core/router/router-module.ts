/**
 * 路由模块
 *
 * 本文件实现了 RouterModule，用于为模块配置路由前缀。
 * 通过 RouterModule 可以为整个模块或模块树配置统一的路由前缀。
 *
 * @module router/router-module
 *
 * 使用场景：
 * 1. 为模块添加统一的路由前缀
 * 2. 组织多层级的路由结构
 * 3. 创建 API 版本化的模块结构
 */

import { DynamicModule, Inject, Module, Type } from '@nestjs/common';
import { MODULE_PATH } from '@nestjs/common/constants';
import { normalizePath } from '@nestjs/common/utils/shared.utils';
import { Module as ModuleClass } from '../injector/module';
import { ModulesContainer } from '../injector/modules-container';
import { Routes, RouteTree } from './interfaces';
import { flattenRoutePaths } from './utils';

/**
 * 路由配置注入令牌
 *
 * 用于在 RouterModule 中注入路由配置。
 */
export const ROUTES = Symbol('ROUTES');

/**
 * 目标模块缓存
 *
 * 使用 WeakMap 存储每个模块容器对应的目标模块集合。
 * 用于追踪哪些模块已被 RouterModule 配置。
 */
export const targetModulesByContainer = new WeakMap<
  ModulesContainer,
  WeakSet<ModuleClass>
>();

/**
 * 路由模块类
 *
 * 动态模块，用于配置模块的路由前缀。
 *
 * @class RouterModule
 * @publicApi
 */
@Module({})
export class RouterModule {
  /**
   * 构造函数
   *
   * @param modulesContainer - 模块容器
   * @param routes - 路由配置
   */
  constructor(
    private readonly modulesContainer: ModulesContainer,
    @Inject(ROUTES) private readonly routes: Routes,
  ) {
    /**
     * 深拷贝路由配置，避免修改原始配置
     */
    this.routes = this.deepCloneRoutes(routes) as Routes;
    this.initialize();
  }

  /**
   * 注册路由配置
   *
   * 创建并返回动态模块，包含路由配置。
   *
   * @param routes - 路由配置数组
   * @returns 动态模块定义
   *
   * @example
   * ```typescript
   * // 基础用法 - 为模块添加路由前缀
   * @Module({
   *   imports: [
   *     RouterModule.register([
   *       { path: 'admin', module: AdminModule },
   *       { path: 'api', module: ApiModule },
   *     ]),
   *   ],
   * })
   * export class AppModule {}
   *
   * // 嵌套路由配置
   * @Module({
   *   imports: [
   *     RouterModule.register([
   *       {
   *         path: 'api',
   *         children: [
   *           { path: 'v1', module: ApiV1Module },
   *           { path: 'v2', module: ApiV2Module },
   *         ],
   *       },
   *     ]),
   *   ],
   * })
   * export class AppModule {}
   *
   * // 混合使用模块和路由树
   * @Module({
   *   imports: [
   *     RouterModule.register([
   *       {
   *         path: 'admin',
   *         module: AdminModule,
   *         children: [
   *           UsersModule,      // 直接使用模块类
   *           RolesModule,
   *           { path: 'settings', module: SettingsModule },
   *         ],
   *       },
   *     ]),
   *   ],
   * })
   * export class AppModule {}
   * ```
   */
  static register(routes: Routes): DynamicModule {
    return {
      module: RouterModule,
      providers: [
        {
          provide: ROUTES,
          useValue: routes,
        },
      ],
    };
  }

  /**
   * 深拷贝路由配置
   *
   * 递归复制路由树结构，确保原始配置不被修改。
   *
   * @param routes - 路由配置数组
   * @returns 拷贝后的路由配置
   */
  private deepCloneRoutes(
    routes: (RouteTree | Type<any>)[],
  ): (RouteTree | Type<any>)[] {
    return routes.map((routeOrType: Type<any> | RouteTree) => {
      /**
       * 如果是模块类，直接返回
       */
      if (typeof routeOrType === 'function') {
        return routeOrType;
      }

      /**
       * 如果有子路由，递归拷贝
       */
      if (routeOrType.children) {
        return {
          ...routeOrType,
          children: this.deepCloneRoutes(routeOrType.children),
        };
      }

      /**
       * 普通路由对象，浅拷贝
       */
      return { ...routeOrType };
    });
  }

  /**
   * 初始化路由配置
   *
   * 将扁平化后的路由配置应用到对应的模块。
   */
  private initialize() {
    /**
     * 扁平化路由树
     */
    const flattenedRoutes = flattenRoutePaths(this.routes);

    /**
     * 为每个模块注册路径元数据
     */
    flattenedRoutes.forEach(route => {
      const modulePath = normalizePath(route.path);
      this.registerModulePathMetadata(route.module, modulePath);
      this.updateTargetModulesCache(route.module);
    });
  }

  /**
   * 注册模块路径元数据
   *
   * 将路径前缀作为元数据附加到模块类上。
   *
   * @param moduleCtor - 模块类
   * @param modulePath - 模块路径
   */
  private registerModulePathMetadata(
    moduleCtor: Type<unknown>,
    modulePath: string,
  ) {
    Reflect.defineMetadata(
      MODULE_PATH + this.modulesContainer.applicationId,
      modulePath,
      moduleCtor,
    );
  }

  /**
   * 更新目标模块缓存
   *
   * 将已配置的模块添加到缓存中，用于后续的路由解析。
   *
   * @param moduleCtor - 模块类
   */
  private updateTargetModulesCache(moduleCtor: Type<unknown>) {
    let moduleClassSet: WeakSet<ModuleClass>;

    /**
     * 获取或创建模块集合
     */
    if (targetModulesByContainer.has(this.modulesContainer)) {
      moduleClassSet = targetModulesByContainer.get(this.modulesContainer)!;
    } else {
      moduleClassSet = new WeakSet<ModuleClass>();
      targetModulesByContainer.set(this.modulesContainer, moduleClassSet);
    }

    /**
     * 查找模块引用并添加到集合
     */
    const moduleRef = Array.from(this.modulesContainer.values()).find(
      item => item?.metatype === moduleCtor,
    );

    if (!moduleRef) {
      return;
    }

    moduleClassSet.add(moduleRef);
  }
}
