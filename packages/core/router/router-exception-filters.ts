/**
 * 路由异常过滤器
 *
 * 本文件实现了路由层的异常过滤器创建器，负责为每个路由处理器
 * 创建对应的异常处理器实例，处理路由执行过程中的异常。
 *
 * @module router/router-exception-filters
 *
 * 异常过滤器的收集顺序（优先级从低到高）：
 * 1. 全局异常过滤器（通过 app.useGlobalFilters() 注册）
 * 2. 控制器级异常过滤器（通过 @UseFilters() 装饰控制器类）
 * 3. 方法级异常过滤器（通过 @UseFilters() 装饰方法）
 */

import { HttpServer } from '@nestjs/common';
import { EXCEPTION_FILTERS_METADATA } from '@nestjs/common/constants';
import { Controller } from '@nestjs/common/interfaces/controllers/controller.interface';
import { isEmpty } from '@nestjs/common/utils/shared.utils';
import { iterate } from 'iterare';
import { ApplicationConfig } from '../application-config';
import { BaseExceptionFilterContext } from '../exceptions/base-exception-filter-context';
import { ExceptionsHandler } from '../exceptions/exceptions-handler';
import { STATIC_CONTEXT } from '../injector/constants';
import { NestContainer } from '../injector/container';
import { InstanceWrapper } from '../injector/instance-wrapper';
import { RouterProxyCallback } from './router-proxy';

/**
 * 路由异常过滤器类
 *
 * 继承自 BaseExceptionFilterContext，专门处理 HTTP 路由层的异常过滤器。
 * 负责收集和组装全局、控制器、方法三个层级的异常过滤器。
 *
 * @class RouterExceptionFilters
 * @extends {BaseExceptionFilterContext}
 */
export class RouterExceptionFilters extends BaseExceptionFilterContext {
  /**
   * 构造函数
   *
   * @param container - NestJS 容器实例
   * @param config - 应用配置
   * @param applicationRef - HTTP 适配器引用
   */
  constructor(
    container: NestContainer,
    private readonly config: ApplicationConfig,
    private readonly applicationRef: HttpServer,
  ) {
    super(container);
  }

  /**
   * 创建异常处理器
   *
   * 为指定的控制器方法创建完整的异常处理器，包含所有层级的异常过滤器。
   *
   * @param instance - 控制器实例
   * @param callback - 路由处理回调函数
   * @param moduleKey - 模块名称/key
   * @param contextId - 上下文 ID（用于请求作用域）
   * @param inquirerId - 查询者 ID（用于依赖解析）
   * @returns 配置好的异常处理器
   */
  public create(
    instance: Controller,
    callback: RouterProxyCallback,
    moduleKey: string | undefined,
    contextId = STATIC_CONTEXT,
    inquirerId?: string,
  ): ExceptionsHandler {
    /**
     * 设置当前模块上下文
     */
    this.moduleContext = moduleKey!;

    /**
     * 创建异常处理器实例
     */
    const exceptionHandler = new ExceptionsHandler(this.applicationRef);

    /**
     * 收集所有层级的异常过滤器
     * 使用 EXCEPTION_FILTERS_METADATA 常量查找元数据
     */
    const filters = this.createContext(
      instance,
      callback,
      EXCEPTION_FILTERS_METADATA,
      contextId,
      inquirerId,
    );

    /**
     * 如果没有自定义过滤器，直接返回默认处理器
     */
    if (isEmpty(filters)) {
      return exceptionHandler;
    }

    /**
     * 设置自定义过滤器（反转顺序，使方法级过滤器优先执行）
     */
    exceptionHandler.setCustomFilters(filters.reverse());
    return exceptionHandler;
  }

  /**
   * 获取全局元数据
   *
   * 收集全局级别的异常过滤器，包括单例和请求作用域的过滤器。
   *
   * @typeParam T - 返回类型
   * @param contextId - 上下文 ID
   * @param inquirerId - 查询者 ID
   * @returns 全局异常过滤器数组
   */
  public getGlobalMetadata<T extends unknown[]>(
    contextId = STATIC_CONTEXT,
    inquirerId?: string,
  ): T {
    /**
     * 获取单例全局过滤器
     */
    const globalFilters = this.config.getGlobalFilters() as T;

    /**
     * 如果是静态上下文且没有查询者，直接返回全局过滤器
     */
    if (contextId === STATIC_CONTEXT && !inquirerId) {
      return globalFilters;
    }

    /**
     * 获取请求作用域的全局过滤器
     */
    const scopedFilterWrappers =
      this.config.getGlobalRequestFilters() as InstanceWrapper[];

    /**
     * 解析请求作用域过滤器的实例
     */
    const scopedFilters = iterate(scopedFilterWrappers)
      .map(wrapper => wrapper.getInstanceByContextId(contextId, inquirerId))
      .filter(host => !!host)
      .map(host => host.instance)
      .toArray();

    /**
     * 合并单例和请求作用域过滤器
     */
    return globalFilters.concat(scopedFilters) as T;
  }
}
