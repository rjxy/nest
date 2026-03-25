/**
 * 路由路径工厂
 *
 * 本文件实现了路由路径工厂，负责根据各层级的路径元数据构建完整的路由路径。
 * 处理全局前缀、模块路径、控制器路径、方法路径以及 API 版本控制。
 *
 * @module router/route-path-factory
 *
 * 路径组装顺序：
 * 1. 全局前缀（globalPrefix）
 * 2. 版本前缀（如 URI 版本控制）
 * 3. 模块路径（modulePath）
 * 4. 控制器路径（ctrlPath）
 * 5. 方法路径（methodPath）
 */

import {
  RequestMethod,
  VERSION_NEUTRAL,
  VersioningOptions,
  VersioningType,
  flatten,
} from '@nestjs/common';
import { VersionValue } from '@nestjs/common/interfaces';
import {
  addLeadingSlash,
  isUndefined,
  stripEndSlash,
} from '@nestjs/common/utils/shared.utils';
import { ApplicationConfig } from '../application-config';
import { RoutePathMetadata } from './interfaces/route-path-metadata.interface';
import { isRouteExcluded } from './utils';

/**
 * 路由路径工厂类
 *
 * 负责将路由元数据组装成完整的 URL 路径数组。
 * 支持多版本、多路径的路由配置。
 *
 * @class RoutePathFactory
 */
export class RoutePathFactory {
  /**
   * 构造函数
   *
   * @param applicationConfig - 应用配置，包含全局前缀等设置
   */
  constructor(private readonly applicationConfig: ApplicationConfig) {}

  /**
   * 创建完整的路由路径数组
   *
   * 根据路由元数据和请求方法，生成所有可能的路由路径组合。
   *
   * @param metadata - 路由路径元数据
   * @param requestMethod - HTTP 请求方法
   * @returns 完整路径数组
   */
  public create(
    metadata: RoutePathMetadata,
    requestMethod?: RequestMethod,
  ): string[] {
    let paths = [''];

    /**
     * 处理 URI 版本控制
     * 将版本号添加到路径中（如 /v1、/v2）
     */
    const versionOrVersions = this.getVersion(metadata);
    if (
      versionOrVersions &&
      metadata.versioningOptions?.type === VersioningType.URI
    ) {
      const versionPrefix = this.getVersionPrefix(metadata.versioningOptions);

      if (Array.isArray(versionOrVersions)) {
        /**
         * 多版本支持：为每个版本生成独立路径
         */
        paths = flatten(
          paths.map(path =>
            versionOrVersions.map(version =>
              version === VERSION_NEUTRAL
                ? path
                : `${path}/${versionPrefix}${version}`,
            ),
          ),
        );
      } else {
        /**
         * 单版本：直接添加版本前缀
         */
        if (versionOrVersions !== VERSION_NEUTRAL) {
          paths = paths.map(
            path => `${path}/${versionPrefix}${versionOrVersions}`,
          );
        }
      }
    }

    /**
     * 依次拼接模块路径、控制器路径、方法路径
     */
    paths = this.appendToAllIfDefined(paths, metadata.modulePath);
    paths = this.appendToAllIfDefined(paths, metadata.ctrlPath);
    paths = this.appendToAllIfDefined(paths, metadata.methodPath);

    /**
     * 处理全局前缀
     * 检查路由是否被排除在全局前缀之外
     */
    if (metadata.globalPrefix) {
      paths = paths.map(path => {
        if (
          this.isExcludedFromGlobalPrefix(
            path,
            requestMethod,
            versionOrVersions,
            metadata.versioningOptions,
          )
        ) {
          return path;
        }
        return stripEndSlash(metadata.globalPrefix || '') + path;
      });
    }

    /**
     * 规范化路径格式
     * 确保以斜杠开头，非根路径不以斜杠结尾
     */
    return paths
      .map(path => addLeadingSlash(path || '/'))
      .map(path => (path !== '/' ? stripEndSlash(path) : path));
  }

  /**
   * 获取路由版本号
   *
   * 方法级版本优先于控制器级版本。
   *
   * @param metadata - 路由元数据
   * @returns 版本值
   */
  public getVersion(metadata: RoutePathMetadata) {
    return metadata.methodVersion || metadata.controllerVersion;
  }

