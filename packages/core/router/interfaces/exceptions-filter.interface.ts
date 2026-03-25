/**
 * 异常过滤器接口定义
 *
 * 本文件定义了路由层异常过滤器的创建接口，用于为每个路由处理器
 * 创建对应的异常处理器实例。
 *
 * @module router/interfaces/exceptions-filter
 */

import { Controller } from '@nestjs/common/interfaces/controllers/controller.interface';
import { ExceptionsHandler } from '../../exceptions/exceptions-handler';
import { ContextId } from '../../injector/instance-wrapper';

/**
 * 异常过滤器工厂接口
 *
 * 定义了创建异常处理器的标准方法签名。RouterExceptionFilters 类实现此接口，
 * 用于为每个控制器方法创建专属的异常处理器。
 *
 * @interface ExceptionsFilter
 *
 * @example
 * ```typescript
 * // 异常过滤器工厂的典型实现
 * class RouterExceptionFilters implements ExceptionsFilter {
 *   create(
 *     instance: Controller,
 *     callback: Function,
 *     module: string,
 *     contextId?: ContextId,
 *     inquirerId?: string,
 *   ): ExceptionsHandler {
 *     // 创建异常处理器实例
 *     const handler = new ExceptionsHandler();
 *
 *     // 收集控制器和方法级别的异常过滤器
 *     const filters = this.createContext(instance, callback, ...);
 *
 *     // 设置自定义过滤器
 *     handler.setCustomFilters(filters);
 *
 *     return handler;
 *   }
 * }
 * ```
 *
 * 工作流程：
 * 1. 路由探索器扫描控制器方法时调用 create()
 * 2. 收集方法、控制器和全局级别的 @UseFilters() 装饰器
 * 3. 创建 ExceptionsHandler 实例并配置过滤器链
 * 4. 返回的处理器用于捕获和处理路由执行过程中的异常
 */
export interface ExceptionsFilter {
  /**
   * 创建异常处理器
   *
   * @param instance - 控制器实例
   * @param callback - 路由处理方法
   * @param module - 模块名称/key
   * @param contextId - 上下文ID（用于请求作用域）
   * @param inquirerId - 查询者ID（用于依赖解析）
   * @returns 配置好的异常处理器实例
   */
  create(
    instance: Controller,
    callback: Function,
    module: string,
    contextId?: ContextId,
    inquirerId?: string,
  ): ExceptionsHandler;
}
