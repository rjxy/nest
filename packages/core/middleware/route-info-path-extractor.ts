/**
 * 路由信息路径提取器模块
 *
 * RouteInfoPathExtractor 负责从路由信息中提取实际的路径列表。
 * 它处理全局前缀、版本控制、通配符等复杂的路径组合逻辑。
 *
 * 核心功能：
 * - 提取路由的完整路径（包含全局前缀和版本）
 * - 处理通配符路由（*, /*, /(.*)）
 * - 处理 URI 版本控制（/v1, /v2 等）
 * - 处理排除的全局前缀路由
 *
 * 路径构建规则：
 * ```
 * 完整路径 = 全局前缀 + 版本路径 + 路由路径
 *
 * 示例：
 * - 全局前缀: /api
 * - 版本: v1
 * - 路由: /users
 * - 结果: /api/v1/users
 * ```
 *
 * @module middleware/route-info-path-extractor
 */

import { VersioningType } from '@nestjs/common';
import {
  RouteInfo,
  VersioningOptions,
  VersionValue,
} from '@nestjs/common/interfaces';
import {
  addLeadingSlash,
  stripEndSlash,
} from '@nestjs/common/utils/shared.utils';
import { ApplicationConfig } from '../application-config';
import { ExcludeRouteMetadata } from '../router/interfaces/exclude-route-metadata.interface';
import { isRouteExcluded } from '../router/utils';
import { RoutePathFactory } from './../router/route-path-factory';

/**
 * 路由信息路径提取器类
 *
 * 从 RouteInfo 对象中提取实际应用于 HTTP 服务器的路径列表。
 * 考虑全局配置（前缀、版本控制）和路由特定配置。
 *
 * @example
 * ```typescript
 * const extractor = new RouteInfoPathExtractor(applicationConfig);
 *
 * // 提取单个路由的所有路径
 * const paths = extractor.extractPathsFrom({
 *   path: '/users',
 *   method: RequestMethod.GET,
 *   version: '1'
 * });
 * // 结果可能是: ['/api/v1/users']
 *
 * // 通配符路由
 * const wildcardPaths = extractor.extractPathsFrom({
 *   path: '*',
 *   method: RequestMethod.ALL
 * });
 * // 结果: ['/api$', '/api/*']
 * ```
 */
export class RouteInfoPathExtractor {
  /**
   * 路由路径工厂，用于构建标准化路径
   */
  private readonly routePathFactory: RoutePathFactory;

  /**
   * 全局路径前缀（已标准化，无尾部斜杠）
   */
  private readonly prefixPath: string;

  /**
   * 被排除的全局前缀路由列表
   * 这些路由不会添加全局前缀
   */
  private readonly excludedGlobalPrefixRoutes: ExcludeRouteMetadata[];

  /**
   * 版本控制配置
   */
  private readonly versioningConfig?: VersioningOptions;

  /**
   * 构造函数
   *
   * @param applicationConfig - 应用配置，包含全局前缀和版本控制设置
   *
   * @example
   * ```typescript
   * // 应用配置示例
   * // app.setGlobalPrefix('api');
   * // app.enableVersioning({ type: VersioningType.URI });
   *
   * const extractor = new RouteInfoPathExtractor(applicationConfig);
   * ```
   */
  constructor(private readonly applicationConfig: ApplicationConfig) {
    this.routePathFactory = new RoutePathFactory(applicationConfig);
    this.prefixPath = stripEndSlash(
      addLeadingSlash(this.applicationConfig.getGlobalPrefix()),
    );
    this.excludedGlobalPrefixRoutes =
      this.applicationConfig.getGlobalPrefixOptions().exclude!;
    this.versioningConfig = this.applicationConfig.getVersioning();
  }

  /**
   * 从路由信息中提取路径列表（用于中间件注册）
   *
   * 这是主要的路径提取方法，处理通配符和普通路由。
   * 对于通配符路由，会生成多个路径以覆盖各种情况。
   *
   * @param routeInfo - 包含 path、method、version 的路由信息
   * @returns string[] - 提取的路径数组
   *
   * @example
   * ```typescript
   * // 普通路由
   * extractor.extractPathsFrom({ path: '/users', method: RequestMethod.GET });
   * // → ['/api/users']
   *
   * // 带版本的路由
   * extractor.extractPathsFrom({
   *   path: '/users',
   *   method: RequestMethod.GET,
   *   version: '1'
   * });
   * // → ['/api/v1/users']
   *
   * // 通配符路由
   * extractor.extractPathsFrom({ path: '*', method: RequestMethod.ALL });
   * // → ['/api$', '/api/*']
   *
   * // 多版本路由
   * extractor.extractPathsFrom({
   *   path: '/users',
   *   method: RequestMethod.GET,
   *   version: ['1', '2']
   * });
   * // → ['/api/v1/users', '/api/v2/users']
   * ```
   */
  public extractPathsFrom({ path, method, version }: RouteInfo): string[] {
    const versionPaths = this.extractVersionPathFrom(version);

    /**
     * 处理通配符路由
     * 通配符路由需要特殊处理，生成精确匹配和通配匹配两种路径
     */
    if (this.isAWildcard(path)) {
      const entries =
        versionPaths.length > 0
          ? versionPaths
              .map(versionPath => [
                this.prefixPath + versionPath + '$',
                this.prefixPath + versionPath + addLeadingSlash(path),
              ])
              .flat()
          : this.prefixPath
            ? [this.prefixPath + '$', this.prefixPath + addLeadingSlash(path)]
            : [addLeadingSlash(path)];

      /**
       * 添加排除全局前缀的路由路径
       */
      return Array.isArray(this.excludedGlobalPrefixRoutes)
        ? [
            ...entries,
            ...this.excludedGlobalPrefixRoutes
              .map(route =>
                Array.isArray(versionPaths) && versionPaths.length > 0
                  ? versionPaths.map(v => v + addLeadingSlash(route.path))
                  : addLeadingSlash(route.path),
              )
              .flat(),
          ]
        : entries;
    }

    return this.extractNonWildcardPathsFrom({ path, method, version });
  }