  /**
   * 获取版本前缀
   *
   * 根据版本控制配置返回版本前缀字符串。
   * 默认前缀为 'v'，可通过配置自定义或禁用。
   *
   * @param versioningOptions - 版本控制选项
   * @returns 版本前缀字符串
   */
  public getVersionPrefix(versioningOptions: VersioningOptions): string {
    const defaultPrefix = 'v';
    if (versioningOptions.type === VersioningType.URI) {
      if (versioningOptions.prefix === false) {
        return '';
      } else if (versioningOptions.prefix !== undefined) {
        return versioningOptions.prefix;
      }
    }
    return defaultPrefix;
  }

  /**
   * 将路径片段追加到所有现有路径
   *
   * 支持单个路径片段或路径片段数组，生成所有组合。
   *
   * @param paths - 现有路径数组
   * @param fragmentToAppend - 要追加的路径片段
   * @returns 追加后的路径数组
   */
  public appendToAllIfDefined(
    paths: string[],
    fragmentToAppend: string | string[] | undefined,
  ): string[] {
    if (!fragmentToAppend) {
      return paths;
    }

    /**
     * 路径拼接辅助函数
     * 处理斜杠的规范化
     */
    const concatPaths = (a: string, b: string) =>
      stripEndSlash(a) + addLeadingSlash(b);

    if (Array.isArray(fragmentToAppend)) {
      /**
       * 多路径片段：生成笛卡尔积
       */
      const paths2dArray = paths.map(path =>
        fragmentToAppend.map(fragment => concatPaths(path, fragment)),
      );
      return flatten(paths2dArray);
    }

    /**
     * 单路径片段：直接追加
     */
    return paths.map(path => concatPaths(path, fragmentToAppend));
  }

  /**
   * 检查路由是否被排除在全局前缀之外
   *
   * 根据应用配置的排除规则，判断指定路由是否不应添加全局前缀。
   *
   * @param path - 路由路径
   * @param requestMethod - HTTP 请求方法
   * @param versionOrVersions - 版本值
   * @param versioningOptions - 版本控制选项
   * @returns 是否被排除
   */
  public isExcludedFromGlobalPrefix(
    path: string,
    requestMethod?: RequestMethod,
    versionOrVersions?: VersionValue,
    versioningOptions?: VersioningOptions,
  ) {
    if (isUndefined(requestMethod)) {
      return false;
    }

    const options = this.applicationConfig.getGlobalPrefixOptions();
    const excludedRoutes = options.exclude;

    /**
     * 如果使用 URI 版本控制，需要先从路径中移除版本前缀
     * 以便正确匹配排除规则
     */
    if (
      versionOrVersions &&
      versionOrVersions !== VERSION_NEUTRAL &&
      versioningOptions?.type === VersioningType.URI
    ) {
      path = this.truncateVersionPrefixFromPath(
        path,
        versionOrVersions,
        versioningOptions,
      );
    }

    return (
      Array.isArray(excludedRoutes) &&
      isRouteExcluded(excludedRoutes, path, requestMethod)
    );
  }

  /**
   * 从路径中移除版本前缀
   *
   * 用于在检查全局前缀排除规则时，移除路径中的版本部分。
   *
   * @param path - 包含版本前缀的路径
   * @param versionValue - 版本值
   * @param versioningOptions - 版本控制选项
   * @returns 移除版本前缀后的路径
   */
  private truncateVersionPrefixFromPath(
    path: string,
    versionValue: Exclude<VersionValue, typeof VERSION_NEUTRAL>,
    versioningOptions: VersioningOptions,
  ) {
    /**
     * 处理多版本数组
     */
    if (typeof versionValue !== 'string') {
      versionValue.forEach(version => {
        if (typeof version === 'string') {
          path = this.truncateVersionPrefixFromPath(
            path,
            version,
            versioningOptions,
          );
        }
      });
      return path;
    }

    const prefix = `/${this.getVersionPrefix(
      versioningOptions,
    )}${versionValue}`;

    return path.startsWith(prefix) ? path.replace(prefix, '') : path;
  }
}
