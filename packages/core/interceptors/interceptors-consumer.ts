/**
 * 拦截器消费者模块
 *
 * @module InterceptorsConsumer
 *
 * @description
 * InterceptorsConsumer 是 NestJS 拦截器系统的核心执行器。
 * 它负责按顺序执行拦截器链，并处理拦截器的返回值。
 *
 * 拦截器的执行顺序遵循"洋葱模型"：
 * 1. 请求从外到内依次经过每个拦截器的前置逻辑
 * 2. 到达最内层执行实际的路由处理器
 * 3. 响应从内到外依次经过每个拦截器的后置逻辑
 *
 * @example
 * // 拦截器执行流程示意
 * // 假设有 InterceptorA 和 InterceptorB
 * //
 * // 请求流程:
 * // InterceptorA (before) -> InterceptorB (before) -> 路由处理器
 * //
 * // 响应流程:
 * // 路由处理器 -> InterceptorB (after) -> InterceptorA (after)
 */
import { NestInterceptor, Type } from '@nestjs/common';
import {
  CallHandler,
  ContextType,
  Controller,
} from '@nestjs/common/interfaces';
import { isEmpty } from '@nestjs/common/utils/shared.utils';
import { AsyncResource } from 'async_hooks';
import { Observable, defer, from as fromPromise } from 'rxjs';
import { mergeAll, switchMap } from 'rxjs/operators';
import { ExecutionContextHost } from '../helpers/execution-context-host';

/**
 * 拦截器消费者类
 *
 * 负责执行拦截器链并管理拦截器的调用顺序。
 * 该类是 NestJS 框架内部使用的核心类，用于在请求处理过程中执行拦截器。
 *
 * @class InterceptorsConsumer
 *
 * @description
 * 主要职责：
 * 1. 创建执行上下文（ExecutionContext）
 * 2. 构建拦截器调用链
 * 3. 按顺序执行拦截器
 * 4. 处理异步返回值（Promise/Observable）
 *
 * @example
 * // 框架内部使用示例（用户通常不直接使用此类）
 * const consumer = new InterceptorsConsumer();
 *
 * // 执行拦截器链
 * const result = await consumer.intercept(
 *   interceptors,           // 拦截器数组
 *   [req, res, next],       // 请求参数
 *   controllerInstance,     // 控制器实例
 *   handlerMethod,          // 处理方法
 *   () => handlerMethod(),  // 下一步执行函数
 *   'http'                  // 上下文类型
 * );
 */
export class InterceptorsConsumer {
  /**
   * 执行拦截器链
   *
   * 这是拦截器消费者的核心方法，负责协调所有拦截器的执行。
   *
   * @template TContext - 上下文类型，默认为 ContextType
   *
   * @param {NestInterceptor[]} interceptors - 要执行的拦截器数组
   * @param {unknown[]} args - 传递给处理器的参数（如 HTTP 请求中的 [request, response]）
   * @param {Controller} instance - 控制器实例
   * @param {Function} callback - 实际的路由处理方法
   * @param {Function} next - 用于调用下一步处理的函数
   * @param {TContext} [type] - 执行上下文类型（'http' | 'ws' | 'rpc'）
   *
   * @returns {Promise<unknown>} 经过拦截器处理后的响应
   *
   * @description
   * 执行流程：
   * 1. 如果没有拦截器，直接执行 next()
   * 2. 创建执行上下文
   * 3. 构建递归的拦截器调用链
   * 4. 依次执行每个拦截器的 intercept 方法
   * 5. 使用 RxJS 的 defer 和 mergeAll 处理异步流
   *
   * @example
   * // 拦截器的 intercept 方法签名
   * intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
   *   // 前置逻辑
   *   console.log('Before...');
   *
   *   return next.handle().pipe(
   *     tap(() => console.log('After...'))  // 后置逻辑
   *   );
   * }
   */
  public async intercept<TContext extends string = ContextType>(
    interceptors: NestInterceptor[],
    args: unknown[],
    instance: Controller,
    callback: (...args: unknown[]) => unknown,
    next: () => Promise<unknown>,
    type?: TContext,
  ): Promise<unknown> {
    // 如果没有拦截器，直接执行下一步
    if (isEmpty(interceptors)) {
      return next();
    }

    // 创建执行上下文，包含请求参数、控制器实例和处理方法
    const context = this.createContext(args, instance, callback);
    // 设置上下文类型（http/ws/rpc）
    context.setType<TContext>(type!);

    /**
     * 递归构建拦截器调用链
     *
     * 使用闭包和递归实现洋葱模型：
     * - 每个拦截器的 handle() 方法会触发下一个拦截器的执行
     * - 当所有拦截器执行完毕后，执行实际的路由处理器
     *
     * @param {number} i - 当前拦截器索引
     * @returns {Observable} 拦截器处理结果的 Observable
     */
    const nextFn = async (i = 0) => {
      // 所有拦截器执行完毕，执行实际的处理逻辑
      if (i >= interceptors.length) {
        // 使用 AsyncResource.bind 确保异步上下文正确传递
        return defer(AsyncResource.bind(() => this.transformDeferred(next)));
      }

      // 创建 CallHandler，提供 handle() 方法供拦截器调用
      const handler: CallHandler = {
        handle: () =>
          // defer 延迟执行，mergeAll 展平嵌套的 Observable
          defer(AsyncResource.bind(() => nextFn(i + 1))).pipe(mergeAll()),
      };

      // 调用当前拦截器的 intercept 方法
      return interceptors[i].intercept(context, handler);
    };

    // 启动拦截器链执行
    return defer(() => nextFn()).pipe(mergeAll());
  }

