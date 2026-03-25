/**
 * 实例链接宿主模块
 *
 * 该模块负责管理 NestJS 依赖注入容器中所有实例的链接关系。
 * InstanceLinksHost 充当一个快速查找表，可以通过注入令牌（token）快速定位到对应的实例包装器。
 *
 * 核心概念：
 * - InstanceLink: 表示一个实例的链接信息，包含令牌、包装器引用、所属集合和模块ID
 * - HostCollection: 实例可能来自的三种集合：providers、controllers、injectables
 *
 * 使用示例：
 * ```typescript
 * // 在 ModuleRef 中使用 InstanceLinksHost 获取实例
 * const link = this.instanceLinksHost.get(MyService);
 * const instance = link.wrapperRef.instance;
 *
 * // 获取指定模块中的实例
 * const link = this.instanceLinksHost.get(MyService, { moduleId: 'module-id' });
 *
 * // 获取所有模块中该令牌的所有实例链接
 * const links = this.instanceLinksHost.get(MyService, { each: true });
 * ```
 *
 * @module
 */

import { InjectionToken } from '@nestjs/common';
import { isFunction } from '@nestjs/common/utils/shared.utils';
import { UnknownElementException } from '../errors/exceptions/unknown-element.exception';
import { NestContainer } from './container';
import { InstanceWrapper } from './instance-wrapper';
import { Module } from './module';

/**
 * 宿主集合类型
 * 定义实例可能存储的三种集合类型
 */
type HostCollection = 'providers' | 'controllers' | 'injectables';

/**
 * 实例链接接口
 *
 * 表示一个实例在依赖注入系统中的完整链接信息
 *
 * @template T - 实例的类型
 *
 * @example
 * ```typescript
 * const link: InstanceLink<UserService> = {
 *   token: UserService,
 *   wrapperRef: instanceWrapper,
 *   collection: providersMap,
 *   moduleId: 'user-module-id'
 * };
 * ```
 */
export interface InstanceLink<T = any> {
  /** 注入令牌，可以是类、字符串或 Symbol */
  token: InjectionToken;
  /** 实例包装器的引用，包含实际的实例和元数据 */
  wrapperRef: InstanceWrapper<T>;
  /** 实例所属的集合（providers/controllers/injectables 的 Map） */
  collection: Map<any, InstanceWrapper>;
  /** 实例所属模块的唯一标识符 */
  moduleId: string;
}

/**
 * 实例链接宿主类
 *
 * 管理整个 NestJS 应用中所有实例的链接关系。
 * 在应用启动时，会遍历所有模块，将 providers、controllers、injectables 的实例链接注册到内部映射表中。
 *
 * 主要用途：
 * 1. 快速查找：通过令牌快速定位实例，避免遍历所有模块
 * 2. 跨模块访问：支持获取其他模块中的实例
 * 3. 批量获取：支持一次性获取所有模块中同一令牌的实例
 *
 * @example
 * ```typescript
 * // 创建实例链接宿主
 * const linksHost = new InstanceLinksHost(container);
 *
 * // 获取单个实例链接
 * try {
 *   const link = linksHost.get(MyService);
 *   console.log(link.wrapperRef.instance);
 * } catch (e) {
 *   // 令牌不存在时抛出 UnknownElementException
 * }
 *
 * // 获取所有模块中的实例链接
 * const allLinks = linksHost.get(MyService, { each: true });
 * allLinks.forEach(link => {
 *   console.log(`Module: ${link.moduleId}, Instance:`, link.wrapperRef.instance);
 * });
 * ```
 */
export class InstanceLinksHost {
  /**
   * 实例链接映射表
   * 键为注入令牌，值为该令牌对应的所有实例链接数组
   * 同一个令牌可能在多个模块中有对应的实例
   */
  private readonly instanceLinks = new Map<InjectionToken, InstanceLink[]>();

  /**
   * 构造函数
   *
   * @param container - NestJS 依赖注入容器
   */
  constructor(private readonly container: NestContainer) {
    this.initialize();
  }

