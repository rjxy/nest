/**
 * 中间件容器模块
 *
 * 本模块提供中间件实例的存储和管理功能。
 * MiddlewareContainer 是中间件系统的核心数据结构，负责：
 * - 存储各模块的中间件实例包装器
 * - 管理中间件配置集合
 * - 与 NestContainer 协作管理依赖注入
 *
 * 数据结构：
 * ```
 * middleware: Map<模块Key, Map<注入令牌, InstanceWrapper>>
 * configurationSets: Map<模块Key, Set<MiddlewareConfiguration>>
 * ```
 *
 * 使用示例：
 * ```typescript
 * // 获取特定模块的中间件集合
 * const middlewareMap = container.getMiddlewareCollection('CatsModule');
 *
 * // 获取所有模块的中间件配置
 * const configs = container.getConfigurations();
 *
 * // 插入中间件配置
 * container.insertConfig(configList, 'CatsModule');
 * ```
 *
 * @module middleware/container
 */

import { InjectionToken, Type } from '@nestjs/common';
import { MiddlewareConfiguration } from '@nestjs/common/interfaces/middleware/middleware-configuration.interface';
import { getClassScope } from '../helpers/get-class-scope';
import { isDurable } from '../helpers/is-durable';
import { NestContainer } from '../injector/container';
import { InstanceWrapper } from '../injector/instance-wrapper';

/**
 * 中间件容器类
 *
 * 管理应用中所有中间件的实例和配置。
 * 每个模块都有独立的中间件集合和配置集合。
 *
 * 核心职责：
 * 1. 存储中间件实例包装器（InstanceWrapper）
 * 2. 存储中间件配置（路由映射关系）
 * 3. 与依赖注入系统协作
 *
 * 生命周期：
 * 1. 应用启动时创建
 * 2. 模块配置阶段填充中间件
 * 3. 请求处理阶段读取并应用中间件
 *
 * @example
 * ```typescript
 * // 内部使用示例
 * const middlewareContainer = new MiddlewareContainer(nestContainer);
 *
 * // 插入配置后，中间件会被自动包装为 InstanceWrapper
 * middlewareContainer.insertConfig([
 *   {
 *     middleware: [LoggerMiddleware],
 *     forRoutes: [{ path: '*', method: RequestMethod.ALL }]
 *   }
 * ], 'AppModule');
 * ```
 */
export class MiddlewareContainer {
  /**
   * 存储各模块的中间件实例
   *
   * 结构：模块Key -> (注入令牌 -> InstanceWrapper)
   * - 外层 Map 按模块分组
   * - 内层 Map 存储该模块的所有中间件实例包装器
   */
  private readonly middleware = new Map<
    string,
    Map<InjectionToken, InstanceWrapper>
  >();

  /**
   * 存储各模块的中间件配置集合
   *
   * 结构：模块Key -> Set<MiddlewareConfiguration>
   * - 每个配置包含中间件列表和应用的路由
   */
  private readonly configurationSets = new Map<
    string,
    Set<MiddlewareConfiguration>
  >();

  /**
   * 构造函数
   *
   * @param container - NestContainer 实例，用于访问模块引用和依赖注入功能
   */
  constructor(private readonly container: NestContainer) {}

  /**
   * 获取指定模块的中间件集合
   *
   * 如果该模块的中间件集合不存在，会从 NestContainer 获取并缓存。
   * 返回的 Map 包含该模块所有已注册的中间件实例包装器。
   *
   * @param moduleKey - 模块的唯一标识符
   * @returns Map<InjectionToken, InstanceWrapper> - 中间件映射表
   *
   * @example
   * ```typescript
   * const middlewares = container.getMiddlewareCollection('CatsModule');
   * // middlewares: Map { LoggerMiddleware => InstanceWrapper, ... }
   *
   * for (const [token, wrapper] of middlewares) {
   *   console.log(wrapper.name);  // 'LoggerMiddleware'
   *   console.log(wrapper.instance);  // LoggerMiddleware 实例
   * }
   * ```
   */
  public getMiddlewareCollection(
    moduleKey: string,
  ): Map<InjectionToken, InstanceWrapper> {
    if (!this.middleware.has(moduleKey)) {
      const moduleRef = this.container.getModuleByKey(moduleKey)!;
      this.middleware.set(moduleKey, moduleRef.middlewares);
    }
    return this.middleware.get(moduleKey)!;
  }