  /**
   * 创建执行上下文
   *
   * 将请求参数、控制器实例和处理方法封装为 ExecutionContextHost 对象。
   * 这个上下文对象会传递给每个拦截器，允许拦截器访问请求信息。
   *
   * @param {unknown[]} args - 请求参数数组
   * @param {Controller} instance - 控制器实例
   * @param {Function} callback - 处理方法
   *
   * @returns {ExecutionContextHost} 执行上下文实例
   *
   * @example
   * // 在拦截器中使用上下文
   * intercept(context: ExecutionContext, next: CallHandler) {
   *   // 获取 HTTP 请求对象
   *   const request = context.switchToHttp().getRequest();
   *
   *   // 获取控制器类
   *   const controller = context.getClass();
   *
   *   // 获取处理方法
   *   const handler = context.getHandler();
   *
   *   return next.handle();
   * }
   */
  public createContext(
    args: unknown[],
    instance: Controller,
    callback: (...args: unknown[]) => unknown,
  ): ExecutionContextHost {
    return new ExecutionContextHost(
      args,
      instance.constructor as Type<unknown>,
      callback,
    );
  }

  /**
   * 转换延迟执行的结果
   *
   * 将处理器的返回值统一转换为 Observable 流。
   * 支持处理 Promise、Observable 和普通值。
   *
   * @param {Function} next - 返回 Promise 的处理函数
   *
   * @returns {Observable<any>} 转换后的 Observable
   *
   * @description
   * 处理逻辑：
   * 1. 执行 next() 获取处理结果
   * 2. 如果结果是 Promise 或 Observable，直接返回
   * 3. 如果是普通值，包装为 Promise.resolve()
   *
   * 这确保了拦截器始终处理的是 Observable 流，
   * 无论原始处理器返回什么类型的值。
   *
   * @example
   * // 处理不同类型的返回值
   *
   * // 1. 普通值 -> 转换为 Observable
   * // handler 返回: { id: 1, name: 'test' }
   * // 结果: Observable<{ id: 1, name: 'test' }>
   *
   * // 2. Promise -> 转换为 Observable
   * // handler 返回: Promise.resolve(data)
   * // 结果: Observable<data>
   *
   * // 3. Observable -> 直接使用
   * // handler 返回: of(data)
   * // 结果: Observable<data>
   */
  public transformDeferred(next: () => Promise<any>): Observable<any> {
    return fromPromise(next()).pipe(
      switchMap(res => {
        // 检查返回值是否为延迟类型（Promise 或 Observable）
        const isDeferred = res instanceof Promise || res instanceof Observable;
        // 如果是延迟类型直接返回，否则包装为 Promise
        return isDeferred ? res : Promise.resolve(res);
      }),
    );
  }
}