  /**
   * 从路由信息中提取单个路径（用于排除路由）
   *
   * 简化版的路径提取，主要用于处理排除路由。
   * 对于通配符路由，直接返回原始路径。
   *
   * @param route - 路由信息
   * @returns string[] - 路径数组
   *
   * @example
   * ```typescript
   * // 普通路由
   * extractor.extractPathFrom({ path: '/health', method: RequestMethod.GET });
   * // → ['/api/health']
   *
   * // 通配符（无版本）直接返回
   * extractor.extractPathFrom({ path: '*', method: RequestMethod.ALL });
   * // → ['/*']
   * ```
   */
  public extractPathFrom(route: RouteInfo): string[] {
    if (this.isAWildcard(route.path) && !route.version) {
      return [addLeadingSlash(route.path)];
    }

    return this.extractNonWildcardPathsFrom(route);
  }

  /**
   * 检查路径是否为通配符
   *
   * 支持多种通配符格式：
   * - '*' - 简单通配符
   * - '/*' - 带斜杠的通配符
   * - '(.*)' - 正则通配符
   * - '/{param}...' - 参数化通配符
   *
   * @param path - 要检查的路径
   * @returns boolean - 是否为通配符路径
   */
  private isAWildcard(path: string): boolean {
    const isSimpleWildcard = ['*', '/*', '/*/', '(.*)', '/(.*)'];
    if (isSimpleWildcard.includes(path)) {
      return true;
    }

    const wildcardRegexp = /^\/\{.*\}.*|^\/\*.*$/;
    return wildcardRegexp.test(path);
  }

  /**
   * 提取非通配符路由的路径
   *
   * 处理普通路由的路径提取，考虑：
   * - 全局前缀
   * - 版本路径
   * - 排除全局前缀的路由
   *
   * @param routeInfo - 路由信息
   * @returns string[] - 路径数组
   */
  private extractNonWildcardPathsFrom({
    path,
    method,
    version,
  }: RouteInfo): string[] {
    const versionPaths = this.extractVersionPathFrom(version);

    /**
     * 检查是否为排除全局前缀的路由
     * 排除的路由不添加全局前缀
     */
    if (
      Array.isArray(this.excludedGlobalPrefixRoutes) &&
      isRouteExcluded(this.excludedGlobalPrefixRoutes, path, method)
    ) {
      if (!versionPaths.length) {
        return [addLeadingSlash(path)];
      }

      return versionPaths.map(
        versionPath => versionPath + addLeadingSlash(path),
      );
    }

    /**
     * 构建完整路径：全局前缀 + 版本 + 路由路径
     */
    if (!versionPaths.length) {
      return [this.prefixPath + addLeadingSlash(path)];
    }
    return versionPaths.map(
      versionPath => this.prefixPath + versionPath + addLeadingSlash(path),
    );
  }

  /**
   * 从版本值提取版本路径
   *
   * 仅当启用 URI 版本控制时生效。
   * 支持单个版本或版本数组。
   *
   * @param versionValue - 版本值，可以是字符串或字符串数组
   * @returns string[] - 版本路径数组
   *
   * @example
   * ```typescript
   * // 单个版本
   * extractVersionPathFrom('1');
   * // → ['/v1']
   *
   * // 多版本
   * extractVersionPathFrom(['1', '2']);
   * // → ['/v1', '/v2']
   *
   * // 无版本控制或非 URI 类型
   * extractVersionPathFrom(undefined);
   * // → []
   * ```
   */
  private extractVersionPathFrom(versionValue?: VersionValue): string[] {
    if (!versionValue || this.versioningConfig?.type !== VersioningType.URI)
      return [];

    const versionPrefix = this.routePathFactory.getVersionPrefix(
      this.versioningConfig,
    );

    if (Array.isArray(versionValue)) {
      return versionValue.map(version =>
        addLeadingSlash(versionPrefix + version.toString()),
      );
    }
    return [addLeadingSlash(versionPrefix + versionValue.toString())];
  }
}