  /**
   * 获取实例链接
   *
   * 根据注入令牌获取对应的实例链接。支持以下获取模式：
   * 1. 默认模式：返回最后注册的实例链接
   * 2. 指定模块：通过 moduleId 获取特定模块中的实例
   * 3. 批量模式：通过 each: true 获取所有实例链接
   *
   * @template T - 实例类型
   * @param token - 注入令牌（类、字符串或 Symbol）
   * @returns 实例链接
   * @throws {UnknownElementException} 当令牌不存在时抛出
   *
   * @example
   * ```typescript
   * // 获取默认实例
   * const link = linksHost.get(MyService);
   *
   * // 获取指定模块的实例
   * const link = linksHost.get(MyService, { moduleId: 'my-module' });
   *
   * // 获取所有实例
   * const links = linksHost.get(MyService, { each: true });
   * ```
   */
  get<T = any>(token: InjectionToken): InstanceLink<T>;
  get<T = any>(
    token: InjectionToken,
    options?: { moduleId?: string; each?: boolean },
  ): InstanceLink<T> | Array<InstanceLink<T>>;
  get<T = any>(
    token: InjectionToken,
    options: { moduleId?: string; each?: boolean } = {},
  ): InstanceLink<T> | Array<InstanceLink<T>> {
    // 根据令牌获取所有实例链接
    const instanceLinksForGivenToken = this.instanceLinks.get(token);

    // 如果令牌不存在，抛出异常
    if (!instanceLinksForGivenToken) {
      throw new UnknownElementException(this.getInstanceNameByToken(token));
    }

    // 批量模式：返回所有实例链接
    if (options.each) {
      return instanceLinksForGivenToken;
    }

    // 如果指定了 moduleId，则查找该模块中的实例
    // 否则返回最后注册的实例（通常是最近添加的模块中的实例）
    const instanceLink = options.moduleId
      ? instanceLinksForGivenToken.find(
          item => item.moduleId === options.moduleId,
        )
      : instanceLinksForGivenToken[instanceLinksForGivenToken.length - 1];

    // 如果未找到实例链接，抛出异常
    if (!instanceLink) {
      throw new UnknownElementException(this.getInstanceNameByToken(token));
    }
    return instanceLink;
  }

  /**
   * 初始化实例链接映射表
   *
   * 遍历容器中的所有模块，将每个模块的 providers、injectables、controllers
   * 注册到实例链接映射表中
   *
   * @private
   */
  private initialize() {
    const modules = this.container.getModules();
    modules.forEach(moduleRef => {
      const { providers, injectables, controllers } = moduleRef;
      // 注册所有 providers
      providers.forEach((wrapper, token) =>
        this.addLink(wrapper, token, moduleRef, 'providers'),
      );
      // 注册所有 injectables（如守卫、拦截器、管道等）
      injectables.forEach((wrapper, token) =>
        this.addLink(wrapper, token, moduleRef, 'injectables'),
      );
      // 注册所有 controllers
      controllers.forEach((wrapper, token) =>
        this.addLink(wrapper, token, moduleRef, 'controllers'),
      );
    });
  }

  /**
   * 添加实例链接
   *
   * 将一个实例包装器注册到实例链接映射表中
   *
   * @param wrapper - 实例包装器
   * @param token - 注入令牌
   * @param moduleRef - 模块引用
   * @param collectionName - 集合名称（providers/controllers/injectables）
   * @private
   */
  private addLink(
    wrapper: InstanceWrapper,
    token: InjectionToken,
    moduleRef: Module,
    collectionName: HostCollection,
  ) {
    // 创建实例链接对象
    const instanceLink: InstanceLink = {
      moduleId: moduleRef.id,
      wrapperRef: wrapper,
      collection: moduleRef[collectionName],
      token,
    };

    // 获取已存在的链接数组
    const existingLinks = this.instanceLinks.get(token);
    if (!existingLinks) {
      // 如果是新令牌，创建新数组
      this.instanceLinks.set(token, [instanceLink]);
    } else {
      // 如果令牌已存在，追加到数组末尾
      existingLinks.push(instanceLink);
    }
  }

  /**
   * 根据令牌获取实例名称
   *
   * 用于生成友好的错误信息
   *
   * @param token - 注入令牌
   * @returns 实例名称字符串
   * @private
   */
  private getInstanceNameByToken(token: InjectionToken): string {
    return isFunction(token) ? (token as Function)?.name : (token as string);
  }
}