  /**
   * 获取所有模块的中间件配置
   *
   * 返回包含所有模块中间件配置的 Map。
   * 主要用于 MiddlewareModule 在注册中间件时遍历所有配置。
   *
   * @returns Map<string, Set<MiddlewareConfiguration>> - 模块配置映射表
   *
   * @example
   * ```typescript
   * const configs = container.getConfigurations();
   * // configs: Map {
   * //   'CatsModule' => Set { { middleware: [...], forRoutes: [...] } },
   * //   'DogsModule' => Set { ... }
   * // }
   *
   * for (const [moduleKey, configSet] of configs) {
   *   for (const config of configSet) {
   *     console.log(config.forRoutes);  // 应用的路由
   *   }
   * }
   * ```
   */
  public getConfigurations(): Map<string, Set<MiddlewareConfiguration>> {
    return this.configurationSets;
  }

  /**
   * 插入中间件配置
   *
   * 将中间件配置列表添加到指定模块。
   * 对于每个中间件类，会创建对应的 InstanceWrapper 并存储。
   *
   * 处理流程：
   * 1. 获取模块的中间件集合
   * 2. 获取或创建模块的配置集合
   * 3. 遍历配置列表中的每个中间件
   * 4. 为每个中间件创建 InstanceWrapper（包含作用域、持久性等元数据）
   * 5. 将配置添加到配置集合
   *
   * @param configList - 中间件配置数组
   * @param moduleKey - 模块的唯一标识符
   *
   * @example
   * ```typescript
   * container.insertConfig([
   *   {
   *     middleware: [LoggerMiddleware, AuthMiddleware],
   *     forRoutes: [
   *       { path: 'cats', method: RequestMethod.ALL },
   *       { path: 'dogs', method: RequestMethod.GET }
   *     ]
   *   }
   * ], 'AppModule');
   * ```
   */
  public insertConfig(
    configList: MiddlewareConfiguration[],
    moduleKey: string,
  ) {
    const middleware = this.getMiddlewareCollection(moduleKey);
    const targetConfig = this.getTargetConfig(moduleKey)!;

    const configurations = configList || [];

    /**
     * 插入单个中间件到集合中
     *
     * 为中间件创建 InstanceWrapper，包含：
     * - scope: 作用域（默认、请求、瞬态）
     * - durable: 是否持久（跨请求保持状态）
     * - name: 中间件名称
     * - metatype: 中间件类
     * - token: 注入令牌
     */
    const insertMiddleware = <T extends Type<unknown>>(metatype: T) => {
      const token = metatype;
      middleware.set(
        token,
        new InstanceWrapper({
          scope: getClassScope(metatype),
          durable: isDurable(metatype),
          name: token?.name ?? token,
          metatype,
          token,
        }),
      );
    };

    configurations.forEach(config => {
      [].concat(config.middleware).map(insertMiddleware);
      targetConfig.add(config);
    });
  }

  /**
   * 获取或创建指定模块的配置集合
   *
   * 如果该模块的配置集合不存在，会创建一个新的空集合。
   *
   * @param moduleName - 模块名称
   * @returns Set<MiddlewareConfiguration> | undefined - 配置集合
   */
  private getTargetConfig(moduleName: string) {
    if (!this.configurationSets.has(moduleName)) {
      this.configurationSets.set(
        moduleName,
        new Set<MiddlewareConfiguration>(),
      );
    }
    return this.configurationSets.get(moduleName);
  }
}
